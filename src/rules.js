/**
 * Who has to give a preliminary notice, and which one.
 *
 * Wis. Stat. s. 779.02 is written as a rule with five exceptions rather than as
 * a list of who must give notice, so this module evaluates all five exceptions
 * in s. 779.02(1) and reports every one that applies — not just the first
 * match. Two exceptions can be true at once, and knowing which is which matters
 * when someone later challenges the lien.
 *
 * Nothing here decides the s. 779.06 deadlines; those attach to every claimant
 * regardless of the notice analysis. See `deadlines.js`.
 */

import { cite } from "./statutes.js";

export const ROLES = /** @type {const} */ ([
  "prime",
  "subcontractor",
  "supplier",
  "laborer",
]);

export const IMPROVEMENT_CHARACTERS = /** @type {const} */ ([
  "residential",
  "nonresidential",
  "mixed",
]);

/**
 * Does the s. 779.02(1)(c) exception apply — more than 4 family living units on
 * a wholly residential project, or any project that is partly or wholly
 * nonresidential?
 */
function evaluateUnitCountException(improvement) {
  const { character, familyUnits } = improvement;

  if (character === "nonresidential") {
    return {
      applies: true,
      reason: "The improvement is wholly nonresidential in character.",
    };
  }
  if (character === "mixed") {
    return {
      applies: true,
      reason: "The improvement is partly nonresidential in character.",
    };
  }
  if (familyUnits == null) {
    return {
      applies: false,
      indeterminate: true,
      reason:
        "The improvement is wholly residential but the number of family living units was not " +
        "supplied. If the work provides or adds more than 4 units, this exception applies and " +
        "no preliminary notice is required.",
    };
  }
  if (familyUnits > 4) {
    return {
      applies: true,
      reason: `The wholly residential improvement provides or adds ${familyUnits} family living units, which is more than 4.`,
    };
  }
  return {
    applies: false,
    reason: `The improvement is wholly residential and provides or adds ${familyUnits} family living unit${familyUnits === 1 ? "" : "s"}, which is not more than 4.`,
  };
}

/**
 * Analyze the preliminary-notice requirement for one claimant.
 *
 * @param {object} input Normalized input (see `normalizeInput` in index.js).
 * @returns {{
 *   noticeRequired: boolean,
 *   indeterminate: boolean,
 *   requirement: null | {citation: string, cite: string, url: string, days: number, satisfiedByWrittenContract: boolean},
 *   exceptions: Array<{citation: string, cite: string, applies: boolean, reason: string, indeterminate?: boolean}>,
 *   primeNoticeRequired: boolean,
 *   explanation: string
 * }}
 */
