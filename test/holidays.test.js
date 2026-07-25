import test from "node:test";
import assert from "node:assert/strict";

import { isLegalHoliday, statutoryHolidays, wisconsinHolidays } from "../src/holidays.js";
import { dayOfWeek } from "../src/dates.js";

function dateOf(list, name) {
  const found = list.find((holiday) => holiday.name === name);
  assert.ok(found, `expected a holiday named ${name}`);
  return found.date;
}

test("the 2026 holiday list matches Wis. Stat. s. 995.20", () => {
  const holidays = statutoryHolidays(2026);
  assert.equal(dateOf(holidays, "January 1"), "2026-01-01");
  assert.equal(dateOf(holidays, "Martin Luther King, Jr. Day"), "2026-01-19");
  assert.equal(dateOf(holidays, "Washington's and Lincoln's birthdays (observed)"), "2026-02-16");
  assert.equal(dateOf(holidays, "Memorial Day"), "2026-05-25");
  assert.equal(dateOf(holidays, "Juneteenth Day"), "2026-06-19");
  assert.equal(dateOf(holidays, "Independence Day"), "2026-07-04");
  assert.equal(dateOf(holidays, "Labor Day"), "2026-09-07");
  assert.equal(dateOf(holidays, "2nd Monday in October"), "2026-10-12");
  assert.equal(dateOf(holidays, "Veterans Day"), "2026-11-11");
  assert.equal(dateOf(holidays, "Thanksgiving Day"), "2026-11-26");
  assert.equal(dateOf(holidays, "Christmas Day"), "2026-12-25");
});

test("floating holidays land on the right weekday in several years", () => {
  for (const year of [2024, 2025, 2026, 2027, 2028]) {
    const holidays = statutoryHolidays(year);
    assert.equal(dayOfWeek(dateOf(holidays, "Martin Luther King, Jr. Day")), 1, `MLK ${year}`);
    assert.equal(dayOfWeek(dateOf(holidays, "Memorial Day")), 1, `Memorial Day ${year}`);
    assert.equal(dayOfWeek(dateOf(holidays, "Labor Day")), 1, `Labor Day ${year}`);
    assert.equal(dayOfWeek(dateOf(holidays, "Thanksgiving Day")), 4, `Thanksgiving ${year}`);
  }
});

test("Memorial Day is the LAST Monday in May, not the fourth", () => {
  // May 2027 has five Mondays; a "4th Monday" implementation returns May 24.
  assert.equal(dateOf(statutoryHolidays(2027), "Memorial Day"), "2027-05-31");
  assert.equal(dateOf(statutoryHolidays(2026), "Memorial Day"), "2026-05-25");
});

test("election days appear on the statutory list only in even years", () => {
  const evenYear = statutoryHolidays(2026).filter((holiday) => holiday.election);
  assert.equal(evenYear.length, 2);
  assert.equal(dateOf(evenYear, "Partisan primary election day"), "2026-08-11");
  assert.equal(dateOf(evenYear, "General election day"), "2026-11-03");

  const oddYear = statutoryHolidays(2027).filter((holiday) => holiday.election);
  assert.deepEqual(oddYear, []);
});

test("a fixed-date holiday falling on Sunday is observed the next day", () => {
  // January 1, 2023 was a Sunday.
  assert.equal(dateOf(statutoryHolidays(2023), "January 1"), "2023-01-01");
  assert.equal(dateOf(wisconsinHolidays(2023), "January 1"), "2023-01-02");
  assert.equal(isLegalHoliday("2023-01-02").holiday, true);

  // December 25, 2022 was a Sunday.
  assert.equal(dateOf(wisconsinHolidays(2022), "Christmas Day"), "2022-12-26");
});

test("the Sunday shift can be turned off", () => {
  assert.equal(dateOf(wisconsinHolidays(2023, { observeSundayShift: false }), "January 1"), "2023-01-01");
  assert.equal(isLegalHoliday("2023-01-02", { observeSundayShift: false }).holiday, false);
});

test("election days are excluded from isLegalHoliday unless asked for", () => {
  // Courthouses generally stay open on election day, and counting it as a
  // closure would push a filing deadline later than it really is.
  assert.equal(isLegalHoliday("2026-08-11").holiday, false);
  assert.equal(isLegalHoliday("2026-08-11", { includeElectionDays: true }).holiday, true);
  assert.equal(isLegalHoliday("2026-11-03").holiday, false);
  assert.equal(isLegalHoliday("2026-11-03", { includeElectionDays: true }).holiday, true);
});

test("isLegalHoliday reports the name and the statute", () => {
  const result = isLegalHoliday("2026-06-19");
  assert.equal(result.holiday, true);
  assert.equal(result.name, "Juneteenth Day");
  assert.equal(result.statute, "Wis. Stat. s. 995.20");
  assert.equal(result.source, "statute");
});

test("ordinary days are not holidays", () => {
  assert.equal(isLegalHoliday("2026-06-18").holiday, false);
  assert.equal(isLegalHoliday("2026-03-02").holiday, false);
});

test("caller-supplied closure dates override the statutory list", () => {
  const result = isLegalHoliday("2026-03-02", { additionalClosureDates: ["2026-03-02"] });
  assert.equal(result.holiday, true);
  assert.equal(result.source, "additionalClosureDates");
});

test("the holiday list is sorted and free of duplicate dates", () => {
  for (const year of [2024, 2025, 2026, 2027]) {
    const dates = statutoryHolidays(year).map((holiday) => holiday.date);
    assert.deepEqual(dates, [...dates].sort(), `sorted in ${year}`);
    assert.equal(new Set(dates).size, dates.length, `no duplicates in ${year}`);
  }
});
