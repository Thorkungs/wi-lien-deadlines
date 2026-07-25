import test from "node:test";
import assert from "node:assert/strict";

import { analyzeNotice } from "../src/rules.js";
import { normalizeInput } from "../src/index.js";

/** Analyze one fact pattern, filling in the dates we do not care about here. */
function notice(overrides) {
  return analyzeNotice(
    normalizeInput({
      firstFurnishing: "2026-03-02",
      lastFurnishing: "2026-06-30",
      ...overrides,
    })
  );
}

function applied(result) {
  return result.exceptions.filter((exception) => exception.applies).map((exception) => exception.citation);
}

test("prime contractor on an owner-occupied single family home owes the 10-day notice", () => {
  const result = notice({
    role: "prime",
    improvement: { character: "residential", familyUnits: 1 },
    usesSubcontractors: true,
    hasWrittenContractWithOwner: false,
  });
  assert.equal(result.noticeRequired, true);
  assert.equal(result.requirement.citation, "779.02(2)(a)");
  assert.equal(result.requirement.days, 10);
  assert.equal(result.requirement.satisfiedByWrittenContract, false);
  assert.deepEqual(applied(result), []);
});

test("with a written contract the prime's notice belongs in the contract, not on a 10-day clock", () => {
  const result = notice({
    role: "prime",
    improvement: { character: "residential", familyUnits: 2 },
    usesSubcontractors: true,
    hasWrittenContractWithOwner: true,
  });
  assert.equal(result.noticeRequired, true);
  assert.equal(result.requirement.satisfiedByWrittenContract, true);
  assert.match(result.explanation, /must appear in that contract/);
});

test("s. 779.02(1)(c) — a nonresidential project needs no preliminary notice", () => {
  const result = notice({
    role: "prime",
    improvement: { character: "nonresidential" },
    usesSubcontractors: true,
  });
  assert.equal(result.noticeRequired, false);
  assert.ok(applied(result).includes("779.02(1)(c)"));
  assert.equal(result.requirement, null);
});

test("s. 779.02(1)(c) — a partly nonresidential project is also excepted", () => {
  const result = notice({
    role: "subcontractor",
    improvement: { character: "mixed", familyUnits: 3 },
  });
  assert.equal(result.noticeRequired, false);
  assert.ok(applied(result).includes("779.02(1)(c)"));
});

test("s. 779.02(1)(c) — more than 4 family living units is excepted, exactly 4 is not", () => {
  const five = notice({ role: "subcontractor", improvement: { character: "residential", familyUnits: 5 } });
  assert.equal(five.noticeRequired, false);
  assert.ok(applied(five).includes("779.02(1)(c)"));

  const four = notice({ role: "subcontractor", improvement: { character: "residential", familyUnits: 4 } });
  assert.equal(four.noticeRequired, true);
  assert.equal(four.requirement.citation, "779.02(2)(b)");
});

test("a residential project with an unknown unit count is reported as indeterminate", () => {
  const result = notice({ role: "subcontractor", improvement: { character: "residential" } });
  assert.equal(result.indeterminate, true);
  assert.match(result.explanation, /familyUnits/);
});

test("s. 779.02(1)(a) — an employed laborer owes no preliminary notice", () => {
  const result = notice({ role: "laborer", improvement: { character: "residential", familyUnits: 1 } });
  assert.equal(result.noticeRequired, false);
  assert.ok(applied(result).includes("779.02(1)(a)"));
});

test("s. 779.02(1)(d) — a prime contractor who owns the land owes no notice", () => {
  const result = notice({
    role: "prime",
    improvement: { character: "residential", familyUnits: 1 },
    usesSubcontractors: true,
    claimantIsLandOwner: true,
  });
  assert.equal(result.noticeRequired, false);
  assert.ok(applied(result).includes("779.02(1)(d)"));
});

test("s. 779.02(1)(b) — a prime with no subcontractors falls back to the direct-contract exception", () => {
  // s. 779.02(2)(a) reaches only a prime who has contracted or will contract
  // with subcontractors or suppliers, so a solo prime is not "subject to
  // sub. (2)(a)" and exception (b) is not defeated.
  const result = notice({
    role: "prime",
    improvement: { character: "residential", familyUnits: 1 },
    usesSubcontractors: false,
  });
  assert.equal(result.noticeRequired, false);
  assert.deepEqual(applied(result), ["779.02(1)(b)"]);
});

test("s. 779.02(1)(e) — a sub is excused when the prime owed no notice", () => {
  const result = notice({
    role: "subcontractor",
    improvement: { character: "residential", familyUnits: 2 },
    primeIsLandOwner: true,
  });
  assert.equal(result.noticeRequired, false);
  assert.ok(applied(result).includes("779.02(1)(e)"));
  assert.equal(result.primeNoticeRequired, false);
});

test("a subcontractor on a small residential job owes the 60-day notice", () => {
  const result = notice({
    role: "subcontractor",
    improvement: { character: "residential", familyUnits: 1 },
  });
  assert.equal(result.noticeRequired, true);
  assert.equal(result.requirement.citation, "779.02(2)(b)");
  assert.equal(result.requirement.days, 60);
  assert.match(result.explanation, /2 signed copies/);
});

test("a supplier is treated the same as a subcontractor", () => {
  const result = notice({
    role: "supplier",
    improvement: { character: "residential", familyUnits: 3 },
  });
  assert.equal(result.noticeRequired, true);
  assert.equal(result.requirement.days, 60);
});

test("more than one exception can apply and all are reported", () => {
  const result = notice({
    role: "laborer",
    improvement: { character: "nonresidential" },
  });
  const list = applied(result);
  assert.ok(list.includes("779.02(1)(a)"));
  assert.ok(list.includes("779.02(1)(c)"));
  assert.ok(list.includes("779.02(1)(e)"));
  assert.match(result.explanation, /Exceptions/);
});

test("every exception carries a reason and a citation, whether or not it applies", () => {
  const result = notice({
    role: "subcontractor",
    improvement: { character: "residential", familyUnits: 1 },
  });
  assert.equal(result.exceptions.length, 5);
  for (const exception of result.exceptions) {
    assert.match(exception.cite, /^Wis\. Stat\. s\. 779\.02\(1\)\([a-e]\)$/);
    assert.equal(typeof exception.reason, "string");
    assert.ok(exception.reason.length > 0, `${exception.citation} needs a reason`);
  }
});
