import express from "express";
import type { NextFunction, Request, Response } from "express";
import { Prisma } from "@prisma/client";
import cors from "cors";
import multer from "multer";
import { CORS_ORIGIN, UPLOADS_DIR } from "../config/index.js";
import { HttpError } from "../lib/http.js";
import {
  adminAccountsRouter,
  authRouter,
} from "../modules/accounts/accounts.routes.js";
import { dashboardRouter } from "../modules/dashboard/dashboard.routes.js";
import { newsletterRouter } from "../modules/newsletter/newsletter.routes.js";
import {
  accountOrdersRouter,
  adminOrdersRouter,
  ordersRouter,
} from "../modules/orders/orders.routes.js";
import {
  adminProductsRouter,
  productsRouter,
} from "../modules/products/products.routes.js";
import { adminUploadsRouter } from "../modules/uploads/uploads.routes.js";
import {
  adminWishlistRouter,
  wishlistRouter,
} from "../modules/wishlist/wishlist.routes.js";

export function createApp() {
  const app = express();
  app.disable("x-powered-by");

  const origins = CORS_ORIGIN.split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
  app.use(
    cors({
      origin: origins.includes("*") || origins.length === 0 ? "*" : origins,
    }),
  );

  app.use(express.json({ limit: "1mb" }));

  app.get("/api/health", (_req: Request, res: Response) => {
    res.json({ status: "ok", service: "yulius-studio-api" });
  });

  app.use("/uploads", express.static(UPLOADS_DIR, { maxAge: "1d" }));

  app.use("/api/auth", authRouter);
  app.use("/api/account", accountOrdersRouter);
  app.use("/api/products", productsRouter);
  app.use("/api/wishlist", wishlistRouter);
  app.use("/api/orders", ordersRouter);
  app.use("/api/newsletter", newsletterRouter);

  app.use("/api/admin", adminAccountsRouter);
  app.use("/api/admin/products", adminProductsRouter);
  app.use("/api/admin/orders", adminOrdersRouter);
  app.use("/api/admin/wishlists", adminWishlistRouter);
  app.use("/api/admin/dashboard", dashboardRouter);
  app.use("/api/admin/uploads", adminUploadsRouter);

  app.use((_req: Request, res: Response) => {
    res.status(404).json({ message: "Endpoint tidak ditemukan." });
  });

  app.use(
    (error: unknown, _req: Request, res: Response, _next: NextFunction) => {
      if (error instanceof HttpError) {
        res.status(error.status).json({ message: error.message });
        return;
      }
      if (error instanceof multer.MulterError) {
        const message =
          error.code === "LIMIT_FILE_SIZE"
            ? "Ukuran file terlalu besar. Maksimal 5 MB."
            : "Upload gambar gagal. Pastikan hanya satu file gambar yang dikirim.";
        res.status(400).json({ message });
        return;
      }
      if (error instanceof SyntaxError && "body" in error) {
        res.status(400).json({ message: "Format JSON tidak valid." });
        return;
      }
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === "P2002") {
          res.status(409).json({ message: "Data sudah terdaftar." });
          return;
        }
        if (error.code === "P2003") {
          res.status(400).json({ message: "Data referensi tidak valid." });
          return;
        }
        if (error.code === "P2025") {
          res.status(404).json({ message: "Data tidak ditemukan." });
          return;
        }
        if (error.code === "P2000" || error.code === "P2005") {
          res.status(400).json({ message: "Data yang dikirim tidak valid." });
          return;
        }
      }
      if (error instanceof Prisma.PrismaClientValidationError) {
        res.status(400).json({ message: "Data yang dikirim tidak valid." });
        return;
      }
      console.error("[error]", error);
      res.status(500).json({ message: "Terjadi kesalahan pada server." });
    },
  );

  return app;
}
