import { AppError } from "../utils/AppError.js";

export function notFound(_req, _res, next) {
  next(new AppError(404, "Endpoint not found."));
}

// Express recognises an error handler by its four arguments.
export function errorHandler(error, _req, res, _next) {
  if (error instanceof AppError) {
    return res.status(error.status).json({ error: error.message });
  }
  if (error.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Invalid JSON request." });
  }
  if (error.type === "entity.too.large") {
    return res.status(413).json({ error: "Request is too large." });
  }
  console.error(error);
  res.status(500).json({ error: "Something went wrong. Please try again." });
}
