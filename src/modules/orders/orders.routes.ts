import { Prisma } from "@prisma/client";
import type { Order, OrderItem } from "@prisma/client";
import { Router } from "express";
import type { Request, Response } from "express";
import {
  attachOptionalCustomer,
  requireAdmin,
  requireCustomer,
} from "../../lib/auth.js";
import { prisma, withTransaction } from "../../lib/db.js";
import {
  badRequest,
  getBody,
  HttpError,
  requireText,
  toText,
} from "../../lib/http.js";
import { asyncRoute } from "../../lib/route.js";
import { findProductById } from "../products/products.repository.js";

type OrderWithItems = Order & {
  items: Array<Pick<OrderItem, "productId" | "name" | "img" | "price" | "qty" | "color" | "size">>;
};

const ORDER_STATUSES = [
  "BARU",
  "DIPROSES",
  "DIKIRIM",
  "SELESAI",
  "DIBATALKAN",
] as const;
type OrderStatus = (typeof ORDER_STATUSES)[number];

const SHIPPING_OPTIONS: Record<number, string> = {
  15000: "Kurir Instan Palu (Hari yang Sama)",
  28000: "Reguler Nasional Indonesia",
  48000: "Express Air Cargo (Bandara Mutiara SIS Al-Jufri Palu)",
};

const PAYMENT_METHODS = [
  "Transfer Bank BCA",
  "Transfer Bank Mandiri",
  "QRIS",
  "Bayar di Tempat (COD)",
];

function toOrderDTO(row: OrderWithItems) {
  return {
    id: row.id,
    customerName: row.customerName,
    customerEmail: row.customerEmail,
    phone: row.phone,
    address: row.address,
    region: row.region,
    items: row.items.map((item) => ({
      productId: item.productId,
      name: item.name,
      img: item.img,
      price: item.price,
      qty: item.qty,
      color: item.color,
      size: item.size,
    })),
    subtotal: row.subtotal,
    shippingCost: row.shippingCost,
    total: row.total,
    shippingMethod: row.shippingMethod,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    paymentMethod: row.paymentMethod,
  };
}

const orderInclude = {
  items: {
    select: {
      productId: true,
      name: true,
      img: true,
      price: true,
      qty: true,
      color: true,
      size: true,
    },
    orderBy: { id: "asc" as const },
  },
} satisfies Prisma.OrderInclude;

async function listAllOrders() {
  const rows = await prisma.order.findMany({
    include: orderInclude,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  });
  return rows.map(toOrderDTO);
}

async function listCustomerOrders(email: string) {
  const rows = await prisma.order.findMany({
    where: { customerEmail: { equals: email, mode: "insensitive" } },
    include: orderInclude,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  });
  return rows.map(toOrderDTO);
}

async function getOrder(id: string) {
  const row = await prisma.order.findUnique({
    where: { id },
    include: orderInclude,
  });
  return row ? toOrderDTO(row) : null;
}

async function generateOrderId(
  tx: Pick<Prisma.TransactionClient, "order">,
): Promise<string> {
  const rows = await tx.order.findMany({ select: { id: true } });
  let max = 8500;
  for (const row of rows) {
    const match = /#JS-PLW-(\d+)/i.exec(row.id);
    if (match) {
      const numeric = Number.parseInt(match[1], 10);
      if (Number.isFinite(numeric)) max = Math.max(max, numeric);
    }
  }
  return `#JS-PLW-${max + 1}`;
}

async function adjustStock(
  tx: Pick<Prisma.TransactionClient, "product">,
  productId: string,
  delta: number,
): Promise<void> {
  const row = await tx.product.findUnique({
    where: { id: productId },
    select: { stock: true, name: true },
  });
  if (!row) {
    throw new HttpError(409, `Produk ${productId} sudah tidak tersedia.`);
  }
  const nextStock = row.stock + delta;
  if (nextStock < 0) {
    throw new HttpError(
      409,
      `Stok ${row.name} tidak mencukupi. Tersisa ${row.stock} pcs.`,
    );
  }
  await tx.product.update({
    where: { id: productId },
    data: { stock: nextStock },
  });
}

type RawOrderItem = {
  productId: string;
  qty: number;
  color: string;
  size: string;
};

function parseOrderItems(value: unknown): RawOrderItem[] {
  if (!Array.isArray(value) || value.length === 0) {
    badRequest("Pesanan harus berisi minimal satu produk.");
  }
  return value.map((entry, index) => {
    const item = getBody(entry);
    const productId = toText(item.productId);
    if (!productId) badRequest(`Produk pada item ke-${index + 1} tidak valid.`);
    const qtyRaw =
      typeof item.qty === "number"
        ? item.qty
        : typeof item.qty === "string"
          ? Number(item.qty)
          : Number.NaN;
    if (!Number.isInteger(qtyRaw) || qtyRaw <= 0) {
      badRequest(`Jumlah item ke-${index + 1} harus bilangan bulat minimal 1.`);
    }
    if (qtyRaw > 99) {
      badRequest(`Jumlah item ke-${index + 1} terlalu besar (maksimal 99).`);
    }
    const color = toText(item.color) || "Hitam";
    const size = toText(item.size) || "M";
    return { productId, qty: qtyRaw, color, size };
  });
}

export const ordersRouter = Router();
export const accountOrdersRouter = Router();
export const adminOrdersRouter = Router();

