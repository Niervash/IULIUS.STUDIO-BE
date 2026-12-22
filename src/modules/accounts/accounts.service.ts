import type { Admin, Customer } from "@prisma/client";
import { badRequest, getBody, requireEmail, requireText, toText } from "../../lib/http.js";
import type { AdminDTO, CustomerDTO, CustomerStatus } from "./accounts.types.js";

export function toCustomerDTO(row: Customer): CustomerDTO {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    address: row.address,
    city: row.city,
    joinedAt: row.joinedAt.toISOString().slice(0, 10),
    status: row.status as CustomerStatus,
  };
}

export function toAdminDTO(row: Admin): AdminDTO {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
  };
}

export function parseRegistration(rawBody: unknown): {
  name: string;
  email: string;
  password: string;
  phone: string;
} {
  const body = getBody(rawBody);
  const name = requireText(body, "name", "Nama lengkap");
  const email = requireEmail(body, "email", "Email");
  const password = toText(body.password);
  if (password.length < 6) {
    badRequest("Kata sandi minimal 6 karakter.");
  }
  const phone = toText(body.phone);
  return { name, email, password, phone };
}

export function parseCustomerStatus(value: unknown): CustomerStatus {
  const status = toText(value);
  if (status !== "AKTIF" && status !== "NONAKTIF") {
    badRequest("Status pelanggan tidak valid.");
  }
  return status;
}
