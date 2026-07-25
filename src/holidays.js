/**
 * Wisconsin legal holidays — Wis. Stat. s. 995.20.
 *
 * These matter because Wis. Stat. s. 990.001(4)(b) lets an act due on "a Sunday
 * or legal holiday" be done "on the next secular day," and s. 990.001(4)(c)
 * extends a filing due on a Saturday when the government office is closed.
 * Getting the holiday list wrong moves a filing deadline.
 */

import { toISO, dayOfWeek, addDays, SUNDAY } from "./dates.js";

/** ISO date of the `n`th `weekday` of a month. `weekday`: 0 = Sunday. */
function nthWeekdayOfMonth(year, month, weekday, n) {
  const firstOfMonth = new Date(Date.UTC(year, month - 1, 1));
  const shift = (weekday - firstOfMonth.getUTCDay() + 7) % 7;
  return toISO(Date.UTC(year, month - 1, 1 + shift + (n - 1) * 7));
}

/** ISO date of the last `weekday` of a month. */
function lastWeekdayOfMonth(year, month, weekday) {
  const lastOfMonth = new Date(Date.UTC(year, month, 0));
  const shift = (lastOfMonth.getUTCDay() - weekday + 7) % 7;
  return toISO(Date.UTC(year, month, 0 - shift));
}

/** ISO date of a fixed month/day. */
function fixed(year, month, day) {
  return toISO(Date.UTC(year, month - 1, day));
}

/**
 * The two election days that s. 995.20 designates as legal holidays.
 *
 * Wisconsin's partisan primary is held on the 2nd Tuesday in August and the
 * general election on the Tuesday after the 1st Monday in November, in
 * even-numbered years. These are the only entries on the holiday list whose
 * dates are not fixed by s. 995.20 itself, and in practice clerk of circuit
 * court offices generally stay open on them.
 *
 * Because of that, they are EXCLUDED from `isLegalHoliday` by default. See the
 * note on `includeElectionDays` in that function — the default is the direction
 * that produces the earlier, safer deadline.
 */
function electionDays(year) {
  if (year % 2 !== 0) return [];
  const generalMonday = nthWeekdayOfMonth(year, 11, 1, 1);
  return [
    {
      date: nthWeekdayOfMonth(year, 8, 2, 2),
      name: "Partisan primary election day",
      statute: "Wis. Stat. s. 995.20",
      election: true,
    },
    {
      date: addDays(generalMonday, 1),
      name: "General election day",
      statute: "Wis. Stat. s. 995.20",
      election: true,
    },
  ];
}

/**
 * Every Wisconsin legal holiday in a calendar year, as unobserved (statutory)
 * dates. Use `wisconsinHolidays` for the observed dates.
 *
 * @param {number} year
 * @returns {Array<{date: string, name: string, statute: string, election?: boolean}>}
 */
export function statutoryHolidays(year) {
  const statute = "Wis. Stat. s. 995.20";
  return [
    { date: fixed(year, 1, 1), name: "January 1", statute },
    { date: nthWeekdayOfMonth(year, 1, 1, 3), name: "Martin Luther King, Jr. Day", statute },
    { date: nthWeekdayOfMonth(year, 2, 1, 3), name: "Washington's and Lincoln's birthdays (observed)", statute },
    { date: lastWeekdayOfMonth(year, 5, 1), name: "Memorial Day", statute },
    { date: fixed(year, 6, 19), name: "Juneteenth Day", statute },
    { date: fixed(year, 7, 4), name: "Independence Day", statute },
    { date: nthWeekdayOfMonth(year, 9, 1, 1), name: "Labor Day", statute },
    { date: nthWeekdayOfMonth(year, 10, 1, 2), name: "2nd Monday in October", statute },
    { date: fixed(year, 11, 11), name: "Veterans Day", statute },
    { date: nthWeekdayOfMonth(year, 11, 4, 4), name: "Thanksgiving Day", statute },
    { date: fixed(year, 12, 25), name: "Christmas Day", statute },
    ...electionDays(year),
  ].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

/**
 * Wisconsin legal holidays with the Sunday shift applied.
 *
 * Section 995.20 provides that a holiday falling on a Sunday is observed the
 * following day. Fixed-date holidays are therefore shifted to Monday; holidays
 * already defined as a weekday (Thanksgiving, Labor Day, the election days)
 * can never fall on a Sunday and are unaffected.
 *
 * @param {number} year
 * @param {{observeSundayShift?: boolean}} [options]
 */
export function wisconsinHolidays(year, options = {}) {
  const { observeSundayShift = true } = options;
  return statutoryHolidays(year).map((holiday) => {
    if (!observeSundayShift || dayOfWeek(holiday.date) !== SUNDAY) return holiday;
    return { ...holiday, date: addDays(holiday.date, 1), observedShift: true, statutoryDate: holiday.date };
  });
}

/**
 * Is this date a Wisconsin legal holiday?
 *
 * @param {string} iso
 * @param {object} [options]
 * @param {boolean} [options.includeElectionDays=false]
 *   Election days are legal holidays under s. 995.20, but courthouses generally
 *   remain open on them. Counting them would push a filing deadline LATER,
 *   and a deadline computed too late destroys the lien. Off by default;
 *   turn it on only if you have confirmed the clerk's office is closed.
 * @param {boolean} [options.observeSundayShift=true]
 * @param {string[]} [options.additionalClosureDates=[]]
 *   Extra dates to treat as closures — a county-specific court closure, for
 *   instance. These are honored regardless of the statutory list.
 * @returns {{holiday: boolean, name?: string, statute?: string, source?: string}}
 */
export function isLegalHoliday(iso, options = {}) {
  const {
    includeElectionDays = false,
    observeSundayShift = true,
    additionalClosureDates = [],
  } = options;

  if (additionalClosureDates.includes(iso)) {
    return { holiday: true, name: "Local closure", source: "additionalClosureDates" };
  }

  const year = Number(iso.slice(0, 4));
  // A Sunday-shifted holiday from late December lands in the next year, so
  // check the adjacent years too.
  const candidates = [year - 1, year, year + 1].flatMap((y) =>
    wisconsinHolidays(y, { observeSundayShift })
  );

  const match = candidates.find(
    (holiday) => holiday.date === iso && (includeElectionDays || !holiday.election)
  );

  return match
    ? { holiday: true, name: match.name, statute: match.statute, source: "statute" }
    : { holiday: false };
}