ordersRouter.post(
  "/",
  attachOptionalCustomer,
  asyncRoute(async (req: Request, res: Response) => {
    const body = getBody(req.body);
    const customerName = requireText(body, "customerName", "Nama penerima");
    const customerEmail = requireText(body, "customerEmail", "Email").toLowerCase();
    const phone = requireText(body, "phone", "Nomor telepon");
    const address = requireText(body, "address", "Alamat pengiriman");
    const region = requireText(body, "region", "Wilayah pengiriman");
    const shippingMethodInput = toText(body.shippingMethod);
    const paymentMethod = requireText(body, "paymentMethod", "Metode pembayaran");

    if (!PAYMENT_METHODS.includes(paymentMethod)) {
      badRequest("Metode pembayaran tidak valid.");
    }

    const shippingCostRaw =
      typeof body.shippingCost === "number"
        ? body.shippingCost
        : Number(body.shippingCost);
    if (!Number.isInteger(shippingCostRaw) || !(shippingCostRaw in SHIPPING_OPTIONS)) {
      badRequest("Opsi pengiriman tidak valid.");
    }
    const shippingCost = shippingCostRaw;
    const shippingMethod =
      shippingMethodInput || SHIPPING_OPTIONS[shippingCost];

    const rawItems = parseOrderItems(body.items);

    let orderId = "";
    await withTransaction(async (tx) => {
      const merged = new Map<
        string,
        { productId: string; qty: number; color: string; size: string }
      >();
      for (const item of rawItems) {
        const key = `${item.productId}|${item.color}|${item.size}`;
        const existing = merged.get(key);
        if (existing) existing.qty += item.qty;
        else merged.set(key, { ...item });
      }

      const items = await Promise.all(
        [...merged.values()].map(async (item) => {
          const product = await findProductById(item.productId);
          if (!product || product.status === "DRAF") {
            throw new HttpError(
              404,
              `Produk ${item.productId} tidak ditemukan atau tidak dijual.`,
            );
          }
          if (product.stock < item.qty) {
            throw new HttpError(
              409,
              `Stok ${product.name} tidak mencukupi. Tersisa ${product.stock} pcs.`,
            );
          }
          return {
            productId: product.id,
            name: product.name,
            img: product.imgMain,
            price: product.price,
            qty: item.qty,
            color: item.color,
            size: item.size,
          };
        }),
      );

      const subtotal = items.reduce(
        (total, item) => total + item.price * item.qty,
        0,
      );
      const id = await generateOrderId(tx);
      orderId = id;
      const customerId = req.authCustomer?.id ?? null;

      await tx.order.create({
        data: {
          id,
          customerId,
          customerName,
          customerEmail,
          phone,
          address,
          region,
          subtotal,
          shippingCost,
          total: subtotal + shippingCost,
          shippingMethod,
          status: "BARU",
          paymentMethod,
        },
      });

      for (const item of items) {
        await tx.orderItem.create({
          data: {
            orderId: id,
            productId: item.productId,
            name: item.name,
            img: item.img,
            price: item.price,
            qty: item.qty,
            color: item.color,
            size: item.size,
          },
        });
        await adjustStock(tx, item.productId, -item.qty);
      }

    });

    const order = await getOrder(orderId);
    res.status(201).json({ order });
  }),
);

accountOrdersRouter.get(
  "/orders",
  requireCustomer,
  asyncRoute(async (req: Request, res: Response) => {
    res.json({ orders: await listCustomerOrders(req.authCustomer!.email) });
  }),
);

adminOrdersRouter.get(
  "/",
  requireAdmin,
  asyncRoute(async (_req: Request, res: Response) => {
    res.json({ orders: await listAllOrders() });
  }),
);

adminOrdersRouter.patch(
  "/:id/status",
  requireAdmin,
  asyncRoute(async (req: Request, res: Response) => {
    const rawStatus = toText(getBody(req.body).status);
    if (!(ORDER_STATUSES as readonly string[]).includes(rawStatus)) {
      badRequest("Status pesanan tidak valid.");
    }
    const nextStatus = rawStatus as OrderStatus;

    let updatedOrderId = "";
    await withTransaction(async (tx) => {
      const existing = await tx.order.findUnique({ where: { id: req.params.id } });
      if (!existing) {
        throw new HttpError(404, "Pesanan tidak ditemukan.");
      }
      updatedOrderId = existing.id;
      const previousStatus = existing.status as OrderStatus;
      if (previousStatus === nextStatus) {
        return;
      }

      const itemRows = await tx.orderItem.findMany({
        where: { orderId: existing.id },
        select: { productId: true, qty: true },
      });

      if (previousStatus === "DIBATALKAN" && nextStatus !== "DIBATALKAN") {
        for (const item of itemRows) {
          await adjustStock(tx, item.productId, -item.qty);
        }
      } else if (
        previousStatus !== "DIBATALKAN" &&
        nextStatus === "DIBATALKAN"
      ) {
        for (const item of itemRows) {
          const product = await tx.product.findUnique({
            where: { id: item.productId },
            select: { id: true },
          });
          if (!product) continue;
          await tx.product.update({
            where: { id: item.productId },
            data: { stock: { increment: item.qty } },
          });
        }
      }

      await tx.order.update({
        where: { id: existing.id },
        data: { status: nextStatus },
      });
    });

    const order = await getOrder(updatedOrderId);
    res.json({ order });
  }),
);

export { listAllOrders, listCustomerOrders, getOrder };
