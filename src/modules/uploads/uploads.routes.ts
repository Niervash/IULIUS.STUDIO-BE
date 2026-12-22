import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { Router } from "express";
import type { NextFunction, Request, Response } from "express";
import multer from "multer";
import { MAX_UPLOAD_BYTES, UPLOADS_DIR } from "../../config/index.js";
import { requireAdmin } from "../../lib/auth.js";
import { HttpError } from "../../lib/http.js";

export const UPLOAD_PRODUCTS_URL = "/uploads/products";

const ALLOWED_MIME: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
};

export function getUploadsProductsDir(): string {
  return path.join(UPLOADS_DIR, "products");
}

const storage = multer.diskStorage({
  destination: (_req, _file, callback) => {
    const dir = getUploadsProductsDir();
    try {
      fs.mkdirSync(dir, { recursive: true });
      callback(null, dir);
    } catch (error) {
      callback(error as Error, dir);
    }
  },
  filename: (_req, file, callback) => {
    const extension = ALLOWED_MIME[file.mimetype] ?? ".jpg";
    const unique = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;
    callback(null, `${unique}${extension}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
  fileFilter: (_req, file, callback) => {
    if (!(file.mimetype in ALLOWED_MIME)) {
      callback(
        new HttpError(
          400,
          "Format file tidak didukung. Gunakan JPG, PNG, WEBP, atau GIF.",
        ),
      );
      return;
    }
    callback(null, true);
  },
});

export const adminUploadsRouter = Router();

adminUploadsRouter.post(
  "/product-image",
  requireAdmin,
  (req: Request, res: Response, next: NextFunction) => {
    upload.single("file")(req, res, (error: unknown) => {
      if (error) {
        next(error);
        return;
      }
      if (!req.file) {
        next(new HttpError(400, "File gambar wajib dipilih."));
        return;
      }
      res.status(201).json({
        url: `${UPLOAD_PRODUCTS_URL}/${req.file.filename}`,
        filename: req.file.filename,
        size: req.file.size,
      });
    });
  },
);
