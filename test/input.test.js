import test from "node:test";
import assert from "node:assert/strict";

import { computeDeadlines, normalizeInput, InputError } from "../src/index.js";

const base = {
  role: "subcontractor",
  firstFurnishing: "2026-03-02",
  lastFurnishing: "2026-06-30",
  improvement: { character: "residential", familyUnits: 1 },
};

test("a bad role is rejected by name", () => {
  assert.throws(() => computeDeadlines({ ...base, role: "architect" }), InputError);
  assert.throws(
    () => computeDeadlines({ ...base, role: "architect" }),
    /role must be one of prime, subcontractor, supplier, laborer/
  );
});

test("missing or malformed dates are rejected", () => {
  assert.throws(() => computeDeadlines({ ...base, firstFurnishing: undefined }), /firstFurnishing must be a valid ISO date/);
  assert.throws(() => computeDeadlines({ ...base, lastFurnishing: "06/30/2026" }), /lastFurnishing must be a valid ISO date/);
  assert.throws(() => computeDeadlines({ ...base, asOf: "2026-02-30" }), /asOf must be a valid ISO date/);
});

test("a bad improvement character is rejected", () => {
  assert.throws(
    () => computeDeadlines({ ...base, improvement: { character: "industrial" } }),
    /improvement.character must be one of/
  );
});

test("a bad family unit count is rejected", () => {
  assert.throws(() => computeDeadlines({ ...base, improvement: { character: "residential", familyUnits: -1 } }), /non-negative integer/);
  assert.throws(() => computeDeadlines({ ...base, improvement: { character: "residential", familyUnits: 2.5 } }), /non-negative integer/);
});

test("a bad dueSoonWithinDays is rejected", () => {
  assert.throws(() => computeDeadlines({ ...base, dueSoonWithinDays: -5 }), /non-negative integer/);
  assert.throws(() => computeDeadlines({ ...base, dueSoonWithinDays: "14" }), /non-negative integer/);
});

test("non-object input is rejected", () => {
  assert.throws(() => computeDeadlines(null), /expects an input object/);
  assert.throws(() => computeDeadlines("2026-03-02"), /expects an input object/);
});

test("empty strings for optional event dates are treated as absent", () => {
  const input = normalizeInput({ ...base, lienClaimFiledOn: "", noticeOfIntentServedOn: null });
  assert.equal(input.lienClaimFiledOn, null);
  assert.equal(input.noticeOfIntentServedOn, null);
});

test("booleans default to false rather than undefined", () => {
  const input = normalizeInput(base);
  assert.equal(input.claimantIsLandOwner, false);
  assert.equal(input.primeIsLandOwner, false);
  assert.equal(input.hasWrittenContractWithOwner, false);
});

test("role prime implies a direct contract and subcontractors unless stated otherwise", () => {
  const prime = normalizeInput({ ...base, role: "prime" });
  assert.equal(prime.contractedDirectlyWithOwner, true);
  assert.equal(prime.usesSubcontractors, true);

  const soloPrime = normalizeInput({ ...base, role: "prime", usesSubcontractors: false });
  assert.equal(soloPrime.usesSubcontractors, false);

  const sub = normalizeInput(base);
  assert.equal(sub.contractedDirectlyWithOwner, false);
});

test("asOf defaults to today", () => {
  const input = normalizeInput(base);
  assert.match(input.asOf, /^\d{4}-\d{2}-\d{2}$/);
});

test("additionalClosureDates are validated", () => {
  assert.throws(
    () => computeDeadlines({ ...base, additionalClosureDates: ["not-a-date"] }),
    /additionalClosureDates\[\] must be a valid ISO date/
  );
});

test("the normalized input is echoed back on the result", () => {
  const result = computeDeadlines({ ...base, asOf: "2026-07-01" });
  assert.equal(result.input.role, "subcontractor");
  assert.equal(result.asOf, "2026-07-01");
  assert.equal(result.jurisdiction, "WI");
});
