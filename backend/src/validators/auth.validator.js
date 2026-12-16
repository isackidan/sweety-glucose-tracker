import { AppError } from "../utils/AppError.js";

export function validateRegistration({ name, email, password }) {
  if (typeof name !== "string" || !name.trim() || name.trim().length > 100) {
    throw new AppError(400, "Please enter a name up to 100 characters.");
  }
  if (
    typeof email !== "string" ||
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  ) {
    throw new AppError(400, "Please enter a valid email.");
  }
  if (
    typeof password !== "string" ||
    password.length < 8 ||
    Buffer.byteLength(password, "utf8") > 72
  ) {
    throw new AppError(
      400,
      "Password must be at least 8 characters and at most 72 UTF-8 bytes.",
    );
  }
}

export function validateLogin({ email, password }) {
  if (
    typeof email !== "string" ||
    typeof password !== "string" ||
    Buffer.byteLength(password) > 72
  ) {
    throw new AppError(400, "Please enter your email and password.");
  }
}
