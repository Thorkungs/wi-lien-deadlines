/**
 * wi-lien-deadlines — Wisconsin construction lien deadlines, computed from the
 * statute and cited back to it.
 *
 * Public entry point. See the README for the full input reference.
 *
 *   import { computeDeadlines } from "wi-lien-deadlines";
 *
 *   const result = computeDeadlines({
 *     role: "subcontractor",
 *     firstFurnishing: "2026-03-02",
 *     lastFurnishing: "2026-06-30",
 *     improvement: { character: "residential", familyUnits: 1 },
 *   });
 *
 * NOT LEGAL ADVICE. This is a scheduling aid. Verify every date against the
 * current statute and against counsel before relying on it.
 */

import { isValidISO, todayISO, compareISO } from "./dates.js";
import { analyzeNotice, ROLES, IMPROVEMENT_CHARACTERS } from "./rules.js";
import { computeDeadlineSet, STATUS } from "./deadlines.js";
import { CITATIONS, cite } from "./statutes.js";

export { ROLES, IMPROVEMENT_CHARACTERS, STATUS, CITATIONS, cite };
export { wisconsinHolidays, statutoryHolidays, isLegalHoliday } from "./holidays.js";
export { adjustForClosures } from "./adjust.js";
export { addDays, addMonths, addYears, diffDays, todayISO, isValidISO } from "./dates.js";
export { analyzeNotice } from "./rules.js";

export const DISCLAIMER =
  "wi-lien-deadlines computes dates from the text of Wis. Stat. ch. 779 and s. 990.001(4). " +
  "It is a scheduling aid, not legal advice, and it does not create an attorney-client " +
  "relationship. Statutes change, courts construe them, and facts you did not enter can move a " +
  "deadline. Confirm every date independently before acting on it.";

/** Optional date fields recording what has already been done. */
const EVENT_FIELDS = [
  "preliminaryNoticeServedOn",
  "noticeOfIntentServedOn",
  "lienClaimFiledOn",
  "lienClaimCopyServedOn",
  "foreclosureActionFiledOn",
];

class InputError extends Error {
  constructor(message) {
    super(message);
    this.name = "InputError";
  }
}

export { InputError };

function requireDate(value, field) {
  if (!isValidISO(value)) {
    throw new InputError(`${field} must be a valid ISO date (YYYY-MM-DD); received ${JSON.stringify(value)}`);
  }
  return value;
}

function optionalDate(value, field) {
  if (value == null || value === "") return null;
  return requireDate(value, field);
}

function requireEnum(value, allowed, field) {
  if (!allowed.includes(value)) {
    throw new InputError(`${field} must be one of ${allowed.join(", ")}; received ${JSON.stringify(value)}`);
  }
  return value;
}

/**
 * Validate and fill in the input object.
 *
 * Booleans default to `false` rather than `undefined` so the rule engine never
 * silently treats "not supplied" as "true". The one input whose absence is
 * genuinely load-bearing — the family unit count on a residential project — is
 * left as `null` and surfaces as an indeterminate result instead of a guess.
 *
 * @param {object} raw
 */
export function normalizeInput(raw) {
  if (!raw || typeof raw !== "object") {
    throw new InputError("computeDeadlines expects an input object");
  }

  const improvementRaw = raw.improvement ?? {};
  const character = requireEnum(
    improvementRaw.character ?? "residential",
    IMPROVEMENT_CHARACTERS,
    "improvement.character"
  );

  let familyUnits = improvementRaw.familyUnits;
  if (familyUnits == null || familyUnits === "") {
    familyUnits = null;
  } else if (!Number.isInteger(familyUnits) || familyUnits < 0) {
    throw new InputError(
      `improvement.familyUnits must be a non-negative integer or null; received ${JSON.stringify(familyUnits)}`
    );
  }

  const input = {
    role: requireEnum(raw.role, ROLES, "role"),
    firstFurnishing: requireDate(raw.firstFurnishing, "firstFurnishing"),
    lastFurnishing: requireDate(raw.lastFurnishing, "lastFurnishing"),
    improvement: { character, familyUnits },
    contractedDirectlyWithOwner: raw.contractedDirectlyWithOwner ?? raw.role === "prime",
    hasWrittenContractWithOwner: raw.hasWrittenContractWithOwner === true,
    usesSubcontractors: raw.usesSubcontractors ?? raw.role === "prime",
    claimantIsLandOwner: raw.claimantIsLandOwner === true,
    primeIsLandOwner: raw.primeIsLandOwner === true,
    asOf: raw.asOf ? requireDate(raw.asOf, "asOf") : todayISO(),
    dueSoonWithinDays: raw.dueSoonWithinDays ?? 14,
    holidayOptions: {
      includeElectionDays: raw.includeElectionDays === true,
      observeSundayShift: raw.observeSundayShift !== false,
      additionalClosureDates: raw.additionalClosureDates ?? [],
    },
  };

  for (const field of EVENT_FIELDS) {
    input[field] = optionalDate(raw[field], field);
  }

  if (!Number.isInteger(input.dueSoonWithinDays) || input.dueSoonWithinDays < 0) {
    throw new InputError(
      `dueSoonWithinDays must be a non-negative integer; received ${JSON.stringify(raw.dueSoonWithinDays)}`
    );
  }

  for (const date of input.holidayOptions.additionalClosureDates) {
    requireDate(date, "additionalClosureDates[]");
  }

  return input;
}

