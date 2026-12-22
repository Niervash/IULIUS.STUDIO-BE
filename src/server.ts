import { ensureDatabaseReady } from "./db/bootstrap.js";
import { createApp } from "./app/app.js";
import { closeDb } from "./lib/db.js";
import { HOST, PORT } from "./config/index.js";

const app = createApp();

let started = false;
let starting: Promise<void> | null = null;

export async function startServer(): Promise<void> {
  if (started) return;
  if (starting) return starting;
  starting = (async () => {
    await ensureDatabaseReady();
    await new Promise<void>((resolve, reject) => {
      const server = app.listen(PORT, HOST, () => {
        console.log(`IULIUS.STUDIO API berjalan di http://localhost:${PORT}`);
        console.log(`Health check: http://localhost:${PORT}/api/health`);
        started = true;
        resolve();
      });
      server.on("error", (error: NodeJS.ErrnoException) => {
        if (error.code === "EADDRINUSE") {
          console.error(`Port ${PORT} sudah digunakan. Ubah PORT di .env.`);
        } else {
          console.error("Server gagal berjalan:", error);
        }
        reject(error);
      });
      let shuttingDown = false;
      async function shutdown(signal: string): Promise<void> {
        if (shuttingDown) return;
        shuttingDown = true;
        console.log(`Menerima ${signal}, menutup server...`);
        const force = setTimeout(() => process.exit(1), 5000);
        force.unref();
        server.close(async () => {
          await closeDb();
          process.exit(0);
        });
      }
      process.once("SIGINT", () => void shutdown("SIGINT"));
      process.once("SIGTERM", () => void shutdown("SIGTERM"));
    });
  })();
  try {
    await starting;
  } finally {
    starting = null;
  }
}

void startServer().catch((error) => {
  console.error("Server gagal start:", error);
  process.exit(1);
});

export { app };
