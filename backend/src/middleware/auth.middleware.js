import jwt from "jsonwebtoken";
import { AppError } from "../utils/AppError.js";

export function authenticate(secret) {
  return (req, _res, next) => {
    try {
      const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
      const payload = jwt.verify(token, secret, { algorithms: ["HS256"] });
      if (!/^[1-9]\d*$/.test(payload.sub)) throw new Error("Invalid subject");
      req.userId = Number(payload.sub);
      next();
    } catch {
      next(new AppError(401, "Please log in to continue."));
    }
  };
}
