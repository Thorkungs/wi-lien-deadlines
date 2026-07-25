import test from "node:test";
import assert from "node:assert/strict";

import {
  addDays,
  addMonths,
  addYears,
  compareISO,
  dayOfWeek,
  diffDays,
  isValidISO,
  maxISO,
  minISO,
  parseISO,
  toISO,
  todayISO,
} from "../src/dates.js";

test("parseISO rejects anything that is not a real calendar date", () => {
  assert.throws(() => parseISO("2025-02-30"), /not a real calendar date/);
  assert.throws(() => parseISO("2025-13-01"), /not a real calendar date/);
  assert.throws(() => parseISO("2025-2-3"), /Malformed date/);
  assert.throws(() => parseISO("March 2, 2026"), /Malformed date/);
  assert.throws(() => parseISO(20260302), /Expected an ISO date string/);
  assert.throws(() => parseISO(null), /Expected an ISO date string/);
});

test("parseISO accepts leap days in leap years only", () => {
  assert.equal(toISO(parseISO("2024-02-29")), "2024-02-29");
  assert.throws(() => parseISO("2026-02-29"), /not a real calendar date/);
});

test("isValidISO mirrors parseISO without throwing", () => {
  assert.equal(isValidISO("2026-06-30"), true);
  assert.equal(isValidISO("2026-06-31"), false);
  assert.equal(isValidISO(undefined), false);
});

test("addDays counts calendar days across month and year boundaries", () => {
  assert.equal(addDays("2026-03-02", 60), "2026-05-01");
  assert.equal(addDays("2026-12-30", 5), "2027-01-04");
  assert.equal(addDays("2026-01-01", -1), "2025-12-31");
  assert.equal(addDays("2026-06-30", 0), "2026-06-30");
});

test("addDays is not disturbed by the daylight saving transition", () => {
  // US DST began 2026-03-08. A naive local-time implementation drops or gains
  // an hour here and can land a deadline on the wrong day.
  assert.equal(addDays("2026-03-07", 1), "2026-03-08");
  assert.equal(addDays("2026-03-08", 1), "2026-03-09");
  assert.equal(addDays("2026-03-01", 30), "2026-03-31");
  assert.equal(addDays("2026-10-31", 10), "2026-11-10");
});

test("addDays handles a leap day", () => {
  assert.equal(addDays("2024-02-28", 1), "2024-02-29");
  assert.equal(addDays("2024-02-29", 1), "2024-03-01");
  assert.equal(addDays("2026-02-28", 1), "2026-03-01");
});

test("addDays requires an integer", () => {
  assert.throws(() => addDays("2026-01-01", 1.5), /must be an integer/);
});

test("addMonths uses the anniversary day when it exists", () => {
  assert.equal(addMonths("2026-06-30", 6), "2026-12-30");
  assert.equal(addMonths("2026-01-15", 6), "2026-07-15");
  assert.equal(addMonths("2026-03-02", 6), "2026-09-02");
});

test("addMonths clamps to the last day of a shorter target month", () => {
  // 6 months from August 31 is the end of February, not March 2 or 3.
  assert.equal(addMonths("2026-08-31", 6), "2027-02-28");
  assert.equal(addMonths("2023-08-31", 6), "2024-02-29");
  assert.equal(addMonths("2026-10-31", 4), "2027-02-28");
  assert.equal(addMonths("2026-05-31", 1), "2026-06-30");
});

test("addMonths works backwards", () => {
  assert.equal(addMonths("2027-02-28", -6), "2026-08-28");
  assert.equal(addMonths("2026-01-31", -1), "2025-12-31");
});

test("addYears clamps February 29", () => {
  assert.equal(addYears("2024-02-29", 2), "2026-02-28");
  assert.equal(addYears("2024-02-29", 4), "2028-02-29");
  assert.equal(addYears("2026-09-01", 2), "2028-09-01");
});

test("diffDays is signed and inclusive of whole days only", () => {
  assert.equal(diffDays("2026-03-02", "2026-05-01"), 60);
  assert.equal(diffDays("2026-05-01", "2026-03-02"), -60);
  assert.equal(diffDays("2026-03-02", "2026-03-02"), 0);
  // Spans the DST transition.
  assert.equal(diffDays("2026-03-01", "2026-03-31"), 30);
});

test("dayOfWeek reports UTC weekdays", () => {
  assert.equal(dayOfWeek("2026-05-03"), 0); // Sunday
  assert.equal(dayOfWeek("2026-05-02"), 6); // Saturday
  assert.equal(dayOfWeek("2026-05-01"), 5); // Friday
});

test("compareISO, minISO and maxISO order dates", () => {
  assert.equal(compareISO("2026-01-01", "2026-01-02"), -1);
  assert.equal(compareISO("2026-01-02", "2026-01-01"), 1);
  assert.equal(compareISO("2026-01-01", "2026-01-01"), 0);
  assert.equal(minISO("2026-01-02", "2026-01-01"), "2026-01-01");
  assert.equal(maxISO("2026-01-02", "2026-01-01"), "2026-01-02");
});

test("todayISO formats a supplied local date without UTC drift", () => {
  // Late-evening local time is the case where a UTC-based implementation
  // reports tomorrow's date.
  assert.equal(todayISO(new Date(2026, 6, 25, 23, 30)), "2026-07-25");
  assert.equal(todayISO(new Date(2026, 0, 5, 0, 15)), "2026-01-05");
});
