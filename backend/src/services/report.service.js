import { today, ranges } from "../utils/glucose.js";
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
