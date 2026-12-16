import express from "express";
import cors from "cors";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { slots, today, dateError, readingError, ranges } from "./domain.js";

export function createApp(db, secret) {
  const app = express();
  app.use(helmet());
  app.use(
    cors({ origin: process.env.CLIENT_ORIGIN || "http://localhost:5173" }),
  );
  app.use(express.json({ limit: "10kb" }));
  app.get("/api/health", (_req, res) =>
    res.json({ status: "ok", today: today() }),
  );
  const authLimit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "Too many attempts. Please try again later." },
  });
  const sign = (user) =>
    jwt.sign({ sub: String(user.id) }, secret, {
      expiresIn: "8h",
      algorithm: "HS256",
    });
  const publicUser = (user) => ({
    id: user.id,
    name: user.name,
    email: user.email,
  });
  app.post("/api/auth/register", authLimit, async (req, res) => {
    const { name, email, password } = req.body || {};
    if (typeof name !== "string" || !name.trim() || name.trim().length > 100)
      return res
        .status(400)
        .json({ error: "Please enter a name up to 100 characters." });
    if (
      typeof email !== "string" ||
      email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
    )
      return res.status(400).json({ error: "Please enter a valid email." });
    if (
      typeof password !== "string" ||
      password.length < 8 ||
      Buffer.byteLength(password, "utf8") > 72
    )
      return res.status(400).json({
        error:
          "Password must be at least 8 characters and at most 72 UTF-8 bytes.",
      });
    const hash = await bcrypt.hash(password, 12);
    try {
      const {
        rows: [user],
      } = await db.query(
        "INSERT INTO users(name,email,password_hash) VALUES($1,$2,$3) RETURNING id,name,email",
        [name.trim(), email.trim().toLowerCase(), hash],
      );
      res.status(201).json({ user: publicUser(user), token: sign(user) });
    } catch (e) {
      if (e.code === "23505")
        return res
          .status(409)
          .json({ error: "An account with this email already exists." });
      throw e;
    }
  });
  app.post("/api/auth/login", authLimit, async (req, res) => {
    const { email, password } = req.body || {};
    if (
      typeof email !== "string" ||
      typeof password !== "string" ||
      Buffer.byteLength(password) > 72
    )
      return res
        .status(400)
        .json({ error: "Please enter your email and password." });
    const {
      rows: [user],
    } = await db.query("SELECT * FROM users WHERE email=$1", [
      email.trim().toLowerCase(),
    ]);
    if (!user || !(await bcrypt.compare(password, user.password_hash)))
      return res.status(401).json({ error: "Email or password is incorrect." });
    res.json({ user: publicUser(user), token: sign(user) });
  });
  app.use("/api", (req, res, next) => {
    try {
      const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
      const payload = jwt.verify(token, secret, { algorithms: ["HS256"] });
      if (!/^[1-9]\d*$/.test(payload.sub)) throw new Error("Invalid subject");
      req.userId = Number(payload.sub);
      next();
    } catch {
      res.status(401).json({ error: "Please log in to continue." });
    }
  });
  const columns = "id, to_char(date,'YYYY-MM-DD') AS date, slot, value";
  app.get("/api/readings", async (req, res) => {
    const { date } = req.query;
    if (date !== undefined && dateError(date))
      return res.status(400).json({ error: dateError(date) });
    const page = Number(req.query.page ?? 1),
      limit = Number(req.query.limit ?? 20);
    if (
      !Number.isSafeInteger(page) ||
      page < 1 ||
      page > 1000000 ||
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > 100
    )
      return res.status(400).json({
        error: "Page must be positive; limit must be between 1 and 100.",
      });
    const filter = date ? " AND date=$2" : "";
    const params = date ? [req.userId, date] : [req.userId];
    const {
      rows: [{ count }],
    } = await db.query(
      `SELECT count(*)::int AS count FROM readings WHERE user_id=$1${filter}`,
      params,
    );
    const { rows } = await db.query(
      `SELECT ${columns} FROM readings WHERE user_id=$1${filter} ORDER BY date DESC, CASE slot WHEN 'morning' THEN 1 WHEN 'after_breakfast' THEN 2 WHEN 'after_lunch' THEN 3 ELSE 4 END LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, (page - 1) * limit],
    );
    res.json({ readings: rows, total: count, page, limit });
  });
  async function save(req, res, edit) {
    const body = req.body || {};
    const error = readingError(body);
    if (error) return res.status(400).json({ error });
    if (edit && !/^[1-9]\d*$/.test(req.params.id))
      return res.status(404).json({ error: "Reading not found." });
    try {
      const {
        rows: [reading],
      } = edit
        ? await db.query(
            `UPDATE readings SET date=$1,slot=$2,value=$3 WHERE id=$4 AND user_id=$5 RETURNING ${columns}`,
            [body.date, body.slot, body.value, req.params.id, req.userId],
          )
        : await db.query(
            `INSERT INTO readings(date,slot,value,user_id) VALUES($1,$2,$3,$4) RETURNING ${columns}`,
            [body.date, body.slot, body.value, req.userId],
          );
      if (!reading)
        return res.status(404).json({ error: "Reading not found." });
      res.status(edit ? 200 : 201).json(reading);
    } catch (e) {
      if (e.code === "23505")
        return res.status(409).json({
          error: `You already have an ${slots[body.slot]} reading for this date. You can add only 4 readings per day.`,
        });
      throw e;
    }
  }
  app.post("/api/readings", (req, res) => save(req, res, false));
  app.put("/api/readings/:id", (req, res) => save(req, res, true));
  app.delete("/api/readings/:id", async (req, res) => {
    if (!/^[1-9]\d*$/.test(req.params.id))
      return res.status(404).json({ error: "Reading not found." });
    const { rowCount } = await db.query(
      "DELETE FROM readings WHERE id=$1 AND user_id=$2",
      [req.params.id, req.userId],
    );
    if (!rowCount) return res.status(404).json({ error: "Reading not found." });
    res.status(204).end();
  });
  app.get("/api/reports", async (req, res) => {
    const date = req.query.date || today();
    if (dateError(date))
      return res.status(400).json({ error: dateError(date) });
    const reports = {};
    // One SQL statement gives all three reports a consistent database snapshot.
    const period = ranges(date);
    const { rows } = await db.query(
      `WITH periods(name,start_date,end_date) AS (VALUES ('daily',$2::date,$3::date),('monthToDate',$4::date,$5::date),('monthly',$6::date,$7::date))
   SELECT p.name, count(r.id)::int AS count, max(r.value) AS highest, min(r.value) AS lowest, round(avg(r.value),1)::float AS average,
   coalesce(json_agg(json_build_object('id',r.id,'date',to_char(r.date,'YYYY-MM-DD'),'slot',r.slot,'value',r.value) ORDER BY CASE r.slot WHEN 'morning' THEN 1 WHEN 'after_breakfast' THEN 2 WHEN 'after_lunch' THEN 3 ELSE 4 END) FILTER (WHERE r.id IS NOT NULL),'[]') AS readings
   FROM periods p LEFT JOIN readings r ON r.user_id=$1 AND r.date BETWEEN p.start_date AND p.end_date GROUP BY p.name`,
      [req.userId, ...period.daily, ...period.monthToDate, ...period.monthly],
    );
    for (const row of rows) {
      const { name, readings, ...stats } = row;
      reports[name] = {
        ...stats,
        start: period[name][0],
        end: period[name][1],
        ...(name === "daily" ? { readings } : {}),
      };
    }
    res.json(reports);
  });
  app.use("/api", (_req, res) =>
    res.status(404).json({ error: "Endpoint not found." }),
  );
  app.use((error, _req, res, _next) => {
    if (error.type === "entity.parse.failed")
      return res.status(400).json({ error: "Invalid JSON request." });
    if (error.type === "entity.too.large")
      return res.status(413).json({ error: "Request is too large." });
    console.error(error);
    res.status(500).json({ error: "Something went wrong. Please try again." });
  });
  return app;
}
