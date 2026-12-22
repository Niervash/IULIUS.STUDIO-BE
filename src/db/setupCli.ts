import { closeDb } from "../lib/db.js";
import { ensureUploadsDir, seedDatabase } from "./bootstrap.js";

ensureUploadsDir();
if (process.argv.includes("--seed")) {
  const summary = await seedDatabase();
  console.log("Seed database selesai:", summary);
}
await closeDb();
