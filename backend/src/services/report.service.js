import { AppError } from "../utils/AppError.js";
import { today, ranges, validDate } from "../utils/glucose.js";
import { validateReportDate } from "../validators/reading.validator.js";

function dailyTrend(readings) {
  const days = new Map();
  for (const { date, value } of readings) {
    const stats = days.get(date) ?? { total: 0, count: 0 };
    stats.total += value;
    stats.count++;
    days.set(date, stats);
  }
  return [...days.keys()].sort().map((date) => {
    const { total, count } = days.get(date);
    return { date, count, average: Math.round((total * 10) / count) / 10 };
  });
}

export function createReportService(reports) {
  return {
    async getHistory(userId, from, to) {
      const current = today().slice(0, 7);
      const isMonth = (value) =>
        typeof value === "string" && validDate(value + "-01");
      if (!isMonth(from) || !isMonth(to) || from > to || to > current) {
        throw new AppError(
          400,
          "Choose a valid start and end month through the current month.",
        );
      }
      const monthIndex = (value) =>
        Number(value.slice(0, 4)) * 12 + Number(value.slice(5));
      if (monthIndex(to) - monthIndex(from) >= 24) {
        throw new AppError(400, "Choose a range of up to 24 months.");
      }
      return {
        from,
        to,
        months: await reports.summarizeMonths(userId, from + "-01", to + "-01"),
      };
    },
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
          ...(name === "monthToDate" ? { trend: dailyTrend(readings) } : {}),
        };
      }
      return result;
    },
  };
}
