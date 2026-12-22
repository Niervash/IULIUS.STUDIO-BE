import { seedDatabase } from "./bootstrap.js";
import { closeDb } from "../lib/db.js";

const summary = await seedDatabase();
console.log("Seed database selesai:", summary);
await closeDb();
