import { Router } from "express";
import type { Request, Response } from "express";
import { requireAdmin } from "../../lib/auth.js";
import { prisma } from "../../lib/db.js";
import { asyncRoute } from "../../lib/route.js";
import { listAllOrders } from "../orders/orders.routes.js";
import { listAdminProducts } from "../products/products.repository.js";

export const dashboardRouter = Router();

dashboardRouter.get(
  "/",
  requireAdmin,
  asyncRoute(async (_req: Request, res: Response) => {
    const [products, orders, customerCount, wishlistCount] = await Promise.all([
      listAdminProducts(),
      listAllOrders(),
      prisma.customer.count(),
      prisma.wishlist.count(),
    ]);

    const activeProducts = products.filter(
      (product) => product.status === "AKTIF",
    ).length;
    const lowStockProducts = products
      .filter((product) => product.stock <= 5)
      .sort((a, b) => a.stock - b.stock);
    const newOrders = orders.filter((order) => order.status === "BARU").length;
    const revenue = orders
      .filter((order) => order.status !== "DIBATALKAN")
      .reduce((sum, order) => sum + order.total, 0);
    const recentOrders = [...orders]
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      )
      .slice(0, 5);

    res.json({
      stats: {
        totalProducts: products.length,
        activeProducts,
        newOrders,
        totalOrders: orders.length,
        revenue,
        totalCustomers: customerCount,
        wishlistTotal: wishlistCount,
      },
      lowStockProducts,
      recentOrders,
    });
  }),
);
