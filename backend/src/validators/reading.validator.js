import { dateError, readingError } from "../utils/glucose.js";
import { AppError } from "../utils/AppError.js";

export function validateReading(body) {
  const error = readingError(body);
  if (error) throw new AppError(400, error);
}

export function validateReadingId(id) {
  if (!/^[1-9]\d*$/.test(id)) throw new AppError(404, "Reading not found.");
}

export function validateReportDate(date) {
  const error = dateError(date);
  if (error) throw new AppError(400, error);
}

export function validateReadingQuery(query) {
  const { date } = query;
  if (date !== undefined) validateReportDate(date);
  const page = Number(query.page ?? 1);
  const limit = Number(query.limit ?? 20);
  if (
    !Number.isSafeInteger(page) ||
    page < 1 ||
    page > 1000000 ||
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 100
  ) {
    throw new AppError(
      400,
      "Page must be positive; limit must be between 1 and 100.",
    );
  }
  return { date, page, limit };
}
