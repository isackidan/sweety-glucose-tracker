import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { AppError } from "../utils/AppError.js";
import {
  validateRegistration,
  validateLogin,
} from "../validators/auth.validator.js";

export function createAuthService(users, secret) {
  function session(user) {
    return {
      user: { id: user.id, name: user.name, email: user.email },
      token: jwt.sign({ sub: String(user.id) }, secret, {
        expiresIn: "8h",
        algorithm: "HS256",
      }),
    };
  }

  return {
    async register(body) {
      validateRegistration(body);
      const passwordHash = await bcrypt.hash(body.password, 12);
      try {
        const user = await users.create({
          name: body.name.trim(),
          email: body.email.trim().toLowerCase(),
          passwordHash,
        });
        return session(user);
      } catch (error) {
        if (error.code === "23505")
          throw new AppError(409, "An account with this email already exists.");
        throw error;
      }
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
