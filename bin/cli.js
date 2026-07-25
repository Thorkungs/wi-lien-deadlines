#!/usr/bin/env node
/**
 * wi-lien — command line front end for wi-lien-deadlines.
 *
 *   wi-lien --role subcontractor --first 2026-03-02 --last 2026-06-30 --units 1
 *   wi-lien --role prime --first 2026-01-12 --last 2026-03-31 --written --json
 */

import { computeDeadlines, InputError, STATUS, DISCLAIMER, ROLES } from "../src/index.js";

const USAGE = `
wi-lien — Wisconsin construction lien deadlines (Wis. Stat. ch. 779)

Usage
  wi-lien --role <role> --first <date> --last <date> [options]

Required
  --role <role>            ${ROLES.join(" | ")}
  --first <YYYY-MM-DD>     first labor, services, or materials furnished
  --last  <YYYY-MM-DD>     last labor, services, or materials furnished

Project
  --character <c>          residential | nonresidential | mixed  (default residential)
  --units <n>              family living units provided or added
  --written                there is a written contract with the owner
  --no-subs                the prime contractor uses no subcontractors or suppliers
  --claimant-owns-land     the claimant is also an owner of the land
  --prime-owns-land        the prime contractor is also an owner of the land
  --direct                 the claimant contracted directly with the owner

Already done (optional, enables compliance checking)
  --notice-served <date>       preliminary notice served
  --intent-served <date>       notice of intent to file served
  --filed <date>               lien claim filed with the clerk of circuit court
  --copy-served <date>         copy of the filed claim served on the owner
  --action-filed <date>        foreclosure summons and complaint filed

Output and behavior
  --as-of <date>           evaluate status against this date (default today)
  --due-soon <n>           days that count as "due soon" (default 14)
  --closed <date,date>     extra court closure dates
  --election-days          treat election days as court closures
  --json                   emit JSON instead of a table
  --no-color               disable ANSI color
  -h, --help               this message

Not legal advice. Verify every date against the statute.
`.trim();

/* ---- argument parsing ------------------------------------------------- */

const FLAGS = new Set([
  "written",
  "no-subs",
  "claimant-owns-land",
  "prime-owns-land",
  "direct",
  "election-days",
  "json",
  "no-color",
  "help",
  "h",
]);

function parseArgs(argv) {
  const parsed = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith("-")) {
      throw new InputError(`Unexpected argument ${JSON.stringify(token)}. Run wi-lien --help.`);
    }
    const key = token.replace(/^--?/, "");
    if (FLAGS.has(key)) {
      parsed[key] = true;
      continue;
    }
    const value = argv[i + 1];
    if (value === undefined || value.startsWith("--")) {
      throw new InputError(`Option --${key} needs a value. Run wi-lien --help.`);
    }
    parsed[key] = value;
    i += 1;
  }
  return parsed;
}

function toInput(args) {
  if (!args.role) throw new InputError("--role is required. Run wi-lien --help.");
  if (!args.first) throw new InputError("--first is required. Run wi-lien --help.");
  if (!args.last) throw new InputError("--last is required. Run wi-lien --help.");

  const units = args.units === undefined ? null : Number.parseInt(args.units, 10);
  if (args.units !== undefined && Number.isNaN(units)) {
    throw new InputError(`--units must be a whole number; received ${JSON.stringify(args.units)}`);
  }

  const dueSoon = args["due-soon"] === undefined ? 14 : Number.parseInt(args["due-soon"], 10);
  if (Number.isNaN(dueSoon)) {
    throw new InputError(`--due-soon must be a whole number; received ${JSON.stringify(args["due-soon"])}`);
  }

  return {
    role: args.role,
    firstFurnishing: args.first,
    lastFurnishing: args.last,
    improvement: { character: args.character ?? "residential", familyUnits: units },
    hasWrittenContractWithOwner: args.written === true,
    usesSubcontractors: args["no-subs"] === true ? false : undefined,
    claimantIsLandOwner: args["claimant-owns-land"] === true,
    primeIsLandOwner: args["prime-owns-land"] === true,
    contractedDirectlyWithOwner: args.direct === true ? true : undefined,
    preliminaryNoticeServedOn: args["notice-served"],
    noticeOfIntentServedOn: args["intent-served"],
    lienClaimFiledOn: args.filed,
    lienClaimCopyServedOn: args["copy-served"],
    foreclosureActionFiledOn: args["action-filed"],
    asOf: args["as-of"],
    dueSoonWithinDays: dueSoon,
    includeElectionDays: args["election-days"] === true,
    additionalClosureDates: args.closed ? args.closed.split(",").map((date) => date.trim()) : [],
  };
}

/* ---- rendering --------------------------------------------------------- */

const useColor = () => !process.argv.includes("--no-color") && process.stdout.isTTY && !process.env.NO_COLOR;

