import { Router } from "express";
import type { NextFunction, Request, Response } from "express";
import { requireAdmin } from "../../lib/auth.js";
import { HttpError } from "../../lib/http.js";
import { asyncRoute } from "../../lib/route.js";
import {
  createProduct,
  deleteProduct,
  findProductById,
  getPublicProduct,
  listAdminProducts,
  listPublicProducts,
  updateProduct,
} from "./products.repository.js";
import { parseProductInput } from "./products.service.js";

export const productsRouter = Router();
export const adminProductsRouter = Router();

productsRouter.get(
  "/",
  asyncRoute(async (_req: Request, res: Response) => {
    res.json({ products: await listPublicProducts() });
  }),
);

productsRouter.get(
  "/:id",
  asyncRoute(async (req: Request, res: Response) => {
    const product = await getPublicProduct(req.params.id);
    if (!product) {
      throw new HttpError(404, "Produk tidak ditemukan.");
    }
    res.json({ product });
  }),
);

adminProductsRouter.use(requireAdmin);

adminProductsRouter.get(
  "/",
  asyncRoute(async (_req: Request, res: Response) => {
    res.json({ products: await listAdminProducts() });
  }),
);

adminProductsRouter.post(
  "/",
  asyncRoute(async (req: Request, res: Response) => {
    const input = parseProductInput(req.body);
    const product = await createProduct(input);
    res.status(201).json({ product });
  }),
);

adminProductsRouter.get(
  "/:id",
  asyncRoute(async (req: Request, res: Response) => {
    const product = await findProductById(req.params.id);
    if (!product) throw new HttpError(404, "Produk tidak ditemukan.");
    res.json({ product });
  }),
);

adminProductsRouter.put(
  "/:id",
  asyncRoute(
    async (req: Request, res: Response, _next: NextFunction) => {
      const input = parseProductInput(req.body);
      const product = await updateProduct(req.params.id, input);
      if (!product) throw new HttpError(404, "Produk tidak ditemukan.");
      res.json({ product });
    },
  ),
);

adminProductsRouter.delete(
  "/:id",
  asyncRoute(async (req: Request, res: Response) => {
    const removed = await deleteProduct(req.params.id);
    if (!removed) throw new HttpError(404, "Produk tidak ditemukan.");
    res.json({ success: true });
  }),
);
