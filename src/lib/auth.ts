import { Prisma } from "@prisma/client";
import type { NextFunction, Request, Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import type { Admin, Customer } from "@prisma/client";
import { JWT_EXPIRES_IN, JWT_SECRET } from "../config/index.js";
import { prisma } from "./db.js";
import { HttpError } from "./http.js";

export type UserRole = "customer" | "admin";

export type AuthPayload = {
  sub: string;
  role: UserRole;
};

declare global {
  namespace Express {
    interface Request {
      auth?: AuthPayload;
      authCustomer?: Customer;
      authAdmin?: Admin;
    }
  }
}

export function hashPassword(password: string): string {
  return bcrypt.hashSync(password, 10);
}

export function verifyPassword(password: string, hash: string): boolean {
  return bcrypt.compareSync(password, hash);
}

export function signToken(payload: AuthPayload): string {
  return jwt.sign(payload, JWT_SECRET, {
    expiresIn: JWT_EXPIRES_IN as jwt.SignOptions["expiresIn"],
  });
}

export function verifyToken(token: string): AuthPayload | null {
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    if (
      typeof decoded === "object" &&
      decoded !== null &&
      typeof decoded.sub === "string" &&
      (decoded.role === "customer" || decoded.role === "admin")
    ) {
      return { sub: decoded.sub, role: decoded.role };
    }
    return null;
  } catch {
    return null;
  }
}

function readBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header) return null;
  const [scheme, token] = header.split(" ");
  if (!scheme || scheme.toLowerCase() !== "bearer" || !token) return null;
  return token.trim() || null;
}

export async function requireCustomer(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const token = readBearerToken(req);
    if (!token) {
      throw new HttpError(
        401,
        "Sesi pelanggan tidak ditemukan. Silakan masuk kembali.",
      );
    }
    const payload = verifyToken(token);
    if (!payload || payload.role !== "customer") {
      throw new HttpError(
        401,
        "Sesi pelanggan tidak valid atau sudah berakhir.",
      );
    }
    const customer = await prisma.customer.findUnique({
      where: { id: payload.sub },
    });
    if (!customer) {
      throw new HttpError(401, "Akun pelanggan tidak ditemukan.");
    }
    if (customer.status !== "AKTIF") {
      throw new HttpError(
        401,
        "Akun ini sedang dinonaktifkan. Hubungi tim IULIUS.STUDIO.",
      );
    }
    req.auth = payload;
    req.authCustomer = customer;
    next();
  } catch (error) {
    next(error);
  }
}

export async function requireAdmin(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const token = readBearerToken(req);
    if (!token) {
      throw new HttpError(
        401,
        "Sesi admin tidak ditemukan. Silakan masuk kembali.",
      );
    }
    const payload = verifyToken(token);
    if (!payload || payload.role !== "admin") {
      throw new HttpError(401, "Sesi admin tidak valid atau sudah berakhir.");
    }
    const admin = await prisma.admin.findUnique({ where: { id: payload.sub } });
    if (!admin) {
      throw new HttpError(401, "Akun admin tidak ditemukan.");
    }
    req.auth = payload;
    req.authAdmin = admin;
    next();
  } catch (error) {
    next(error);
  }
}

export async function attachOptionalCustomer(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const token = readBearerToken(req);
    if (!token) {
      next();
      return;
    }
    const payload = verifyToken(token);
    if (!payload || payload.role !== "customer") {
      next();
      return;
    }
    const customer = await prisma.customer.findUnique({
      where: { id: payload.sub },
    });
    if (customer && customer.status === "AKTIF") {
      req.auth = payload;
      req.authCustomer = customer;
    }
    next();
  } catch (error) {
    next(error);
  }
}

export function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  );
}
