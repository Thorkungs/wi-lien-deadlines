/**
 * The deadline set for a Wisconsin construction lien claimant.
 *
 * Five dates decide whether a lien survives:
 *
 *   1. Preliminary notice          s. 779.02(2)(a) or (2)(b)   10 or 60 days
 *   2. Notice of intent to file    s. 779.06(2)                >= 30 days before filing
 *   3. Lien claim filed            s. 779.06(1)                6 months from last furnishing
 *   4. Copy of claim served        s. 779.06(1)                30 days after filing
 *   5. Foreclosure action started  s. 779.06(1)                2 years from filing
 *
 * Numbers 1 and 2 are the ones people miss. Number 2 catches even claimants who
 * were excused from number 1 — s. 779.06(2) says the notice of intent "is
 * required to be given whether or not the claimant has been required to and has
 * given a previous notice pursuant to s. 779.02."
 */

import { addDays, addMonths, addYears, compareISO, diffDays } from "./dates.js";
import { adjustForClosures } from "./adjust.js";
import { cite } from "./statutes.js";

/** Statuses a deadline can carry, in rough order of urgency. */
export const STATUS = /** @type {const} */ ({
  SATISFIED: "satisfied",
  MISSED: "missed",
  EXPIRED: "expired",
  DUE_TODAY: "due-today",
  DUE_SOON: "due-soon",
  UPCOMING: "upcoming",
  NOT_REQUIRED: "not-required",
  PENDING_EVENT: "pending-event",
  UNKNOWN: "unknown",
});

/**
 * Build one deadline record, applying the closure adjustment and working out
 * where it stands relative to `asOf`.
 */
function buildDeadline({
  id,
  label,
  description,
  citation,
  rawDate,
  target,
  direction = "forward",
  critical = true,
  holidayOptions,
  asOf,
  dueSoonWithinDays,
  completedOn = null,
  basis,
  notes = [],
}) {
  const adjustment = adjustForClosures(rawDate, { target, direction, holidayOptions });
  const dueDate = adjustment.date;
  const citation_ = cite(citation);

  let status;
  let satisfied = null;
  if (completedOn) {
    satisfied = compareISO(completedOn, dueDate) <= 0;
    status = satisfied ? STATUS.SATISFIED : STATUS.MISSED;
  } else {
    const remaining = diffDays(asOf, dueDate);
    status =
      remaining < 0
        ? STATUS.EXPIRED
        : remaining === 0
          ? STATUS.DUE_TODAY
          : remaining <= dueSoonWithinDays
            ? STATUS.DUE_SOON
            : STATUS.UPCOMING;
  }

  return {
    id,
    label,
    description,
    statute: { citation, cite: citation_.cite, url: citation_.url },
    // `summary` is the one-line human phrasing; the structured fields beside it
    // are what a caller should compute against.
    basis: { ...basis, summary: `${basis.period} ${basis.relation ?? "from"} ${basis.fromLabel} (${basis.from})` },
    rawDate,
    dueDate,
    adjustment: adjustment.adjusted
      ? {
          from: adjustment.from,
          to: adjustment.date,
          reason: adjustment.reason,
          // A caller-supplied closure has no statutory basis, so it reports null.
          statute: adjustment.citation ? cite(adjustment.citation).cite : null,
        }
      : null,
    target,
    critical,
    completedOn,
    satisfied,
    status,
    daysRemaining: completedOn ? null : diffDays(asOf, dueDate),
    notes,
  };
}

/** A deadline that exists but cannot be dated yet, or does not apply. */
function placeholderDeadline({ id, label, description, citation, status, notes, basis = null, critical = true }) {
  const citation_ = cite(citation);
  return {
    id,
    label,
    description,
    statute: { citation, cite: citation_.cite, url: citation_.url },
    basis,
    rawDate: null,
    dueDate: null,
    adjustment: null,
    target: null,
    critical,
    completedOn: null,
    satisfied: null,
    status,
    daysRemaining: null,
    notes,
  };
}

/**
 * Compute every deadline for one claimant.
 *
 * @param {object} input  Normalized input (see `normalizeInput` in index.js).
 * @param {object} notice Result of `analyzeNotice`.
 * @returns {{deadlines: Array<object>, warnings: Array<{code: string, message: string}>}}
 */
