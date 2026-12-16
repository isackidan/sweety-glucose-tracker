import { randomUUID, randomBytes, createHash } from "node:crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { AppError } from "../utils/AppError.js";
import {
  validateRegistration,
  validateLogin,
} from "../validators/auth.validator.js";

export function createAuthService(users, secret, sessions) {
  const duplicateMessage =
    "This email is already registered. Please log in or use another email.";
  const hash = (value) => createHash("sha256").update(value).digest("hex");
  const makeRefresh = (id) => `${id}.${randomBytes(32).toString("hex")}`;
  function response(user, id, refreshToken, expiresAt) {
    return {
      user: { id: user.id, name: user.name, email: user.email },
      token: jwt.sign({ sub: String(user.id), type: "access" }, secret, {
        expiresIn: "15m",
        algorithm: "HS256",
        jwtid: id,
        issuer: "sweety",
        audience: "sweety-api",
      }),
      refreshToken,
      expiresAt,
    };
  }
  async function session(user) {
    const id = randomUUID(),
      refreshToken = makeRefresh(id);
    const saved = await sessions.create(id, user.id, hash(refreshToken));
    return response(user, id, refreshToken, saved.expires_at);
  }

  return {
    async register(body) {
      validateRegistration(body);
      if (await users.findByEmail(body.email.trim().toLowerCase())) {
        throw new AppError(409, duplicateMessage);
      }
      const passwordHash = await bcrypt.hash(body.password, 12);
      try {
        const user = await users.create({
          name: body.name.trim(),
          email: body.email.trim().toLowerCase(),
          passwordHash,
        });
        return session(user);
      } catch (error) {
        if (error.code === "23505") throw new AppError(409, duplicateMessage);
        throw error;
      }
    },
    async refresh(refreshToken) {
      if (
        typeof refreshToken !== "string" ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.[0-9a-f]{64}$/.test(
          refreshToken,
        )
      )
        throw new AppError(
          401,
          "Your session has expired. Please log in again.",
        );
      const id = refreshToken.split(".")[0],
        nextToken = makeRefresh(id);
      const user = await sessions.rotate(
        id,
        hash(refreshToken),
        hash(nextToken),
      );
      if (!user)
        throw new AppError(
          401,
          "Your session has expired. Please log in again.",
        );
      return response(user, id, nextToken, user.expires_at);
    },
    async logout(sessionId) {
      await sessions.remove(sessionId);
    },
    async login(body) {
      validateLogin(body);
      const user = await users.findByEmail(body.email.trim().toLowerCase());
      if (!user || !(await bcrypt.compare(body.password, user.password_hash))) {
        throw new AppError(401, "Email or password is incorrect.");
      }
      return session(user);
    },
  };
}
