import { Router } from "express";
import type { NextFunction, Request, Response } from "express";
import {
  hashPassword,
  isUniqueViolation,
  requireAdmin,
  requireCustomer,
  signToken,
  verifyPassword,
} from "../../lib/auth.js";
import { prisma } from "../../lib/db.js";
import {
  conflict,
  getBody,
  HttpError,
  requireEmail,
  requireText,
  toText,
  todayDate,
} from "../../lib/http.js";
import {
  parseCustomerStatus,
  parseRegistration,
  toAdminDTO,
  toCustomerDTO,
} from "./accounts.service.js";

type AsyncRoute = (
  req: Request,
  res: Response,
  next: NextFunction,
) => Promise<void>;

function asyncRoute(handler: AsyncRoute) {
  return (req: Request, res: Response, next: NextFunction) => {
    void handler(req, res, next).catch(next);
  };
}

export const authRouter = Router();
export const adminAccountsRouter = Router();

async function generateCustomerId(): Promise<string> {
  const rows = await prisma.customer.findMany({ select: { id: true } });
  let max = 0;
  for (const row of rows) {
    const match = /^cust-(\d+)$/i.exec(row.id);
    if (match) {
      const numeric = Number.parseInt(match[1], 10);
      if (Number.isFinite(numeric)) max = Math.max(max, numeric);
    }
  }
  return `cust-${String(max + 1).padStart(2, "0")}`;
}

authRouter.post(
  "/register",
  asyncRoute(async (req, res) => {
    const input = parseRegistration(req.body);
    const existing = await prisma.customer.findUnique({
      where: { email: input.email },
    });
    if (existing) {
      conflict("Email sudah terdaftar. Silakan masuk atau gunakan email lain.");
    }
    const id = await generateCustomerId();
    try {
      const customer = await prisma.customer.create({
        data: {
          id,
          name: input.name,
          email: input.email,
          phone: input.phone,
          passwordHash: hashPassword(input.password),
          status: "AKTIF",
          joinedAt: todayDate(),
        },
      });
      const token = signToken({ sub: customer.id, role: "customer" });
      res.status(201).json({ token, customer: toCustomerDTO(customer) });
    } catch (error) {
      if (isUniqueViolation(error)) {
        conflict("Email sudah terdaftar. Silakan masuk atau gunakan email lain.");
      }
      throw error;
    }
  }),
);

authRouter.post(
  "/login",
  asyncRoute(async (req, res) => {
    const body = getBody(req.body);
    const email = requireEmail(body, "email", "Email");
    const password = toText(body.password);
    if (!password) {
      throw new HttpError(400, "Kata sandi wajib diisi.");
    }
    const admin = await prisma.admin.findUnique({ where: { email } });
    if (admin && verifyPassword(password, admin.passwordHash)) {
      const token = signToken({ sub: admin.id, role: "admin" });
      res.json({ token, role: "admin", admin: toAdminDTO(admin) });
      return;
    }
    const customer = await prisma.customer.findUnique({ where: { email } });
    if (customer && verifyPassword(password, customer.passwordHash)) {
      if (customer.status !== "AKTIF") {
        throw new HttpError(
          403,
          "Akun ini sedang dinonaktifkan. Hubungi tim JULIUS STUDIO.",
        );
      }
      const token = signToken({ sub: customer.id, role: "customer" });
      res.json({ token, role: "customer", customer: toCustomerDTO(customer) });
      return;
    }
    throw new HttpError(401, "Email atau kata sandi salah.");
  }),
);

authRouter.get("/me", requireCustomer, (req, res) => {
  res.json({ customer: toCustomerDTO(req.authCustomer!) });
});

authRouter.put(
  "/profile",
  requireCustomer,
  asyncRoute(async (req, res) => {
    const customer = req.authCustomer!;
    const body = getBody(req.body);
    const name = requireText(body, "name", "Nama lengkap");
    const phone = toText(body.phone);
    const address = toText(body.address);
    const city = toText(body.city) || customer.city;
    if (!address) {
      throw new HttpError(400, "Alamat wajib diisi.");
    }
    if (!city) {
      throw new HttpError(400, "Kota wajib diisi.");
    }
    const updated = await prisma.customer.update({
      where: { id: customer.id },
      data: { name, phone, address, city },
    });
    res.json({ customer: toCustomerDTO(updated) });
  }),
);

authRouter.post("/logout", (_req, res) => {
  res.json({ success: true });
});

adminAccountsRouter.post(
  "/auth/login",
  asyncRoute(async (req, res) => {
    const body = getBody(req.body);
    const email = requireEmail(body, "email", "Email");
    const password = toText(body.password);
    if (!password) {
      throw new HttpError(400, "Kata sandi wajib diisi.");
    }
    const admin = await prisma.admin.findUnique({ where: { email } });
    if (!admin || !verifyPassword(password, admin.passwordHash)) {
      throw new HttpError(401, "Email atau kata sandi admin salah.");
    }
    const token = signToken({ sub: admin.id, role: "admin" });
    res.json({ token, admin: toAdminDTO(admin) });
  }),
);

adminAccountsRouter.get(
  "/auth/me",
  requireAdmin,
  (req, res) => {
    res.json({ admin: toAdminDTO(req.authAdmin!) });
  },
);

adminAccountsRouter.post(
  "/auth/logout",
  requireAdmin,
  (_req, res) => {
    res.json({ success: true });
  },
);

adminAccountsRouter.put(
  "/profile",
  requireAdmin,
  asyncRoute(async (req, res) => {
    const admin = req.authAdmin!;
    const body = getBody(req.body);
    const name = requireText(body, "name", "Nama admin");
    const phone = toText(body.phone);
    const updated = await prisma.admin.update({
      where: { id: admin.id },
      data: { name, phone },
    });
    res.json({ admin: toAdminDTO(updated) });
  }),
);

adminAccountsRouter.put(
  "/password",
  requireAdmin,
  asyncRoute(async (req, res) => {
    const admin = req.authAdmin!;
    const body = getBody(req.body);
    const currentPassword = toText(body.currentPassword);
    const newPassword = toText(body.newPassword);
    if (!currentPassword) {
      throw new HttpError(400, "Kata sandi saat ini wajib diisi.");
    }
    if (newPassword.length < 6) {
      throw new HttpError(400, "Kata sandi baru minimal 6 karakter.");
    }
    if (!verifyPassword(currentPassword, admin.passwordHash)) {
      throw new HttpError(400, "Kata sandi saat ini tidak sesuai.");
    }
    await prisma.admin.update({
      where: { id: admin.id },
      data: { passwordHash: hashPassword(newPassword) },
    });
    res.json({ success: true });
  }),
);

adminAccountsRouter.get(
  "/customers",
  requireAdmin,
  asyncRoute(async (_req, res) => {
    const rows = await prisma.customer.findMany({ orderBy: { id: "asc" } });
    res.json({ customers: rows.map(toCustomerDTO) });
  }),
);

adminAccountsRouter.patch(
  "/customers/:id/status",
  requireAdmin,
  asyncRoute(async (req, res) => {
    const status = parseCustomerStatus(getBody(req.body).status);
    const existing = await prisma.customer.findUnique({
      where: { id: req.params.id },
      select: { id: true },
    });
    if (!existing) {
      throw new HttpError(404, "Pelanggan tidak ditemukan.");
    }
    const updated = await prisma.customer.update({
      where: { id: req.params.id },
      data: { status },
    });
    res.json({ customer: toCustomerDTO(updated) });
  }),
);
