import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const currentDir = path.dirname(fileURLToPath(import.meta.url));

export const ROOT_DIR = path.resolve(currentDir, "..", "..");

function loadEnvFile(): void {
  const envPath = path.join(ROOT_DIR, ".env");
  if (!fs.existsSync(envPath)) return;
  for (const rawLine of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const equalsIndex = line.indexOf("=");
    if (equalsIndex === -1) continue;
    const key = line.slice(0, equalsIndex).trim();
    let value = line.slice(equalsIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

loadEnvFile();

function resolveFromRoot(value: string, fallback: string): string {
  const target = value.trim() || fallback;
  return path.isAbsolute(target) ? target : path.resolve(ROOT_DIR, target);
}

export const PORT = Number(process.env.PORT ?? 4000);
export const HOST = process.env.HOST ?? "0.0.0.0";
export const UPLOADS_DIR = resolveFromRoot(
  process.env.UPLOADS_DIR ?? "",
  "uploads",
);
export const JWT_SECRET =
  process.env.JWT_SECRET ?? "yulius-studio-dev-secret-change-me";
export const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN ?? "7d";
export const CORS_ORIGIN = process.env.CORS_ORIGIN ?? "*";
export const AUTO_SEED = process.env.AUTO_SEED !== "false";
export const MAX_UPLOAD_BYTES = Number(
  process.env.MAX_UPLOAD_BYTES ?? 5 * 1024 * 1024,
);
export const DATABASE_URL = process.env.DATABASE_URL ?? "";
