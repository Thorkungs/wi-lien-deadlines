import test from "node:test";
import assert from "node:assert/strict";

import { computeDeadlines, STATUS } from "../src/index.js";

/** A subcontractor on a single-family home, unless overridden. */
function run(overrides = {}) {
  return computeDeadlines({
    role: "subcontractor",
    firstFurnishing: "2026-03-02",
    lastFurnishing: "2026-06-30",
    improvement: { character: "residential", familyUnits: 1 },
    asOf: "2026-07-01",
    ...overrides,
  });
}

function byId(result, id) {
  const found = result.deadlines.find((deadline) => deadline.id === id);
  assert.ok(found, `expected a deadline with id ${id}`);
  return found;
}

test("the 60-day preliminary notice runs from first furnishing", () => {
  const notice = byId(run(), "preliminary-notice");
  assert.equal(notice.dueDate, "2026-05-01");
  assert.equal(notice.statute.citation, "779.02(2)(b)");
  assert.equal(notice.basis.from, "2026-03-02");
  assert.equal(notice.basis.period, "60 days");
});

test("the 10-day prime notice runs from first furnishing", () => {
  const notice = byId(
    run({ role: "prime", usesSubcontractors: true, hasWrittenContractWithOwner: false }),
    "preliminary-notice"
  );
  assert.equal(notice.dueDate, "2026-03-12");
  assert.equal(notice.statute.citation, "779.02(2)(a)");
});

test("the lien claim is due 6 months after last furnishing", () => {
  const filing = byId(run(), "lien-claim-filing");
  assert.equal(filing.rawDate, "2026-12-30");
  assert.equal(filing.dueDate, "2026-12-30");
  assert.equal(filing.target, "court");
  assert.equal(filing.statute.citation, "779.06(1)");
});

test("the 6-month period clamps at the end of the month and then rolls off a Sunday", () => {
  // Last furnishing August 31, 2026. Six months lands on February 28, 2027 —
  // a Sunday — so the filing moves to Monday, March 1.
  const filing = byId(run({ lastFurnishing: "2026-08-31" }), "lien-claim-filing");
  assert.equal(filing.rawDate, "2027-02-28");
  assert.equal(filing.dueDate, "2027-03-01");
  assert.equal(filing.adjustment.statute, "Wis. Stat. s. 990.001(4)(b)");
});

test("the notice of intent is due 30 days before the last day to file", () => {
  const intent = byId(run(), "notice-of-intent");
  assert.equal(intent.rawDate, "2026-11-30");
  assert.equal(intent.dueDate, "2026-11-30");
  assert.equal(intent.statute.citation, "779.06(2)");
});

test("the notice of intent moves EARLIER off a closed day, never later", () => {
  // Last furnishing 2026-07-05 puts the raw filing deadline at 2027-01-05 and
  // the notice of intent at 2026-12-06, a Sunday. Moving it forward would leave
  // fewer than 30 days before the filing, so it moves back to Saturday the 5th.
  const intent = byId(run({ lastFurnishing: "2026-07-05" }), "notice-of-intent");
  assert.equal(intent.rawDate, "2026-12-06");
  assert.equal(intent.dueDate, "2026-12-05");
  assert.ok(intent.dueDate < intent.rawDate, "backward adjustment");
});

test("a claimant excused from the preliminary notice still owes the notice of intent", () => {
  const result = run({ improvement: { character: "nonresidential" } });
  assert.equal(byId(result, "preliminary-notice").status, STATUS.NOT_REQUIRED);
  const intent = byId(result, "notice-of-intent");
  assert.equal(intent.dueDate, "2026-11-30");
  assert.notEqual(intent.status, STATUS.NOT_REQUIRED);
  assert.match(byId(result, "preliminary-notice").notes.join(" "), /does NOT excuse/);
});

test("post-filing deadlines are pending until a filing date is supplied", () => {
  const result = run();
  assert.equal(byId(result, "serve-claim-copy").status, STATUS.PENDING_EVENT);
  assert.equal(byId(result, "serve-claim-copy").dueDate, null);
  assert.equal(byId(result, "foreclosure-action").status, STATUS.PENDING_EVENT);
});

test("post-filing deadlines run from the filing date once it is known", () => {
  const result = run({ lienClaimFiledOn: "2026-09-01", noticeOfIntentServedOn: "2026-07-15" });
  assert.equal(byId(result, "serve-claim-copy").dueDate, "2026-10-01");
  assert.equal(byId(result, "foreclosure-action").dueDate, "2028-09-01");
  assert.equal(byId(result, "foreclosure-action").basis.period, "2 years");
});

