import fs from "node:fs";
import path from "node:path";
import bcrypt from "bcryptjs";
import { AUTO_SEED, UPLOADS_DIR } from "../config/index.js";
import { prisma } from "../lib/db.js";
import {
  SEED_ADMIN,
  SEED_CUSTOMERS,
  SEED_ORDERS,
  SEED_PRODUCT_RECORDS,
  SEED_WISHLISTS,
} from "./seedData.js";

export type SeedSummary = {
  admins: number;
  customers: number;
  products: number;
  orders: number;
  wishlists: number;
};

const DEPARTMENTS = ["WANITA", "PRIA", "BY STUDIO"] as const;
const CATEGORIES = [
  "JAKET",
  "SWEATSHIRT & KAUS",
  "CELANA PANJANG",
  "KEMEJA & ESSENTIALS",
] as const;
const SIZES = ["XS", "S", "M", "L", "XL"] as const;

export function ensureUploadsDir(): void {
  fs.mkdirSync(path.join(UPLOADS_DIR, "products"), { recursive: true });
}

function dateFromDay(value: string): Date {
  return new Date(`${value.slice(0, 10)}T00:00:00.000Z`);
}

export async function seedDatabase(): Promise<SeedSummary> {
  const summary: SeedSummary = {
    admins: 0,
    customers: 0,
    products: 0,
    orders: 0,
    wishlists: 0,
  };

  await prisma.$transaction(async (tx) => {
    await tx.department.createMany({
      data: DEPARTMENTS.map((name, index) => ({ name, sortOrder: index })),
      skipDuplicates: true,
    });
    await tx.category.createMany({
      data: CATEGORIES.map((name, index) => ({ name, sortOrder: index + 1 })),
      skipDuplicates: true,
    });
    await tx.size.createMany({
      data: SIZES.map((code, index) => ({ code, sortOrder: index + 1 })),
      skipDuplicates: true,
    });

    const adminExists = await tx.admin.findUnique({
      where: { email: SEED_ADMIN.email },
    });
    if (!adminExists) {
      await tx.admin.create({
        data: {
          id: SEED_ADMIN.id,
          name: SEED_ADMIN.name,
          email: SEED_ADMIN.email,
          phone: SEED_ADMIN.phone,
          passwordHash: bcrypt.hashSync(SEED_ADMIN.password, 10),
        },
      });
      summary.admins += 1;
    }

    for (const customer of SEED_CUSTOMERS) {
      if (await tx.customer.findUnique({ where: { email: customer.email } })) continue;
      await tx.customer.create({
        data: {
          id: customer.id,
          name: customer.name,
          email: customer.email,
          phone: customer.phone,
          address: customer.address,
          city: customer.city,
          passwordHash: bcrypt.hashSync(customer.password, 10),
          status: customer.status,
          joinedAt: dateFromDay(customer.joinedAt),
        },
      });
      summary.customers += 1;
    }

    if ((await tx.product.count()) === 0) {
      for (const product of SEED_PRODUCT_RECORDS) {
        await tx.product.create({
          data: {
            id: product.id,
            name: product.name,
            category: product.category,
            isNew: product.isNew,
            price: product.price,
            material: product.material,
            description: product.description,
            stock: product.stock,
            status: product.status,
            sortOrder: product.sortOrder,
            departments: {
              create: product.dept.map((department) => ({ department })),
            },
            sizes: { create: product.sizes.map((size) => ({ size })) },
            colors: {
              create: product.colors.map((color, index) => ({
                name: color.name,
                hex: color.hex,
                position: index,
              })),
            },
            images: {
              create: [
                {
                  url: product.imgMain,
                  alt: product.imgMain,
                  role: "main",
                  position: 0,
                },
                {
                  url: product.imgAlt,
                  alt: product.imgAlt,
                  role: "alt",
                  position: 1,
                },
              ],
            },
          },
        });
        summary.products += 1;
      }
    }

    if ((await tx.order.count()) === 0) {
      const customers = await tx.customer.findMany({
        select: { id: true, email: true },
      });
      const customerIdByEmail = new Map(
        customers.map((row) => [row.email.toLowerCase(), row.id]),
      );
      const productById = new Map(
        SEED_PRODUCT_RECORDS.map((product) => [product.id, product]),
      );
      for (const order of SEED_ORDERS) {
        const items = order.items.map((entry) => {
          const product = productById.get(entry.productId);
          if (!product) throw new Error(`Produk seed ${entry.productId} tidak ditemukan.`);
          return {
            productId: product.id,
            name: product.name,
            img: product.imgMain,
            price: product.price,
            qty: entry.qty,
            color: entry.color ?? "Hitam",
            size: entry.size ?? "L",
          };
        });
        const subtotal = items.reduce((total, item) => total + item.price * item.qty, 0);
        await tx.order.create({
          data: {
            id: order.id,
            customerId: customerIdByEmail.get(order.customerEmail.toLowerCase()) ?? null,
            customerName: order.customerName,
            customerEmail: order.customerEmail,
            phone: order.phone,
            address: order.address,
            region: order.region,
            subtotal,
            shippingCost: order.shippingCost,
            total: subtotal + order.shippingCost,
            shippingMethod: order.shippingMethod,
            status: order.status,
            paymentMethod: order.paymentMethod,
            createdAt: new Date(order.createdAt),
            items: { create: items },
          },
        });
        summary.orders += 1;
      }
    }

    if ((await tx.wishlist.count()) === 0) {
      const customers = await tx.customer.findMany({
        select: { id: true, email: true },
      });
      const customerIdByEmail = new Map(
        customers.map((row) => [row.email.toLowerCase(), row.id]),
      );
      for (const entry of SEED_WISHLISTS) {
        const customerId = customerIdByEmail.get(entry.email.toLowerCase());
        if (!customerId) continue;
        await tx.wishlist.upsert({
          where: {
            customerId_productId: { customerId, productId: entry.productId },
          },
          update: {},
          create: {
            customerId,
            productId: entry.productId,
            addedAt: dateFromDay(entry.addedAt),
          },
        });
        summary.wishlists += 1;
      }
    }
  });

  return {
    ...summary,
    admins: await prisma.admin.count(),
    customers: await prisma.customer.count(),
    products: await prisma.product.count(),
    orders: await prisma.order.count(),
    wishlists: await prisma.wishlist.count(),
  };
}

let ready = false;

export async function ensureDatabaseReady(): Promise<void> {
  if (ready) return;
  ensureUploadsDir();
  if (AUTO_SEED && (await prisma.admin.count()) === 0) {
    await seedDatabase();
  }
  ready = true;
}
