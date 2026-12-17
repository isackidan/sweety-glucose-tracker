import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import pg from "pg";
import request from "supertest";
import { createApp } from "../src/app.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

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
    for (const password of ["1234567", "é".repeat(37)]) {
      const invalid = await api
        .post("/api/auth/register")
        .send({ name: "Short", email: "short@example.test", password });
      assert.equal(invalid.status, 400);
      assert.match(invalid.body.error, /at least 8/);
    }
    const boundary = await api.post("/api/auth/register").send({
      name: "Boundary",
      email: "boundary@example.test",
      password: "12345678",
    });
    assert.equal(boundary.status, 201);
    const duplicate = await api.post("/api/auth/register").send({
      name: "Again",
      email: "  ALICE@EXAMPLE.TEST  ",
      password: "Password123!",
    });
    assert.equal(duplicate.status, 409);
    const login = await api
      .post("/api/auth/login")
      .send({ email: "alice@example.test", password: "Password123!" });
    const cookie = login.headers["set-cookie"][0].split(";")[0];
    assert.match(login.headers["set-cookie"][0], /HttpOnly/);
    assert.match(login.headers["set-cookie"][0], /SameSite=Strict/);
    const restored = await api.get("/api/auth/me").set("Cookie", cookie);
    assert.equal(restored.status, 200);
    assert.equal(restored.body.user.email, "alice@example.test");
    assert.equal(restored.body.user.password_hash, undefined);
    const blocked = await api
      .post("/api/auth/logout")
      .set("Cookie", cookie)
      .set("Origin", "https://evil.example")
      .send({});
    assert.equal(blocked.status, 403);
    assert.equal(
      (await api.post("/api/auth/logout").set("Cookie", cookie).send({}))
        .status,
      403,
    );
    const logout = await api
      .post("/api/auth/logout")
      .set("Cookie", cookie)
      .set("Origin", "http://localhost:5173")
      .send({});
    assert.equal(logout.status, 204);
    assert.match(logout.headers["set-cookie"][0], /Expires=Thu, 01 Jan 1970/);
    assert.equal(
      (await api.get("/api/auth/me").set("Cookie", cookie)).status,
      401,
    );
    assert.equal(
      (
        await api
          .get("/api/auth/me")
          .set("Authorization", `Bearer ${login.body.token}`)
      ).status,
      401,
    );
    const claims = jwt.decode(boundary.body.token);
    const expired = jwt.sign(
      { sub: claims.sub, jti: claims.jti },
      "test-secret-that-is-at-least-32-characters",
      { expiresIn: -1, issuer: "sweety", audience: "sweety-api" },
    );
    assert.equal(
      (await api.get("/api/auth/me").set("Authorization", `Bearer ${expired}`))
        .status,
      401,
    );
    const tampered = boundary.body.token.slice(0, -5) + "xxxxx";
    assert.equal(
      (await api.get("/api/auth/me").set("Authorization", `Bearer ${tampered}`))
        .status,
      401,
    );
    await pool.query(
      "UPDATE auth_sessions SET expires_at=NOW()-INTERVAL '1 hour' WHERE token_id=$1",
      [claims.jti],
    );
    assert.equal(
      (
        await api
          .get("/api/auth/me")
          .set("Authorization", `Bearer ${boundary.body.token}`)
      ).status,
      401,
    );
    const cookieFor = (response, name) =>
      response.headers["set-cookie"]
        .find((c) => c.startsWith(name + "="))
        .split(";")[0];
    const origin = "http://127.0.0.1:5174";
    const localLogin = await api
      .post("/api/auth/login")
      .set("Origin", origin)
      .send({ email: "alice@example.test", password: "Password123!" });
    assert.equal(localLogin.status, 200);
    assert.equal(localLogin.headers["access-control-allow-origin"], origin);
    const refreshCookie = cookieFor(localLogin, "sweety_refresh");
    assert.equal(localLogin.body.refreshToken, undefined);
    const accessClaims = jwt.decode(localLogin.body.token);
    assert.equal(accessClaims.exp - accessClaims.iat, 15 * 60);
    const expiredAccess = jwt.sign(
      { sub: accessClaims.sub, jti: accessClaims.jti, type: "access" },
      "test-secret-that-is-at-least-32-characters",
      { expiresIn: -1, issuer: "sweety", audience: "sweety-api" },
    );
    assert.equal(
      (
        await api
          .get("/api/auth/me")
          .set("Authorization", `Bearer ${expiredAccess}`)
      ).status,
      401,
    );
    const refreshRequest = (c) =>
      api
        .post("/api/auth/refresh")
        .set("Origin", origin)
        .set("Cookie", c)
        .send({});
    const renewed = await refreshRequest(refreshCookie);
    assert.equal(renewed.status, 200);
    assert.notEqual(cookieFor(renewed, "sweety_refresh"), refreshCookie);
    assert.equal((await refreshRequest(refreshCookie)).status, 401);
    assert.equal(
      (
        await api
          .get("/api/auth/me")
          .set("Cookie", cookieFor(renewed, "sweety_session"))
      ).status,
      200,
    );
    const nextCookie = cookieFor(renewed, "sweety_refresh");
    const raced = await Promise.all([
      refreshRequest(nextCookie),
      refreshRequest(nextCookie),
    ]);
    assert.deepEqual(raced.map((r) => r.status).sort(), [200, 401]);
    const winner = raced.find((r) => r.status === 200);
    const refreshStored = await pool.query(
      "SELECT refresh_hash,expires_at FROM auth_sessions WHERE token_id=$1",
      [accessClaims.jti],
    );
    assert.match(refreshStored.rows[0].refresh_hash, /^[a-f0-9]{64}$/);
    assert.ok(
      !cookieFor(winner, "sweety_refresh").includes(
        refreshStored.rows[0].refresh_hash,
      ),
    );
    const logoutRefresh = await api
      .post("/api/auth/logout")
      .set("Origin", origin)
      .set("Cookie", cookieFor(winner, "sweety_session"))
      .send({});
    assert.equal(logoutRefresh.status, 204);
    assert.equal(
      (await refreshRequest(cookieFor(winner, "sweety_refresh"))).status,
      401,
    );
    assert.equal(
      (await refreshRequest(cookieFor(boundary, "sweety_refresh"))).status,
      401,
    );
    assert.equal(
      (
        await api
          .post("/api/auth/refresh")
          .set("Origin", "https://evil.example")
          .set("Cookie", nextCookie)
          .send({})
      ).status,
      403,
    );
    assert.equal(
      duplicate.body.error,
      "This email is already registered. Please log in or use another email.",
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
    assert.deepEqual(reports.monthToDate.trend, [
      { date: "2026-10-01", count: 1, average: 80 },
      { date: "2026-10-15", count: 4, average: 130.3 },
    ]);
    const history = await api
      .get("/api/reports/history?from=2025-12&to=2026-10")
      .set(auth(alice));
    assert.equal(history.status, 200);
    assert.equal(history.body.months.length, 11);
    assert.deepEqual(history.body.months[0], {
      month: "2025-12",
      count: 0,
      lowest: null,
      highest: null,
      average: null,
    });
    assert.deepEqual(history.body.months.at(-2), {
      month: "2026-09",
      count: 2,
      lowest: 50,
      highest: 150,
      average: 100,
    });
    assert.equal(history.body.months.at(-1).count, 5);
    const bobHistory = await api
      .get("/api/reports/history?from=2026-09&to=2026-10")
      .set(auth(bob));
    assert.deepEqual(
      bobHistory.body.months.map((month) => month.count),
      [0, 1],
    );
    for (const query of [
      "from=2026-13&to=2026-10",
      "from=2026-10&to=2026-09",
      "from=2026-10&to=2999-01",
      "from=2000-01&to=2026-10",
    ]) {
      assert.equal(
        (await api.get("/api/reports/history?" + query).set(auth(alice)))
          .status,
        400,
      );
    }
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
