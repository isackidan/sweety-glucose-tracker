import jwt from "jsonwebtoken";
import { AppError } from "../utils/AppError.js";
export const cookieName = "sweety_session";
export function cookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/api",
  };
}
export function authenticate(secret, sessions) {
  return async (req, _res, next) => {
    let payload;
    try {
      const cookie = req.headers.cookie
        ?.split(";")
        .map((s) => s.trim())
        .find((s) => s.startsWith(cookieName + "="))
        ?.slice(cookieName.length + 1);
      const bearer = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
      payload = jwt.verify(bearer || cookie, secret, {
        algorithms: ["HS256"],
        issuer: "sweety",
        audience: "sweety-api",
      });
      if (
        !/^[1-9]\d*$/.test(payload.sub) ||
        !/^[0-9a-f-]{36}$/.test(payload.jti)
      )
        throw new Error("Invalid claims");
    } catch {
      return next(new AppError(401, "Please log in to continue."));
    }
    // Database errors propagate as server errors rather than being mistaken for bad login.
    const user = await sessions.findUser(payload.jti, Number(payload.sub));
    if (!user) return next(new AppError(401, "Please log in to continue."));
    req.userId = user.id;
    req.user = user;
    req.sessionId = payload.jti;
    next();
  };
}

// JSON-only writes plus an explicit origin allowlist protect browser cookie sessions.
// Requests without Origin remain available to non-browser API clients.
export function protectWrites(req, _res, next) {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
  const allowed = process.env.CLIENT_ORIGIN || "http://localhost:5173";
  if (req.headers.origin && req.headers.origin !== allowed)
    return next(new AppError(403, "Request origin is not allowed."));
  if (req.headers["sec-fetch-site"] === "cross-site")
    return next(new AppError(403, "Cross-site requests are not allowed."));
  if (req.headers.cookie?.includes(cookieName + "=") && !req.headers.origin)
    return next(new AppError(403, "A trusted request origin is required."));
  if (
    (["POST", "PUT", "PATCH"].includes(req.method) ||
      Number(req.headers["content-length"]) > 0) &&
    !req.is("application/json")
  )
    return next(new AppError(415, "Please send JSON request data."));
  next();
}
