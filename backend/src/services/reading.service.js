import { AppError } from "../utils/AppError.js";
import { slots } from "../utils/glucose.js";
import {
  validateReading,
  validateReadingId,
  validateReadingQuery,
} from "../validators/reading.validator.js";

export function createReadingService(readings) {
  async function save(userId, body, id) {
    validateReading(body);
    if (id !== undefined) validateReadingId(id);
    try {
      const reading =
        id === undefined
          ? await readings.create(userId, body)
          : await readings.update(userId, id, body);
      if (!reading) throw new AppError(404, "Reading not found.");
      return reading;
    } catch (error) {
      // The unique database constraint also protects concurrent submissions.
      if (error.code === "23505") {
        throw new AppError(
          409,
          `You already have an ${slots[body.slot]} reading for this date. You can add only 4 readings per day.`,
        );
      }
      throw error;
    }
  }

  return {
    list(userId, query) {
      return readings.list(userId, validateReadingQuery(query));
    },
    create(userId, body) {
      return save(userId, body);
    },
    update(userId, id, body) {
      return save(userId, body, id);
    },
    async remove(userId, id) {
      validateReadingId(id);
      if (!(await readings.remove(userId, id)))
        throw new AppError(404, "Reading not found.");
    },
  };
}