export function computeDeadlineSet(input, notice) {
  const {
    firstFurnishing,
    lastFurnishing,
    asOf,
    dueSoonWithinDays,
    holidayOptions,
    preliminaryNoticeServedOn,
    noticeOfIntentServedOn,
    lienClaimFiledOn,
    lienClaimCopyServedOn,
    foreclosureActionFiledOn,
  } = input;

  const deadlines = [];
  const warnings = [];

  /* ---- 1. Preliminary notice — s. 779.02(2) ---------------------------- */

  if (!notice.noticeRequired) {
    deadlines.push(
      placeholderDeadline({
        id: "preliminary-notice",
        label: "Preliminary notice to owner",
        description: notice.explanation,
        citation: "779.02(1)(c)",
        status: STATUS.NOT_REQUIRED,
        critical: false,
        notes: [
          "Being excused from the preliminary notice does NOT excuse the notice of intent under " +
            "s. 779.06(2). That one is required either way.",
        ],
      })
    );
  } else if (notice.indeterminate) {
    deadlines.push(
      placeholderDeadline({
        id: "preliminary-notice",
        label: "Preliminary notice to owner",
        description: notice.explanation,
        citation: notice.requirement.citation,
        status: STATUS.UNKNOWN,
        notes: ["Supply improvement.familyUnits to resolve this."],
      })
    );
  } else if (notice.requirement.satisfiedByWrittenContract) {
    deadlines.push(
      placeholderDeadline({
        id: "preliminary-notice",
        label: "Preliminary notice in the written contract",
        description: notice.explanation,
        citation: "779.02(2)(a)",
        status: STATUS.PENDING_EVENT,
        notes: [
          "There is no date to calculate: the notice must be set out in the written contract " +
            "itself, in at least 8-point bold type if printed or in capital letters if typewritten.",
          "The 10-day service window applies only where there is no written contract with the owner.",
        ],
      })
    );
  } else {
    const days = notice.requirement.days;
    deadlines.push(
      buildDeadline({
        id: "preliminary-notice",
        label: `Preliminary notice to owner (${days} days)`,
        description: notice.explanation,
        citation: notice.requirement.citation,
        rawDate: addDays(firstFurnishing, days),
        target: "owner",
        holidayOptions,
        asOf,
        dueSoonWithinDays,
        completedOn: preliminaryNoticeServedOn,
        basis: {
          from: firstFurnishing,
          fromLabel: "the first labor, services, materials, plans, or specifications",
          period: `${days} days`,
          rule: "Wis. Stat. s. 990.001(4)(a) and (4)(d) — exclude the day of first furnishing, include the last day.",
        },
        notes:
          days === 60
            ? ["Serve on the owner or authorized agent, in 2 signed copies, at the last-known post-office address."]
            : [],
      })
    );
  }

  /* ---- 2 & 3. Lien claim filing and the notice of intent --------------- */

  // The 6-month filing deadline anchors both. Compute the raw date first,
  // because the notice-of-intent window is measured back from the LAST DAY on
  // which a timely filing is possible, and using the unextended date keeps that
  // backstop conservative.
  const rawFilingDeadline = addMonths(lastFurnishing, 6);

  const noticeOfIntentRaw = addDays(rawFilingDeadline, -30);
  deadlines.push(
    buildDeadline({
      id: "notice-of-intent",
      label: "Notice of intent to file lien claim (30 days before filing)",
      description:
        "Serve the owner a written notice of intent at least 30 days before the lien claim is " +
        "filed. Required of every claimant, including those excused from the preliminary notice.",
      citation: "779.06(2)",
      rawDate: noticeOfIntentRaw,
      target: "owner",
      // Serving later would shorten the statutory 30-day gap, so this one moves
      // backward off a closed day rather than forward.
      direction: "backward",
      holidayOptions,
      asOf,
      dueSoonWithinDays,
      completedOn: noticeOfIntentServedOn,
      basis: {
        from: rawFilingDeadline,
        fromLabel: "the last day to file the lien claim",
        period: "30 days",
        relation: "before",
        rule:
          "Measured back from the last day a timely filing is possible. If you intend to file " +
          "earlier than that, the notice of intent is due 30 days before your actual filing date.",
      },
      notes: [
        "The notice must briefly describe the nature of the claim, its amount, and the land and improvement it relates to.",
        "This date is the last possible day. Serving the notice of intent as soon as the claim is known is the safer practice.",
      ],
    })
  );

  deadlines.push(
    buildDeadline({
      id: "lien-claim-filing",
      label: "File lien claim with clerk of circuit court (6 months)",
      description:
        "File the claim for lien in the office of the clerk of circuit court for the county where the land lies.",
      citation: "779.06(1)",
      rawDate: rawFilingDeadline,
      target: "court",
      holidayOptions,
      asOf,
      dueSoonWithinDays,
      completedOn: lienClaimFiledOn,
      basis: {
        from: lastFurnishing,
        fromLabel: "the last labor, services, materials, plans, or specifications",
        period: "6 months",
        rule:
          "Anniversary-date computation with end-of-month clamping. Wis. Stat. s. 990.001(4) does " +
          "not specify how periods expressed in months behave, so this library clamps — see the README.",
      },
      notes: [
        "Punch list or warranty work generally does not restart this clock. Confirm what the last " +
          "furnishing actually was before relying on the date.",
      ],
    })
  );

  /* ---- 4 & 5. Post-filing deadlines ------------------------------------ */

  if (lienClaimFiledOn) {
    deadlines.push(
      buildDeadline({
        id: "serve-claim-copy",
        label: "Serve copy of filed lien claim on owner (30 days)",
        description: "Serve a copy of the claim for lien on the owner of the property.",
        citation: "779.06(1)",
        rawDate: addDays(lienClaimFiledOn, 30),
        target: "owner",
        holidayOptions,
        asOf,
        dueSoonWithinDays,
        completedOn: lienClaimCopyServedOn,
        basis: {
          from: lienClaimFiledOn,
          fromLabel: "the date the claim for lien was filed",
          period: "30 days",
          rule: "Wis. Stat. s. 990.001(4)(a) and (4)(d).",
        },
        notes: [],
      })
    );

    deadlines.push(
      buildDeadline({
        id: "foreclosure-action",
        label: "Commence foreclosure action (2 years)",
        description:
          "Bring the action and file the summons and complaint within 2 years of filing the claim for lien.",
        citation: "779.06(1)",
        rawDate: addYears(lienClaimFiledOn, 2),
        target: "court",
        holidayOptions,
        asOf,
        dueSoonWithinDays,
        completedOn: foreclosureActionFiledOn,
        basis: {
          from: lienClaimFiledOn,
          fromLabel: "the date the claim for lien was filed",
          period: "2 years",
          rule: "Runs from the filing date, not from the last day of work.",
        },
        notes: [],
      })
    );
  } else {
    for (const pending of [
      {
        id: "serve-claim-copy",
        label: "Serve copy of filed lien claim on owner (30 days)",
        description: "Runs from the date the claim for lien is filed.",
      },
      {
        id: "foreclosure-action",
        label: "Commence foreclosure action (2 years)",
        description: "Runs from the date the claim for lien is filed.",
      },
    ]) {
      deadlines.push(
        placeholderDeadline({
          ...pending,
          citation: "779.06(1)",
          status: STATUS.PENDING_EVENT,
          notes: ["Supply lienClaimFiledOn to compute this date."],
        })
      );
    }
  }

  /* ---- Cross-checks ---------------------------------------------------- */

  if (compareISO(firstFurnishing, lastFurnishing) > 0) {
    warnings.push({
      code: "furnishing-order",
      message: `firstFurnishing (${firstFurnishing}) is after lastFurnishing (${lastFurnishing}).`,
    });
  }

  if (lienClaimFiledOn && noticeOfIntentServedOn) {
    const gap = diffDays(noticeOfIntentServedOn, lienClaimFiledOn);
    if (gap < 30) {
      warnings.push({
        code: "notice-of-intent-gap",
        message:
          `The notice of intent was served ${gap} day${gap === 1 ? "" : "s"} before the lien claim was filed. ` +
          "Wis. Stat. s. 779.06(2) requires at least 30 days.",
      });
    }
  }

  if (lienClaimFiledOn && !noticeOfIntentServedOn) {
    warnings.push({
      code: "notice-of-intent-unrecorded",
      message:
        "A lien claim filing date was supplied but no notice of intent date. Section 779.06(2) " +
        "bars the claim unless the notice was served at least 30 days before filing.",
    });
  }

  if (input.role !== "prime" && input.contractedDirectlyWithOwner === true) {
    warnings.push({
      code: "role-classification",
      message:
        `Role is "${input.role}" but the claimant contracted directly with the owner. Under ` +
        "Wis. Stat. s. 779.01(2)(d) a person contracting directly with an owner is generally a " +
        "prime contractor. Confirm the classification — it changes which notice applies.",
    });
  }

  return { deadlines, warnings };
}
