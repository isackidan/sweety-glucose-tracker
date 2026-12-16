import express from "express";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { pool } from "./db.js";
import { createApp } from "./app.js";
const secret = process.env.JWT_SECRET;
if (!secret || secret.length < 32 || secret.includes("replace-with"))
  throw new Error("Set a random JWT_SECRET of at least 32 characters in .env.");
if (!process.env.DATABASE_URL) throw new Error("Set DATABASE_URL in .env.");
await pool.query("SELECT 1");
const app = createApp(pool, secret);
const client = fileURLToPath(new URL("../../client/dist/", import.meta.url));
if (existsSync(client)) {
  app.use(express.static(client));
  app.get("/{*path}", (_req, res) => res.sendFile(`${client}/index.html`));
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
