export class HttpError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "HttpError";
    this.status = status;
  }
}

export function badRequest(message: string): never {
  throw new HttpError(400, message);
}

export function notFound(message = "Data tidak ditemukan."): never {
  throw new HttpError(404, message);
}

export function conflict(message: string): never {
  throw new HttpError(409, message);
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function getBody(value: unknown): Record<string, unknown> {
  return isRecord(value) ? value : {};
}

export function toText(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return "";
}

export function requireText(
  body: Record<string, unknown>,
  key: string,
  label: string,
): string {
  const value = toText(body[key]);
  if (!value) {
    badRequest(`${label} wajib diisi.`);
  }
  return value;
}

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function requireEmail(
  body: Record<string, unknown>,
  key = "email",
  label = "Email",
): string {
  const value = requireText(body, key, label).toLowerCase();
  if (!EMAIL_PATTERN.test(value)) {
    badRequest("Format email tidak valid.");
  }
  return value;
}

export function requireInteger(
  value: unknown,
  label: string,
  options: { min?: number } = {},
): number {
  const raw =
    typeof value === "number"
      ? value
      : typeof value === "string" && value.trim() !== ""
        ? Number(value)
        : Number.NaN;
  if (!Number.isFinite(raw) || !Number.isInteger(raw)) {
    badRequest(`${label} harus berupa angka bulat.`);
  }
  if (options.min !== undefined && raw < options.min) {
    badRequest(`${label} minimal ${options.min}.`);
  }
  return raw;
}

export function todayDate(): Date {
  return new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`);
}

export function nowIso(): string {
  return new Date().toISOString();
}