/** Urgency order used when sorting the deadline list for display. */
const STATUS_RANK = {
  [STATUS.MISSED]: 0,
  [STATUS.EXPIRED]: 1,
  [STATUS.DUE_TODAY]: 2,
  [STATUS.DUE_SOON]: 3,
  [STATUS.UPCOMING]: 4,
  [STATUS.UNKNOWN]: 5,
  [STATUS.PENDING_EVENT]: 6,
  [STATUS.SATISFIED]: 7,
  [STATUS.NOT_REQUIRED]: 8,
};

/**
 * Compute the full Wisconsin construction lien deadline set for one claimant.
 *
 * @param {object} raw
 * @param {"prime"|"subcontractor"|"supplier"|"laborer"} raw.role
 * @param {string} raw.firstFurnishing  ISO date of first labor/services/materials.
 * @param {string} raw.lastFurnishing   ISO date of last labor/services/materials.
 * @param {{character?: "residential"|"nonresidential"|"mixed", familyUnits?: number|null}} [raw.improvement]
 * @param {boolean} [raw.contractedDirectlyWithOwner]
 * @param {boolean} [raw.hasWrittenContractWithOwner]
 * @param {boolean} [raw.usesSubcontractors]
 * @param {boolean} [raw.claimantIsLandOwner]
 * @param {boolean} [raw.primeIsLandOwner]
 * @param {string}  [raw.asOf]  Defaults to today.
 * @param {number}  [raw.dueSoonWithinDays=14]
 * @param {boolean} [raw.includeElectionDays=false]
 * @param {boolean} [raw.observeSundayShift=true]
 * @param {string[]} [raw.additionalClosureDates]
 * @param {string}  [raw.preliminaryNoticeServedOn]
 * @param {string}  [raw.noticeOfIntentServedOn]
 * @param {string}  [raw.lienClaimFiledOn]
 * @param {string}  [raw.lienClaimCopyServedOn]
 * @param {string}  [raw.foreclosureActionFiledOn]
 */
export function computeDeadlines(raw) {
  const input = normalizeInput(raw);
  const notice = analyzeNotice(input);
  const { deadlines, warnings } = computeDeadlineSet(input, notice);

  const sorted = [...deadlines].sort((a, b) => {
    const rank = STATUS_RANK[a.status] - STATUS_RANK[b.status];
    if (rank !== 0) return rank;
    if (a.dueDate && b.dueDate) return compareISO(a.dueDate, b.dueDate);
    return 0;
  });

  const actionable = sorted.filter(
    (deadline) =>
      deadline.dueDate &&
      [STATUS.UPCOMING, STATUS.DUE_SOON, STATUS.DUE_TODAY].includes(deadline.status)
  );

  return {
    jurisdiction: "WI",
    asOf: input.asOf,
    input,
    notice,
    deadlines: sorted,
    nextDeadline: actionable[0] ?? null,
    expired: sorted.filter((deadline) => deadline.status === STATUS.EXPIRED),
    missed: sorted.filter((deadline) => deadline.status === STATUS.MISSED),
    warnings,
    disclaimer: DISCLAIMER,
  };
}

export default computeDeadlines;
