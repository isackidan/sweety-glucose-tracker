import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import pg from "pg";
import request from "supertest";
import { createApp } from "../src/app.js";
import bcrypt from "bcryptjs";

test(
  "PostgreSQL API: auth, ownership, CRUD, concurrency and reports",
  { skip: !process.env.TEST_DATABASE_URL },
  async (t) => {
    const schema = `sweety_test_${Date.now()}`;
    const admin = new pg.Pool({
      connectionString: process.env.TEST_DATABASE_URL,
    });
    await admin.query(`CREATE SCHEMA ${schema}`);
    const pool = new pg.Pool({
      connectionString: process.env.TEST_DATABASE_URL,
      options: `-c search_path=${schema}`,
    });
    t.after(async () => {
      await pool.end();
      await admin.query(`DROP SCHEMA ${schema} CASCADE`);
      await admin.end();
    });
    await pool.query(
      await readFile(
        new URL("../src/database/schema.sql", import.meta.url),
        "utf8",
      ),
    );
    const api = request(
      createApp(pool, "test-secret-that-is-at-least-32-characters"),
    );
    const register = async (email) => {
      const r = await api
        .post("/api/auth/register")
        .send({ name: "Test User", email, password: "Password123!" });
      assert.equal(r.status, 201);
      return r.body.token;
    };
    assert.equal((await api.get("/api/readings")).status, 401);
    assert.equal((await api.get("/api/health")).body.status, "ok");
    assert.equal(
      (await api.get("/api/readings").set("Authorization", "Bearer invalid"))
        .status,
      401,
    );
    const malformed = await api
      .post("/api/auth/login")
      .set("Content-Type", "application/json")
      .send("{");
    assert.equal(malformed.status, 400);
    assert.equal(malformed.body.error, "Invalid JSON request.");
    const alice = await register("alice@example.test"),
      bob = await register("bob@example.test");
    const {
      rows: [stored],
    } = await pool.query(
      "SELECT password_hash FROM users WHERE email='alice@example.test'",
    );
    assert.notEqual(stored.password_hash, "Password123!");
    assert.ok(await bcrypt.compare("Password123!", stored.password_hash));
    assert.equal(
      (
        await api.post("/api/auth/register").send({
          name: "Alice",
          email: "ALICE@example.test",
          password: "Password123!",
        })
      ).status,
      409,
    );
    assert.equal(
      (
        await api
          .post("/api/auth/login")
          .send({ email: "alice@example.test", password: "wrong" })
      ).status,
      401,
    );
    assert.equal(
      (
        await api
          .post("/api/auth/login")
          .send({ email: "ALICE@example.test", password: "Password123!" })
      ).status,
      200,
    );
    const auth = (token) => ({ Authorization: `Bearer ${token}` });
    const add = (token, data) =>
      api.post("/api/readings").set(auth(token)).send(data);
    assert.equal((await api.get("/api/unknown").set(auth(alice))).status, 404);
    assert.equal(
      (await api.get("/api/readings?page=0").set(auth(alice))).status,
      400,
    );
    assert.equal(
      (await api.get("/api/readings?date=2026-02-30").set(auth(alice))).status,
      400,
    );
    assert.equal(
      (await api.delete("/api/readings/invalid").set(auth(alice))).status,
      404,
    );
    const base = { date: "2026-10-15", slot: "morning", value: 101 };
    for (const value of ["", null, 39, 601, 120.5])
      assert.equal((await add(alice, { ...base, value })).status, 400);
    assert.equal(
      (await add(alice, { ...base, date: "2999-01-01" })).status,
      400,
    );
    const reading = await add(alice, base);
    assert.equal(reading.status, 201);
    const id = reading.body.id;
    assert.equal((await add(bob, base)).status, 201);
    assert.equal(
      (
        await api
          .put(`/api/readings/${id}`)
          .set(auth(bob))
          .send({ ...base, value: 500 })
      ).status,
      404,
    );
    assert.equal(
      (await api.delete(`/api/readings/${id}`).set(auth(bob))).status,
      404,
    );
    assert.equal(
      (
        await api
          .put(`/api/readings/${id}`)
          .set(auth(alice))
          .send({ ...base, value: 100 })
      ).status,
      200,
    );
    const concurrent = await Promise.all([
      add(alice, { ...base, slot: "after_breakfast", value: 120 }),
      add(alice, { ...base, slot: "after_breakfast", value: 120 }),
    ]);
    assert.deepEqual(concurrent.map((r) => r.status).sort(), [201, 409]);
    await add(alice, { ...base, slot: "after_lunch", value: 140 });
    await add(alice, { ...base, slot: "after_dinner", value: 161 });
    const fifth = await add(alice, { ...base, slot: "after_dinner" });
    assert.equal(fifth.status, 409);
    assert.match(fifth.body.error, /only 4/);
    await add(alice, { date: "2026-10-01", slot: "morning", value: 80 });
    await add(alice, { date: "2026-09-01", slot: "morning", value: 50 });
    await add(alice, { date: "2026-09-30", slot: "morning", value: 150 });
    await add(alice, { date: "2026-08-31", slot: "morning", value: 600 });
    const { body: reports } = await api
      .get("/api/reports?date=2026-10-15")
      .set(auth(alice));
    assert.equal(reports.daily.count, 4);
    assert.equal(reports.daily.average, 130.3);
    assert.equal(reports.daily.lowest, 100);
    assert.equal(reports.daily.highest, 161);
    assert.equal(reports.daily.readings.length, 4);
    assert.equal(reports.monthToDate.count, 5);
    assert.equal(reports.monthly.count, 2);
    assert.equal(reports.monthly.average, 100);
    const empty = await api
      .get("/api/reports?date=2026-07-01")
      .set(auth(alice));
    assert.equal(empty.body.daily.count, 0);
    assert.equal(empty.body.daily.average, null);
    const page = await api.get("/api/readings?page=2&limit=3").set(auth(alice));
    assert.equal(page.body.readings.length, 3);
    assert.equal(page.body.total, 8);
    assert.equal(
      (
        await api
          .put(`/api/readings/${id}`)
          .set(auth(alice))
          .send({ ...base, slot: "after_lunch" })
      ).status,
      409,
    );
    assert.equal(
      (await api.delete(`/api/readings/${id}`).set(auth(alice))).status,
      204,
    );
    assert.equal(
      (await api.delete(`/api/readings/${id}`).set(auth(alice))).status,
      404,
    );
  },
);
