import { Router } from "express";
import type { Request, Response } from "express";
import { requireAdmin, requireCustomer } from "../../lib/auth.js";
import { prisma, withTransaction } from "../../lib/db.js";
import { getBody, HttpError } from "../../lib/http.js";
import { asyncRoute } from "../../lib/route.js";

function toWishlistProductIDs(rows: Array<{ productId: string }>): string[] {
  return rows.map((row) => row.productId);
}

async function customerWishlistPayload(customerId: string) {
  const rows = await prisma.wishlist.findMany({
    where: {
      customerId,
      product: { status: { not: "DRAF" } },
    },
    orderBy: [{ addedAt: "desc" }, { id: "desc" }],
    select: { id: true, productId: true, addedAt: true },
  });
  return {
    productIds: toWishlistProductIDs(rows),
    items: rows.map((row) => ({
      id: `wl-${String(row.id).padStart(2, "0")}`,
      productId: row.productId,
      addedAt: row.addedAt.toISOString(),
    })),
  };
}

export const wishlistRouter = Router();

wishlistRouter.use(requireCustomer);

wishlistRouter.get(
  "/",
  asyncRoute(async (req: Request, res: Response) => {
    res.json(await customerWishlistPayload(req.authCustomer!.id));
  }),
);

wishlistRouter.post(
  "/merge",
  asyncRoute(async (req: Request, res: Response) => {
    const body = getBody(req.body);
    const rawIds = Array.isArray(body.productIds) ? body.productIds : [];
    const productIds = [
      ...new Set(
        rawIds.filter(
          (entry): entry is string =>
            typeof entry === "string" && entry.trim() !== "",
        ),
      ),
    ];
    const customerId = req.authCustomer!.id;
    if (productIds.length > 0) {
      const publicProducts = await prisma.product.findMany({
        where: { id: { in: productIds }, status: { not: "DRAF" } },
        select: { id: true },
      });
      const validIds = new Set(publicProducts.map((product) => product.id));
      await withTransaction(async (tx) => {
        for (const productId of productIds) {
          if (!validIds.has(productId)) continue;
          await tx.wishlist.upsert({
            where: {
              customerId_productId: { customerId, productId },
            },
            update: {},
            create: { customerId, productId },
          });
        }
      });
    }
    res.json(await customerWishlistPayload(customerId));
  }),
);

wishlistRouter.post(
  "/:productId",
  asyncRoute(async (req: Request, res: Response) => {
    const { productId } = req.params;
    const product = await prisma.product.findUnique({
      where: { id: productId },
      select: { status: true },
    });
    if (!product || product.status === "DRAF") {
      throw new HttpError(404, "Produk tidak ditemukan.");
    }
    const customerId = req.authCustomer!.id;
    await prisma.wishlist.upsert({
      where: { customerId_productId: { customerId, productId } },
      update: {},
      create: { customerId, productId },
    });
    res.status(201).json(await customerWishlistPayload(customerId));
  }),
);

wishlistRouter.delete(
  "/:productId",
  asyncRoute(async (req: Request, res: Response) => {
    const customerId = req.authCustomer!.id;
    await prisma.wishlist.deleteMany({
      where: { customerId, productId: req.params.productId },
    });
    res.json(await customerWishlistPayload(customerId));
  }),
);

export const adminWishlistRouter = Router();

adminWishlistRouter.get(
  "/",
  requireAdmin,
  asyncRoute(async (_req: Request, res: Response) => {
    const rows = await prisma.wishlist.findMany({
      select: {
        id: true,
        productId: true,
        addedAt: true,
        customer: { select: { email: true, name: true } },
        product: { select: { id: true } },
      },
      orderBy: [{ addedAt: "desc" }, { id: "desc" }],
    });
    res.json({
      entries: rows.map((row) => ({
        id: `wl-${String(row.id).padStart(2, "0")}`,
        customerEmail: row.customer.email,
        customerName: row.customer.name,
        productId: row.productId,
        addedAt: row.addedAt.toISOString(),
      })),
    });
  }),
);
