import { today, ranges } from "../utils/glucose.js";
import { validateReportDate } from "../validators/reading.validator.js";

export function createReportService(reports) {
  return {
    async getReports(userId, selectedDate) {
      const date = selectedDate || today();
      validateReportDate(date);
      const period = ranges(date);
      const rows = await reports.summarize(userId, period);
      const result = {};
      for (const { name, readings, ...stats } of rows) {
        result[name] = {
          ...stats,
          start: period[name][0],
          end: period[name][1],
          ...(name === "daily" ? { readings } : {}),
        };
      }
      return result;
    },
  };
}
