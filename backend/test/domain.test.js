import test from "node:test";
import assert from "node:assert/strict";
import {
  readingError,
  ranges,
  dateError,
  today,
} from "../src/utils/glucose.js";
const base = { date: "2026-10-15", slot: "morning", value: 110 };
test("required, integer and inclusive glucose bounds", () => {
  for (const value of ["", null, undefined])
    assert.equal(
      readingError({ ...base, value }, "2026-10-15"),
      "Please enter a glucose value.",
    );
  for (const value of [39, 601, 100.5, "100", NaN])
    assert.match(
      readingError({ ...base, value }, "2026-10-15"),
      /between 40 and 600/,
    );
  for (const value of [40, 600])
    assert.equal(readingError({ ...base, value }, "2026-10-15"), null);
});
test("rejects impossible dates, future dates and invalid slots", () => {
  assert.match(dateError("2026-02-29", "2026-10-15"), /valid date/);
  assert.match(dateError("2026-10-16", "2026-10-15"), /future/);
  assert.equal(dateError("2024-02-29", "2026-10-15"), null);
  assert.match(
    readingError({ ...base, slot: "toString" }, "2026-10-15"),
    /time slot/,
  );
});
test("report ranges handle selected month, leap years and year rollover", () => {
  assert.deepEqual(ranges("2026-10-15"), {
    daily: ["2026-10-15", "2026-10-15"],
    monthToDate: ["2026-10-01", "2026-10-15"],
    monthly: ["2026-09-01", "2026-09-30"],
  });
  assert.deepEqual(ranges("2026-01-01").monthly, ["2025-12-01", "2025-12-31"]);
  assert.deepEqual(ranges("2024-03-30").monthly, ["2024-02-01", "2024-02-29"]);
  assert.match(today(), /^\d{4}-\d{2}-\d{2}$/);
});