const PAINT = {
  reset: "\u001b[0m",
  bold: "\u001b[1m",
  dim: "\u001b[2m",
  red: "\u001b[31m",
  green: "\u001b[32m",
  yellow: "\u001b[33m",
  blue: "\u001b[34m",
  gray: "\u001b[90m",
};

function paint(text, ...styles) {
  if (!useColor()) return text;
  return styles.map((style) => PAINT[style]).join("") + text + PAINT.reset;
}

const STATUS_DISPLAY = {
  [STATUS.MISSED]: { label: "MISSED", styles: ["red", "bold"] },
  [STATUS.EXPIRED]: { label: "EXPIRED", styles: ["red", "bold"] },
  [STATUS.DUE_TODAY]: { label: "DUE TODAY", styles: ["red", "bold"] },
  [STATUS.DUE_SOON]: { label: "DUE SOON", styles: ["yellow", "bold"] },
  [STATUS.UPCOMING]: { label: "upcoming", styles: ["blue"] },
  [STATUS.SATISFIED]: { label: "done", styles: ["green"] },
  [STATUS.NOT_REQUIRED]: { label: "n/a", styles: ["gray"] },
  [STATUS.PENDING_EVENT]: { label: "pending", styles: ["gray"] },
  [STATUS.UNKNOWN]: { label: "unknown", styles: ["yellow"] },
};

function renderHuman(result) {
  const lines = [];
  const { input } = result;

  lines.push("");
  lines.push(paint("  Wisconsin construction lien deadlines", "bold"));
  lines.push(
    paint(
      `  ${input.role} · ${input.improvement.character}` +
        (input.improvement.familyUnits == null ? "" : ` · ${input.improvement.familyUnits} unit(s)`) +
        ` · first ${input.firstFurnishing} · last ${input.lastFurnishing}`,
      "gray"
    )
  );
  lines.push(paint(`  Evaluated as of ${result.asOf}`, "gray"));
  lines.push("");

  lines.push(`  ${paint("Preliminary notice:", "bold")} ${result.notice.explanation}`);
  lines.push("");

  const width = Math.max(...result.deadlines.map((deadline) => deadline.label.length));
  for (const deadline of result.deadlines) {
    const display = STATUS_DISPLAY[deadline.status];
    const date = deadline.dueDate ?? "—";
    const remaining =
      deadline.daysRemaining == null
        ? ""
        : deadline.daysRemaining >= 0
          ? ` (${deadline.daysRemaining}d)`
          : ` (${Math.abs(deadline.daysRemaining)}d ago)`;

    lines.push(
      `  ${paint(display.label.padEnd(10), ...display.styles)} ` +
        `${deadline.label.padEnd(width)}  ${paint(date, "bold")}${paint(remaining, "gray")}`
    );
    const basis = deadline.basis ? ` · ${deadline.basis.summary}` : "";
    lines.push(`  ${" ".repeat(10)} ${paint(deadline.statute.cite + basis, "gray")}`);
    if (deadline.adjustment) {
      lines.push(`  ${" ".repeat(10)} ${paint("↳ " + deadline.adjustment.reason, "gray")}`);
    }
    if (deadline.completedOn) {
      lines.push(`  ${" ".repeat(10)} ${paint("↳ recorded " + deadline.completedOn, "gray")}`);
    }
  }

  if (result.warnings.length > 0) {
    lines.push("");
    lines.push(paint("  Warnings", "yellow", "bold"));
    for (const warning of result.warnings) {
      lines.push(`  ${paint("!", "yellow")} ${warning.message}`);
    }
  }

  lines.push("");
  lines.push(paint(`  ${DISCLAIMER}`, "dim"));
  lines.push("");
  return lines.join("\n");
}

/* ---- entry point -------------------------------------------------------- */

function main() {
  let args;
  try {
    args = parseArgs(process.argv.slice(2));
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exit(2);
  }

  if (args.help || args.h || process.argv.length <= 2) {
    process.stdout.write(`${USAGE}\n`);
    process.exit(args.help || args.h ? 0 : 1);
  }

  let result;
  try {
    result = computeDeadlines(toInput(args));
  } catch (error) {
    if (error instanceof InputError) {
      process.stderr.write(`${paint("error:", "red", "bold")} ${error.message}\n`);
      process.exit(2);
    }
    throw error;
  }

  if (args.json) {
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  } else {
    process.stdout.write(`${renderHuman(result)}\n`);
  }

  // Exit 1 when something needs attention, so the CLI is usable in a check
  // script or a cron job.
  const needsAttention = result.deadlines.some((deadline) =>
    [STATUS.MISSED, STATUS.EXPIRED, STATUS.DUE_TODAY, STATUS.DUE_SOON].includes(deadline.status)
  );
  process.exit(needsAttention || result.warnings.length > 0 ? 1 : 0);
}

main();
