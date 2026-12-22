import {
  badRequest,
  getBody,
  requireInteger,
  requireText,
  toText,
} from "../../lib/http.js";
import {
  DEPARTMENTS,
  PRODUCT_CATEGORIES,
  PRODUCT_SIZES,
  PRODUCT_STATUSES,
  type Department,
  type ProductCategory,
  type ProductColor,
  type ProductInput,
  type ProductSize,
  type ProductStatus,
} from "./products.types.js";

function parseStringArray(value: unknown, label: string): string[] {
  if (!Array.isArray(value)) {
    badRequest(`${label} harus berupa daftar.`);
  }
  return value.map((entry) => toText(entry)).filter(Boolean);
}

function parseDepartments(value: unknown): Department[] {
  const raw = parseStringArray(value, "Departemen");
  if (raw.length === 0) badRequest("Pilih minimal satu departemen.");
  const invalid = raw.filter(
    (entry) => !(DEPARTMENTS as readonly string[]).includes(entry),
  );
  if (invalid.length > 0) {
    badRequest(`Departemen tidak valid: ${invalid.join(", ")}.`);
  }
  return DEPARTMENTS.filter((dept) => raw.includes(dept));
}

function parseSizes(value: unknown): ProductSize[] {
  const raw = parseStringArray(value, "Ukuran");
  if (raw.length === 0) badRequest("Pilih minimal satu ukuran.");
  const invalid = raw.filter(
    (entry) => !(PRODUCT_SIZES as readonly string[]).includes(entry),
  );
  if (invalid.length > 0) {
    badRequest(`Ukuran tidak valid: ${invalid.join(", ")}.`);
  }
  return PRODUCT_SIZES.filter((size) => raw.includes(size));
}

function parseColors(value: unknown): ProductColor[] {
  if (!Array.isArray(value) || value.length === 0) {
    badRequest("Tambahkan minimal satu warna.");
  }
  return value.map((entry, index) => {
    const color = getBody(entry);
    const name = toText(color.name);
    if (!name) badRequest(`Nama warna ke-${index + 1} wajib diisi.`);
    const rawHex = toText(color.hex) || "#111111";
    const hex = /^#[0-9a-fA-F]{6}$/.test(rawHex) ? rawHex : "#111111";
    return { name, hex };
  });
}

function parseCategory(value: unknown): ProductCategory {
  const raw = toText(value);
  if (!(PRODUCT_CATEGORIES as readonly string[]).includes(raw)) {
    badRequest("Kategori produk tidak valid.");
  }
  return raw as ProductCategory;
}

function parseStatus(value: unknown): ProductStatus {
  const raw = toText(value) || "AKTIF";
  if (!(PRODUCT_STATUSES as readonly string[]).includes(raw)) {
    badRequest("Status produk tidak valid.");
  }
  return raw as ProductStatus;
}

export function parseProductInput(rawBody: unknown): ProductInput {
  const body = getBody(rawBody);
  const input: ProductInput = {
    name: requireText(body, "name", "Nama produk").toUpperCase(),
    dept: parseDepartments(body.dept),
    category: parseCategory(body.category),
    isNew: body.isNew === true || body.isNew === "true" || body.isNew === 1,
    price: requireInteger(body.price, "Harga", { min: 1 }),
    material: toText(body.material) || "100% Katun Premium",
    description: requireText(body, "description", "Deskripsi produk"),
    colors: parseColors(body.colors),
    imgMain: requireText(body, "imgMain", "URL foto produk"),
    imgAlt: toText(body.imgAlt),
    sizes: parseSizes(body.sizes),
    stock: requireInteger(body.stock, "Stok", { min: 0 }),
    status: parseStatus(body.status),
  };
  if (!input.imgAlt) input.imgAlt = input.imgMain;
  return input;
}
