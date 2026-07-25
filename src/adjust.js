/**
 * Applying Wis. Stat. s. 990.001(4)(b) and (4)(c) to a computed date.
 *
 * Two things make this less mechanical than it looks.
 *
 * 1. Saturday is a secular day. Section 990.001(4)(b) extends a deadline only
 *    when it falls on "a Sunday or legal holiday" — Saturday is neither. The
 *    Saturday extension in (4)(c) is narrower: it applies to payment, service,
 *    or filing with a government office, and only when that office has no
 *    Saturday hours. So a lien claim filed with the clerk of circuit court gets
 *    the Saturday extension; a notice served on a private property owner does
 *    not. This library models that distinction with the `target` field.
 *
 * 2. Some deadlines run backwards. The notice of intent under s. 779.06(2) must
 *    be served "at least 30 days before" the claim is filed. Rolling that date
 *    forward off a Sunday would shorten the 30-day gap below the statutory
 *    minimum, so a backward-running deadline is adjusted to the preceding
 *    open day rather than the following one.
 *
 * When the two readings diverge, this module picks the earlier date. An early
 * filing is merely early; a late one destroys the lien.
 */

import { addDays, dayOfWeek, SATURDAY, SUNDAY } from "./dates.js";
import { isLegalHoliday } from "./holidays.js";

/**
 * @typedef {"court" | "owner"} DeadlineTarget
 *   "court" — filing with or payment to a government office (the clerk of
 *   circuit court). Gets the s. 990.001(4)(c) Saturday extension.
 *   "owner" — service on a private party. Sunday and legal holidays only.
 */

/**
 * Is this a day on which the act can be performed?
 *
 * @param {string} iso
 * @param {DeadlineTarget} target
 * @param {object} holidayOptions
 */
function isOpenDay(iso, target, holidayOptions) {
  const weekday = dayOfWeek(iso);
  if (weekday === SUNDAY) return false;
  if (target === "court" && weekday === SATURDAY) return false;
  return !isLegalHoliday(iso, holidayOptions).holiday;
}

/**
 * Why the original date was unavailable, and which paragraph of
 * s. 990.001(4) supplies the extension.
 *
 * The citation depends on the reason, not on the target: a Sunday or legal
 * holiday is (4)(b) whether the act is a filing or service on an owner, and
 * only the Saturday-office-hours case is (4)(c). A caller-supplied closure has
 * no statutory basis at all and reports `citation: null`.
 */
function closureCause(iso, target, holidayOptions) {
  const holiday = isLegalHoliday(iso, holidayOptions);
  if (holiday.holiday) {
    return holiday.source === "additionalClosureDates"
      ? { kind: "local", citation: null }
      : { kind: "holiday", citation: "990.001(4)(b)", name: holiday.name };
  }
  const weekday = dayOfWeek(iso);
  if (weekday === SUNDAY) return { kind: "sunday", citation: "990.001(4)(b)" };
  if (weekday === SATURDAY && target === "court") {
    return { kind: "saturday", citation: "990.001(4)(c)" };
  }
  /* c8 ignore next */
  return { kind: "unknown", citation: null };
}

/**
 * Move a computed deadline to the nearest day on which the act may actually be
 * done, in the direction that preserves the claimant's rights.
 *
 * @param {string} iso              The raw computed date.
 * @param {object} [options]
 * @param {DeadlineTarget} [options.target="owner"]
 * @param {"forward"|"backward"} [options.direction="forward"]
 *   "forward" for a deadline meaning "on or before this date" that the statute
 *   extends; "backward" for a "at least N days before X" deadline, where a
 *   later date would violate the minimum interval.
 * @param {object} [options.holidayOptions]  Passed through to `isLegalHoliday`.
 * @returns {{date: string, adjusted: boolean, from?: string, reason?: string, citation?: string}}
 */
export function adjustForClosures(iso, options = {}) {
  const { target = "owner", direction = "forward", holidayOptions = {} } = options;

  if (isOpenDay(iso, target, holidayOptions)) {
    return { date: iso, adjusted: false };
  }

  const cause = closureCause(iso, target, holidayOptions);
  const step = direction === "backward" ? -1 : 1;
  let candidate = iso;
  // A run of closed days is never longer than a few; 14 is a generous bound
  // that also guarantees termination if the options are misconfigured.
  for (let i = 0; i < 14; i += 1) {
    candidate = addDays(candidate, step);
    if (isOpenDay(candidate, target, holidayOptions)) {
      return {
        date: candidate,
        adjusted: true,
        from: iso,
        reason: describeClosure(iso, cause, direction),
        citation: cause.citation,
      };
    }
  }
  /* c8 ignore next */
  throw new Error(`Could not find an open day within 14 days of ${iso}`);
}

function describeClosure(iso, cause, direction) {
  const moved = direction === "backward" ? "moved back to the previous" : "moved to the next";

  switch (cause.kind) {
    case "holiday":
      return `${iso} is ${cause.name}, a Wisconsin legal holiday, so the date is ${moved} available day.`;
    case "sunday":
      return `${iso} is a Sunday, so the date is ${moved} secular day.`;
    case "saturday":
      return `${iso} is a Saturday and the clerk of circuit court has no Saturday office hours, so the date is ${moved} open day.`;
    case "local":
      return `${iso} was supplied as a closure date, so the date is ${moved} available day.`;
    /* c8 ignore next 2 */
    default:
      return `${iso} is not an available day.`;
  }
}
