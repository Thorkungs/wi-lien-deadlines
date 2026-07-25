/**
 * End-to-end fact patterns.
 *
 * These read like the situations that actually cross a title company's desk.
 * They are the tests to change first when a rule is wrong, because they encode
 * the outcome someone would be relying on.
 */

import test from "node:test";
import assert from "node:assert/strict";

import { computeDeadlines, STATUS } from "../src/index.js";

function dates(result) {
  return Object.fromEntries(result.deadlines.map((deadline) => [deadline.id, deadline.dueDate]));
}

test("drywall subcontractor on a spec house", () => {
  const result = computeDeadlines({
    role: "subcontractor",
    firstFurnishing: "2026-04-06",
    lastFurnishing: "2026-05-22",
    improvement: { character: "residential", familyUnits: 1 },
    asOf: "2026-05-25",
  });

  assert.equal(result.notice.noticeRequired, true);
  assert.deepEqual(dates(result), {
    "preliminary-notice": "2026-06-05",
    "notice-of-intent": "2026-10-23",
    "lien-claim-filing": "2026-11-23",
    "serve-claim-copy": null,
    "foreclosure-action": null,
  });
  assert.equal(result.nextDeadline.id, "preliminary-notice");
});

test("lumberyard supplying a 12-unit apartment building — no preliminary notice, but the notice of intent still applies", () => {
  const result = computeDeadlines({
    role: "supplier",
    firstFurnishing: "2026-02-02",
    lastFurnishing: "2026-09-30",
    improvement: { character: "residential", familyUnits: 12 },
    asOf: "2026-10-01",
  });

  assert.equal(result.notice.noticeRequired, false);
  const applied = result.notice.exceptions.filter((exception) => exception.applies).map((e) => e.citation);
  assert.ok(applied.includes("779.02(1)(c)"));

  const map = dates(result);
  assert.equal(map["preliminary-notice"], null);
  assert.equal(map["lien-claim-filing"], "2027-03-30");
  // 30 days before March 30 is February 28, a Sunday. A "at least 30 days
  // before" deadline moves back, not forward.
  assert.equal(map["notice-of-intent"], "2027-02-27");
  assert.equal(result.nextDeadline.id, "notice-of-intent");
});

test("general contractor with a written contract on an owner-occupied remodel", () => {
  const result = computeDeadlines({
    role: "prime",
    firstFurnishing: "2026-01-12",
    lastFurnishing: "2026-03-31",
    improvement: { character: "residential", familyUnits: 1 },
    hasWrittenContractWithOwner: true,
    usesSubcontractors: true,
    asOf: "2026-04-01",
  });

  const notice = result.deadlines.find((deadline) => deadline.id === "preliminary-notice");
  assert.equal(notice.status, STATUS.PENDING_EVENT);
  assert.equal(notice.dueDate, null, "there is no clock — the notice goes in the contract");
  assert.match(notice.notes.join(" "), /8-point bold type/);

  assert.equal(dates(result)["lien-claim-filing"], "2026-09-30");
});

test("electrician on a commercial strip mall — every notice exception that can apply, does", () => {
  const result = computeDeadlines({
    role: "subcontractor",
    firstFurnishing: "2026-03-16",
    lastFurnishing: "2026-08-14",
    improvement: { character: "nonresidential" },
    asOf: "2026-08-15",
  });

  assert.equal(result.notice.noticeRequired, false);
  const applied = result.notice.exceptions.filter((exception) => exception.applies).map((e) => e.citation);
  assert.deepEqual(applied.sort(), ["779.02(1)(c)", "779.02(1)(e)"]);
  assert.equal(dates(result)["lien-claim-filing"], "2027-02-16", "Feb 14, 2027 is a Sunday and the 15th is a legal holiday");
});

test("the trap — a sub who gave the 60-day notice and assumed that was the end of it", () => {
  const result = computeDeadlines({
    role: "subcontractor",
    firstFurnishing: "2026-01-05",
    lastFurnishing: "2026-04-30",
    improvement: { character: "residential", familyUnits: 2 },
    preliminaryNoticeServedOn: "2026-02-10",
    asOf: "2026-10-15",
  });

  const preliminary = result.deadlines.find((deadline) => deadline.id === "preliminary-notice");
  assert.equal(preliminary.status, STATUS.SATISFIED);

  // The notice of intent was due 2026-09-30 and nothing was served.
  const intent = result.deadlines.find((deadline) => deadline.id === "notice-of-intent");
  assert.equal(intent.dueDate, "2026-09-30");
  assert.equal(intent.status, STATUS.EXPIRED);

  // The 6-month filing window is still open and reads as merely "upcoming",
  // which is exactly what makes this dangerous: the calendar looks fine while
  // the lien is already unsalvageable.
  const filing = result.deadlines.find((deadline) => deadline.id === "lien-claim-filing");
  assert.equal(filing.status, STATUS.UPCOMING);
  assert.equal(filing.dueDate, "2026-10-30");
});

test("a clean lifecycle with every step recorded", () => {
  const result = computeDeadlines({
    role: "subcontractor",
    firstFurnishing: "2026-03-02",
    lastFurnishing: "2026-06-30",
    improvement: { character: "residential", familyUnits: 1 },
    preliminaryNoticeServedOn: "2026-03-10",
    noticeOfIntentServedOn: "2026-07-15",
    lienClaimFiledOn: "2026-08-20",
    lienClaimCopyServedOn: "2026-08-24",
    foreclosureActionFiledOn: "2027-02-01",
    asOf: "2027-03-01",
  });

  for (const deadline of result.deadlines) {
    assert.equal(deadline.status, STATUS.SATISFIED, `${deadline.id} should be satisfied`);
  }
  assert.deepEqual(result.warnings, []);
  assert.equal(result.nextDeadline, null);
});

test("last furnishing on a leap day", () => {
  const result = computeDeadlines({
    role: "subcontractor",
    firstFurnishing: "2028-01-03",
    lastFurnishing: "2028-02-29",
    improvement: { character: "residential", familyUnits: 1 },
    asOf: "2028-03-01",
  });
  assert.equal(dates(result)["lien-claim-filing"], "2028-08-29");
});

test("results serialize to JSON without loss", () => {
  const result = computeDeadlines({
    role: "prime",
    firstFurnishing: "2026-03-02",
    lastFurnishing: "2026-06-30",
    improvement: { character: "residential", familyUnits: 1 },
    asOf: "2026-07-01",
  });
  const round = JSON.parse(JSON.stringify(result));
  assert.deepEqual(round.deadlines.map((d) => d.id), result.deadlines.map((d) => d.id));
  assert.equal(round.disclaimer, result.disclaimer);
});
