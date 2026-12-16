import test from "node:test";
import assert from "node:assert/strict";
import { allowedOrigins } from "../src/config/origins.js";

test("local origin aliases are development-only; production uses exact configuration", () => {
  const saved = {
    NODE_ENV: process.env.NODE_ENV,
    CLIENT_ORIGIN: process.env.CLIENT_ORIGIN,
    CLIENT_ORIGINS: process.env.CLIENT_ORIGINS,
  };
  try {
    process.env.CLIENT_ORIGIN = "https://sweety.example";
    delete process.env.CLIENT_ORIGINS;
    process.env.NODE_ENV = "development";
    assert.ok(allowedOrigins().includes("http://127.0.0.1:5174"));
    assert.ok(!allowedOrigins().includes("http://127.0.0.1:9999"));
    process.env.NODE_ENV = "production";
    assert.deepEqual(allowedOrigins(), ["https://sweety.example"]);
    process.env.CLIENT_ORIGINS =
      "https://sweety.example, https://admin.example";
    assert.deepEqual(allowedOrigins(), [
      "https://sweety.example",
      "https://admin.example",
    ]);
  } finally {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});
