import test from "node:test";
import assert from "node:assert/strict";

import { adjustForClosures } from "../src/adjust.js";

test("an ordinary weekday is left alone", () => {
  const result = adjustForClosures("2026-05-01", { target: "court" });
  assert.equal(result.date, "2026-05-01");
  assert.equal(result.adjusted, false);
});

test("Saturday is a secular day for service on a private owner", () => {
  // s. 990.001(4)(b) extends only a Sunday or legal holiday. Saturday is
  // neither, and the (4)(c) Saturday rule is limited to government offices.
  const result = adjustForClosures("2026-05-02", { target: "owner" });
  assert.equal(result.date, "2026-05-02");
  assert.equal(result.adjusted, false);
});

test("Saturday moves a court filing to Monday under s. 990.001(4)(c)", () => {
  const result = adjustForClosures("2026-05-02", { target: "court" });
  assert.equal(result.date, "2026-05-04");
  assert.equal(result.adjusted, true);
  assert.equal(result.citation, "990.001(4)(c)");
  assert.match(result.reason, /Saturday/);
});

test("Sunday moves to Monday for both targets", () => {
  assert.equal(adjustForClosures("2026-05-03", { target: "owner" }).date, "2026-05-04");
  assert.equal(adjustForClosures("2026-05-03", { target: "court" }).date, "2026-05-04");
});

test("a legal holiday on a Friday sends a court filing past the weekend but not owner service", () => {
  // Juneteenth 2026 falls on Friday, June 19.
  const owner = adjustForClosures("2026-06-19", { target: "owner" });
  assert.equal(owner.date, "2026-06-20", "Saturday is the next secular day");
  assert.equal(owner.adjusted, true);
  assert.match(owner.reason, /Juneteenth/);

  const court = adjustForClosures("2026-06-19", { target: "court" });
  assert.equal(court.date, "2026-06-22", "the clerk's office is not open Saturday");
});

test("a run of consecutive closed days is skipped in one step", () => {
  // July 4, 2026 is a Saturday; July 3 is not a Wisconsin legal holiday, so a
  // court filing due July 4 rolls to Monday July 6.
  assert.equal(adjustForClosures("2026-07-04", { target: "court" }).date, "2026-07-06");
  // Christmas Day 2026 is a Friday.
  assert.equal(adjustForClosures("2026-12-25", { target: "court" }).date, "2026-12-28");
});

test("a backward-running deadline moves earlier, never later", () => {
  // A deadline expressed as "at least 30 days before X" cannot be satisfied by
  // acting later, so a closed day sends it back rather than forward.
  const sunday = adjustForClosures("2026-05-03", { target: "owner", direction: "backward" });
  assert.equal(sunday.date, "2026-05-02");
  assert.match(sunday.reason, /moved back/);

  const holiday = adjustForClosures("2026-06-19", { target: "owner", direction: "backward" });
  assert.equal(holiday.date, "2026-06-18");

  const courtBackward = adjustForClosures("2026-05-03", { target: "court", direction: "backward" });
  assert.equal(courtBackward.date, "2026-05-01", "Saturday is closed for the court target");
});

test("the citation follows the reason for the closure, not the target", () => {
  // Only the Saturday-office-hours case is (4)(c). A Sunday or holiday is
  // (4)(b) even when the act is a court filing.
  assert.equal(adjustForClosures("2026-05-02", { target: "court" }).citation, "990.001(4)(c)");
  assert.equal(adjustForClosures("2026-05-03", { target: "court" }).citation, "990.001(4)(b)");
  assert.equal(adjustForClosures("2026-06-19", { target: "court" }).citation, "990.001(4)(b)");
  assert.equal(adjustForClosures("2026-05-03", { target: "owner" }).citation, "990.001(4)(b)");
});

test("caller-supplied closure dates are honored and claim no statutory basis", () => {
  const result = adjustForClosures("2026-03-02", {
    target: "court",
    holidayOptions: { additionalClosureDates: ["2026-03-02", "2026-03-03"] },
  });
  assert.equal(result.date, "2026-03-04");
  assert.equal(result.adjusted, true);
  assert.equal(result.citation, null, "a local closure is not a s. 990.001(4) extension");
  assert.match(result.reason, /supplied as a closure date/);
});

test("election days do not move a deadline by default", () => {
  // 2026-11-03 is the general election, a s. 995.20 legal holiday, but the
  // clerk's office is open. Treating it as a closure would push the deadline
  // one day later than it actually is.
  assert.equal(adjustForClosures("2026-11-03", { target: "court" }).date, "2026-11-03");
  assert.equal(
    adjustForClosures("2026-11-03", {
      target: "court",
      holidayOptions: { includeElectionDays: true },
    }).date,
    "2026-11-04"
  );
});