test("a completed step is marked satisfied, a late one missed", () => {
  const onTime = byId(run({ preliminaryNoticeServedOn: "2026-04-15" }), "preliminary-notice");
  assert.equal(onTime.status, STATUS.SATISFIED);
  assert.equal(onTime.satisfied, true);

  const late = byId(run({ preliminaryNoticeServedOn: "2026-05-02" }), "preliminary-notice");
  assert.equal(late.status, STATUS.MISSED);
  assert.equal(late.satisfied, false);
});

test("status reflects the asOf date", () => {
  assert.equal(byId(run({ asOf: "2026-01-01" }), "preliminary-notice").status, STATUS.UPCOMING);
  assert.equal(byId(run({ asOf: "2026-04-25" }), "preliminary-notice").status, STATUS.DUE_SOON);
  assert.equal(byId(run({ asOf: "2026-05-01" }), "preliminary-notice").status, STATUS.DUE_TODAY);
  assert.equal(byId(run({ asOf: "2026-05-02" }), "preliminary-notice").status, STATUS.EXPIRED);
});

test("dueSoonWithinDays widens the warning window", () => {
  assert.equal(byId(run({ asOf: "2026-04-01" }), "preliminary-notice").status, STATUS.UPCOMING);
  assert.equal(
    byId(run({ asOf: "2026-04-01", dueSoonWithinDays: 45 }), "preliminary-notice").status,
    STATUS.DUE_SOON
  );
});

test("nextDeadline is the soonest actionable one", () => {
  const result = run({ asOf: "2026-04-01" });
  assert.equal(result.nextDeadline.id, "preliminary-notice");

  const afterNotice = run({ asOf: "2026-06-01" });
  assert.equal(afterNotice.nextDeadline.id, "notice-of-intent");
});

test("expired and missed deadlines are collected separately", () => {
  const result = run({ asOf: "2027-01-15", preliminaryNoticeServedOn: "2026-06-01" });
  assert.ok(result.missed.some((deadline) => deadline.id === "preliminary-notice"));
  assert.ok(result.expired.some((deadline) => deadline.id === "lien-claim-filing"));
});

test("a notice of intent served fewer than 30 days before filing is flagged", () => {
  const result = run({ noticeOfIntentServedOn: "2026-08-20", lienClaimFiledOn: "2026-09-01" });
  const warning = result.warnings.find((item) => item.code === "notice-of-intent-gap");
  assert.ok(warning, "expected a notice-of-intent-gap warning");
  assert.match(warning.message, /12 days/);
});

test("filing with no recorded notice of intent is flagged", () => {
  const result = run({ lienClaimFiledOn: "2026-09-01" });
  assert.ok(result.warnings.some((item) => item.code === "notice-of-intent-unrecorded"));
});

test("furnishing dates out of order are flagged", () => {
  const result = run({ firstFurnishing: "2026-07-01", lastFurnishing: "2026-03-01" });
  assert.ok(result.warnings.some((item) => item.code === "furnishing-order"));
});

test("a non-prime who contracted directly with the owner is flagged for reclassification", () => {
  const result = run({ role: "supplier", contractedDirectlyWithOwner: true });
  const warning = result.warnings.find((item) => item.code === "role-classification");
  assert.ok(warning);
  assert.match(warning.message, /779\.01\(2\)\(d\)/);
});

test("each dated deadline explains its own arithmetic in one line", () => {
  const result = run({ lienClaimFiledOn: "2026-09-01" });
  assert.equal(
    byId(result, "preliminary-notice").basis.summary,
    "60 days from the first labor, services, materials, plans, or specifications (2026-03-02)"
  );
  assert.equal(
    byId(result, "notice-of-intent").basis.summary,
    "30 days before the last day to file the lien claim (2026-12-30)"
  );
  assert.equal(
    byId(result, "lien-claim-filing").basis.summary,
    "6 months from the last labor, services, materials, plans, or specifications (2026-06-30)"
  );
  assert.equal(
    byId(result, "foreclosure-action").basis.summary,
    "2 years from the date the claim for lien was filed (2026-09-01)"
  );
});

test("undated placeholders carry no basis", () => {
  assert.equal(byId(run(), "foreclosure-action").basis, null);
});

test("every deadline carries a traceable citation", () => {
  for (const deadline of run({ lienClaimFiledOn: "2026-09-01" }).deadlines) {
    assert.ok(deadline.statute.cite.startsWith("Wis. Stat. s. "), deadline.id);
    assert.match(deadline.statute.url, /^https:\/\/docs\.legis\.wisconsin\.gov\//, deadline.id);
    assert.ok(deadline.label.length > 0, deadline.id);
  }
});

test("the result carries the disclaimer", () => {
  assert.match(run().disclaimer, /not legal advice/);
});
