import express from "express";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { pool } from "./config/db.js";
import { createApp } from "./app.js";
const secret = process.env.JWT_SECRET;
if (!secret || secret.length < 32 || secret.includes("replace-with"))
  throw new Error("Set a random JWT_SECRET of at least 32 characters in .env.");
if (!process.env.DATABASE_URL) throw new Error("Set DATABASE_URL in .env.");
try {
  await pool.query("SELECT 1");
} catch (error) {
  if (error.code !== "ECONNREFUSED") throw error;
  console.error(
    "PostgreSQL is not accepting connections. Start the database configured in DATABASE_URL, run npm run db:migrate, and restart the app.",
  );
  await pool.end();
  process.exit(1);
}
const app = createApp(pool, secret);
const frontend = fileURLToPath(
  new URL("../../frontend/dist/", import.meta.url),
);
if (existsSync(frontend)) {
  app.use(express.static(frontend));
  app.get("/{*path}", (_req, res) => res.sendFile(`${frontend}/index.html`));
}
const server = app.listen(process.env.PORT || 3001, () =>
  console.log("Sweety API ready"),
);
process.on("SIGTERM", () =>
  server.close(async () => {
    await pool.end();
    process.exit(0);
  }),
);
