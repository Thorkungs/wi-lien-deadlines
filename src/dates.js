/**
 * Calendar arithmetic for Wisconsin statutory deadlines.
 *
 * Every date in this library is a plain ISO calendar date string, `YYYY-MM-DD`.
 * There are no times, no time zones, and no `Date` objects in the public API.
 * Internally we use UTC epoch milliseconds so that day arithmetic can never be
 * shifted by daylight saving time — a bug that silently moves a legal deadline
 * by one day is exactly the kind of bug this library exists to prevent.
 *
 * Statutory basis for the computation rules: Wis. Stat. s. 990.001(4).
 */

const DAY_MS = 86_400_000;
const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Day-of-week constants matching `Date#getUTCDay()`. */
export const SUNDAY = 0;
export const SATURDAY = 6;

/**
 * Parse an ISO calendar date into UTC epoch milliseconds.
 *
 * Rejects malformed strings and dates that do not exist on the calendar
 * (`2025-02-30`), rather than silently rolling them forward the way the
 * `Date` constructor does.
 *
 * @param {string} iso
 * @returns {number} UTC epoch milliseconds at midnight
 */
export function parseISO(iso) {
  if (typeof iso !== "string") {
    throw new TypeError(`Expected an ISO date string (YYYY-MM-DD), got ${typeof iso}`);
  }
  const match = ISO_RE.exec(iso);
  if (!match) {
    throw new RangeError(`Malformed date ${JSON.stringify(iso)} — expected YYYY-MM-DD`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const ms = Date.UTC(year, month - 1, day);
  const back = new Date(ms);
  // Date.UTC rolls 2025-02-30 forward to 2025-03-02; catch that here.
  if (
    back.getUTCFullYear() !== year ||
    back.getUTCMonth() !== month - 1 ||
    back.getUTCDate() !== day
  ) {
    throw new RangeError(`${iso} is not a real calendar date`);
  }
  return ms;
}

/**
 * Format UTC epoch milliseconds back to an ISO calendar date.
 * @param {number} ms
 * @returns {string}
 */
export function toISO(ms) {
  return new Date(ms).toISOString().slice(0, 10);
}

/** True if the string is a well-formed, real calendar date. */
export function isValidISO(iso) {
  try {
    parseISO(iso);
    return true;
  } catch {
    return false;
  }
}

/**
 * Add (or subtract, with a negative `n`) a number of days.
 *
 * Note on Wis. Stat. s. 990.001(4)(a) and (4)(d): a statutory period measured
 * in days excludes the day of the triggering event and includes the last day.
 * That means "within 10 days after the first labor" starting from a first
 * furnishing on the 1st runs through the 11th — which is exactly
 * `addDays(first, 10)`. The exclusion of the first day is already baked into
 * ordinary date addition; no off-by-one correction is needed here.
 *
 * @param {string} iso
 * @param {number} n
 * @returns {string}
 */
export function addDays(iso, n) {
  if (!Number.isInteger(n)) throw new TypeError(`Day count must be an integer, got ${n}`);
  return toISO(parseISO(iso) + n * DAY_MS);
}

/**
 * Add (or subtract) calendar months, clamping to the end of the target month.
 *
 * Wisconsin measures the lien-filing period in months ("within 6 months from
 * the date ... the last labor"), and s. 990.001(4) does not define how a
 * period expressed in months behaves when the anniversary day does not exist
 * in the target month. This implementation uses the common-law anniversary
 * rule with end-of-month clamping: 6 months from August 31 is February 28
 * (or February 29 in a leap year), not March 2 or 3.
 *
 * Clamping is the conservative direction — it never produces a deadline later
 * than the alternative reading, so acting on the clamped date cannot cause a
 * late filing. See `docs` in the README under "Where the statute is silent".
 *
 * @param {string} iso
 * @param {number} n
 * @returns {string}
 */
export function addMonths(iso, n) {
  if (!Number.isInteger(n)) throw new TypeError(`Month count must be an integer, got ${n}`);
  const source = new Date(parseISO(iso));
  const day = source.getUTCDate();
  const targetMonthIndex = source.getUTCMonth() + n;
  const anchor = new Date(Date.UTC(source.getUTCFullYear(), targetMonthIndex, 1));
  const year = anchor.getUTCFullYear();
  const month = anchor.getUTCMonth();
  // Day 0 of the following month is the last day of this one.
  const daysInTargetMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return toISO(Date.UTC(year, month, Math.min(day, daysInTargetMonth)));
}

/**
 * Add (or subtract) calendar years. February 29 clamps to February 28.
 * @param {string} iso
 * @param {number} n
 * @returns {string}
 */
export function addYears(iso, n) {
  return addMonths(iso, n * 12);
}

/**
 * Whole days from `from` to `to`. Negative when `to` precedes `from`.
 * @param {string} from
 * @param {string} to
 * @returns {number}
 */
export function diffDays(from, to) {
  return Math.round((parseISO(to) - parseISO(from)) / DAY_MS);
}

/** Day of week, 0 = Sunday through 6 = Saturday. */
export function dayOfWeek(iso) {
  return new Date(parseISO(iso)).getUTCDay();
}

/** Compare two ISO dates. Returns -1, 0, or 1. */
export function compareISO(a, b) {
  const left = parseISO(a);
  const right = parseISO(b);
  return left < right ? -1 : left > right ? 1 : 0;
}

/** The earlier of two ISO dates. */
export function minISO(a, b) {
  return compareISO(a, b) <= 0 ? a : b;
}

/** The later of two ISO dates. */
export function maxISO(a, b) {
  return compareISO(a, b) >= 0 ? a : b;
}

/** Today's date in the local time zone, as an ISO calendar date. */
export function todayISO(now = new Date()) {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
