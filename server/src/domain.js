export const slots = {
  morning: "Morning (fasting)",
  after_breakfast: "After breakfast",
  after_lunch: "After lunch",
  after_dinner: "After dinner",
};
export function today(timeZone = process.env.APP_TIMEZONE || "Asia/Kolkata") {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const get = (type) => parts.find((p) => p.type === type).value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}
export function validDate(date) {
  return (
    typeof date === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    date >= "0001-01-01" &&
    !Number.isNaN(Date.parse(`${date}T00:00:00Z`)) &&
    new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10) === date
  );
}
export function dateError(date, current = today()) {
  if (!validDate(date)) return "Please enter a valid date.";
  if (date > current) return "Date cannot be in the future.";
  return null;
}
export function readingError({ date, slot, value }, current = today()) {
  if (value === "" || value === undefined || value === null)
    return "Please enter a glucose value.";
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 40 ||
    value > 600
  )
    return "Value must be between 40 and 600 mg/dl.";
  if (!Object.hasOwn(slots, slot)) return "Please choose a valid time slot.";
  return dateError(date, current);
}
export function ranges(date) {
  const start = `${date.slice(0, 7)}-01`;
  const previousEnd = new Date(`${start}T00:00:00Z`);
  previousEnd.setUTCDate(0);
  const end = previousEnd.toISOString().slice(0, 10);
  return {
    daily: [date, date],
    monthToDate: [start, date],
    monthly: [`${end.slice(0, 7)}-01`, end],
  };
}