export function analyzeNotice(input) {
  const {
    role,
    improvement,
    contractedDirectlyWithOwner,
    hasWrittenContractWithOwner,
    usesSubcontractors,
    claimantIsLandOwner,
    primeIsLandOwner,
  } = input;

  const unitCount = evaluateUnitCountException(improvement);

  // (d) — a prime contractor who is also an owner of the land.
  const ownerPrime = {
    applies: role === "prime" && claimantIsLandOwner === true,
    reason:
      role === "prime" && claimantIsLandOwner
        ? "The prime contractor is personally an owner of the land, or is tied to a corporate owner as described in the statute."
        : "The claimant is not a prime contractor who also owns the land.",
  };

  // (a) — laborers and mechanics employed by a prime contractor or subcontractor.
  const laborer = {
    applies: role === "laborer",
    reason:
      role === "laborer"
        ? "The claimant is a laborer or mechanic employed by a prime contractor or subcontractor."
        : "The claimant is not an employed laborer or mechanic.",
  };

  // Is this claimant a prime contractor who is subject to the s. 779.02(2)(a)
  // notice? That question feeds exception (b), which is defeated for such a
  // contractor.
  const primeSubjectTo2a =
    role === "prime" &&
    contractedDirectlyWithOwner === true &&
    usesSubcontractors === true &&
    !unitCount.applies &&
    !ownerPrime.applies;

  // (b) — contracted directly with the owner.
  const directContract = {
    applies: contractedDirectlyWithOwner === true && !primeSubjectTo2a,
    reason:
      contractedDirectlyWithOwner !== true
        ? "The claimant did not contract directly with the owner."
        : primeSubjectTo2a
          ? "The claimant contracted directly with the owner but is a prime contractor subject to the s. 779.02(2)(a) notice, so this exception does not apply."
          : "The claimant contracted directly with the owner and is not a prime contractor subject to the s. 779.02(2)(a) notice.",
  };

  // Whether the project's prime contractor owes a notice at all, which is what
  // exception (e) turns on. A non-prime claimant necessarily means the prime
  // contracted with someone, so the "will contract with subcontractors" element
  // of s. 779.02(2)(a) is satisfied on the facts.
  const primeNoticeRequired =
    role === "prime" ? primeSubjectTo2a : !unitCount.applies && primeIsLandOwner !== true;

  // (e) — non-prime claimant on a project where the prime owes no notice.
  const derivative = {
    applies: role !== "prime" && !primeNoticeRequired && !unitCount.indeterminate,
    reason:
      role === "prime"
        ? "This exception applies only to claimants other than the prime contractor."
        : primeNoticeRequired
          ? "The prime contractor on this project is required to give notice, so this exception does not apply."
          : "The prime contractor on this project is not required to give notice, so no other claimant is either.",
  };

  const exceptions = [
    { citation: "779.02(1)(a)", ...laborer },
    { citation: "779.02(1)(b)", ...directContract },
    { citation: "779.02(1)(c)", ...unitCount },
    { citation: "779.02(1)(d)", ...ownerPrime },
    { citation: "779.02(1)(e)", ...derivative },
  ].map((exception) => ({ ...exception, cite: cite(exception.citation).cite }));

  const applicable = exceptions.filter((exception) => exception.applies);
  const noticeRequired = applicable.length === 0;

  // The only genuinely unknowable case: a wholly residential project whose unit
  // count was not supplied. Everything else resolves from the inputs.
  const indeterminate = noticeRequired && unitCount.indeterminate === true;

  let requirement = null;
  if (noticeRequired) {
    requirement =
      role === "prime"
        ? {
            citation: "779.02(2)(a)",
            ...pick(cite("779.02(2)(a)"), ["cite", "url"]),
            days: 10,
            // The prime's notice belongs in the written contract. The 10-day
            // clock only exists when there is no written contract.
            satisfiedByWrittenContract: hasWrittenContractWithOwner === true,
          }
        : {
            citation: "779.02(2)(b)",
            ...pick(cite("779.02(2)(b)"), ["cite", "url"]),
            days: 60,
            satisfiedByWrittenContract: false,
          };
  }

  return {
    noticeRequired,
    indeterminate,
    requirement,
    exceptions,
    primeNoticeRequired,
    explanation: buildExplanation({ role, noticeRequired, indeterminate, applicable, requirement }),
  };
}

function buildExplanation({ role, noticeRequired, indeterminate, applicable, requirement }) {
  if (indeterminate) {
    return (
      "Cannot determine whether a preliminary notice is required: the project is wholly " +
      "residential but the number of family living units is unknown. Supply " +
      "improvement.familyUnits."
    );
  }
  if (!noticeRequired) {
    const list = applicable.map((exception) => exception.cite).join(" and ");
    return `No preliminary notice is required. Exception${applicable.length > 1 ? "s" : ""} ${list} appl${applicable.length > 1 ? "y" : "ies"}.`;
  }
  if (role === "prime" && requirement.satisfiedByWrittenContract) {
    return (
      "A preliminary notice is required under Wis. Stat. s. 779.02(2)(a). Because there is a " +
      "written contract with the owner, the notice must appear in that contract in the form the " +
      "statute prescribes — the 10-day service window applies only when there is no written contract."
    );
  }
  if (role === "prime") {
    return (
      "A preliminary notice is required under Wis. Stat. s. 779.02(2)(a). There is no written " +
      "contract with the owner, so it must be served within 10 days after first furnishing."
    );
  }
  return (
    "A preliminary notice is required under Wis. Stat. s. 779.02(2)(b): serve the owner or " +
    "authorized agent, in 2 signed copies, within 60 days after first furnishing."
  );
}

function pick(object, keys) {
  return Object.fromEntries(keys.map((key) => [key, object[key]]));
}
