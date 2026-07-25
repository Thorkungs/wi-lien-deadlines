# wi-lien-deadlines

[![CI](https://github.com/Thorkungs/wi-lien-deadlines/actions/workflows/ci.yml/badge.svg)](https://github.com/Thorkungs/wi-lien-deadlines/actions/workflows/ci.yml)
[![Node](https://img.shields.io/badge/node-%E2%89%A520-informational)](https://nodejs.org)
[![Dependencies](https://img.shields.io/badge/dependencies-0-success)](package.json)
[![License](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

**Wisconsin construction lien deadlines, computed from the statute, with a citation attached to
every date.**

A missed construction lien deadline is unrecoverable. There is no cure, no extension, and no
equitable relief — the lien simply does not exist. The dates are not hard to calculate, but they
are easy to get subtly wrong: the notice of intent runs *backwards* from the filing deadline, the
six-month clock uses months rather than days, Saturday extends a court filing but not service on an
owner, and a claimant excused from the preliminary notice still owes the notice of intent.

This library encodes those rules as pure functions with an exhaustive test suite, so the arithmetic
is auditable instead of tribal.

**[→ Try the calculator in your browser](https://Thorkungs.github.io/wi-lien-deadlines/)**

> **Not legal advice.** This is a scheduling aid. It does not know your facts, does not account for
> case law construing these sections, and does not create an attorney-client relationship. Verify
> every date against the current statute before acting on it.

---

## The five deadlines

| # | Deadline | Statute | Runs |
|---|----------|---------|------|
| 1 | Preliminary notice — prime contractor | [s. 779.02(2)(a)](https://docs.legis.wisconsin.gov/document/statutes/779.02) | In the written contract, or 10 days from first furnishing if there is none |
| 2 | Preliminary notice — everyone else | [s. 779.02(2)(b)](https://docs.legis.wisconsin.gov/document/statutes/779.02) | 60 days from first furnishing |
| 3 | Notice of intent to file | [s. 779.06(2)](https://docs.legis.wisconsin.gov/document/statutes/779.06) | At least 30 days **before** the claim is filed |
| 4 | File the lien claim | [s. 779.06(1)](https://docs.legis.wisconsin.gov/document/statutes/779.06) | 6 months from last furnishing |
| 5 | Serve a copy of the filed claim | [s. 779.06(1)](https://docs.legis.wisconsin.gov/document/statutes/779.06) | 30 days after filing |
| 6 | Commence the foreclosure action | [s. 779.06(1)](https://docs.legis.wisconsin.gov/document/statutes/779.06) | 2 years from filing |

Time is computed under [s. 990.001(4)](https://docs.legis.wisconsin.gov/document/statutes/990.001)
against the legal holidays in [s. 995.20](https://docs.legis.wisconsin.gov/document/statutes/995.20).

---

## Install

```bash
npm install wi-lien-deadlines
```

Zero dependencies. Node 20+. ES modules.

## Use it as a library

```js
import { computeDeadlines } from "wi-lien-deadlines";

const result = computeDeadlines({
  role: "subcontractor",
  firstFurnishing: "2026-04-06",
  lastFurnishing: "2026-05-22",
  improvement: { character: "residential", familyUnits: 1 },
});

result.notice.noticeRequired;              // true
result.nextDeadline.label;                 // "Preliminary notice to owner (60 days)"
result.nextDeadline.dueDate;               // "2026-06-05"
result.nextDeadline.statute.cite;          // "Wis. Stat. s. 779.02(2)(b)"

for (const deadline of result.deadlines) {
  console.log(deadline.status, deadline.dueDate, deadline.label);
}
```

Every returned deadline carries `statute.citation`, `statute.cite`, and `statute.url`, plus a
`basis` object saying exactly what the date was computed from. If you cannot trace an output back to
a line in [`src/statutes.js`](src/statutes.js), that is a bug — please file it.

## Use it from the command line

```bash
npx wi-lien --role subcontractor --first 2026-04-06 --last 2026-05-22 --units 1
```

```
  Wisconsin construction lien deadlines
  subcontractor · residential · 1 unit(s) · first 2026-04-06 · last 2026-05-22

  Preliminary notice: A preliminary notice is required under Wis. Stat. s. 779.02(2)(b): serve
  the owner or authorized agent, in 2 signed copies, within 60 days after first furnishing.

  DUE SOON   Preliminary notice to owner (60 days)                        2026-06-05 (11d)
             Wis. Stat. s. 779.02(2)(b) · 60 days from the first labor... (2026-04-06)
  upcoming   Notice of intent to file lien claim (30 days before filing)  2026-10-23 (151d)
             Wis. Stat. s. 779.06(2) · 30 days before the last day to file... (2026-11-22)
  upcoming   File lien claim with clerk of circuit court (6 months)       2026-11-23 (182d)
             Wis. Stat. s. 779.06(1) · 6 months from the last labor... (2026-05-22)
             ↳ 2026-11-22 is a Sunday, so the date is moved to the next secular day.
```

`--json` emits the full structured result. The exit code is `0` when nothing needs attention, `1`
when a deadline is due soon, expired, or missed, and `2` on bad input — so it drops straight into a
cron job or a docket check script.

Run `wi-lien --help` for the full option list.

## Run the browser demo locally

```bash
npm run serve
```

Then open `http://localhost:8080`. The page is plain HTML importing the library directly; it needs
a server only because browsers will not load ES modules over `file://`.

---

## Input reference

| Field | Type | Notes |
|-------|------|-------|
| `role` | `"prime" \| "subcontractor" \| "supplier" \| "laborer"` | **Required.** |
| `firstFurnishing` | ISO date | **Required.** First labor, services, or materials. |
| `lastFurnishing` | ISO date | **Required.** Last labor, services, or materials. |
| `improvement.character` | `"residential" \| "nonresidential" \| "mixed"` | Default `"residential"`. |
| `improvement.familyUnits` | integer or `null` | Units provided or added. Drives s. 779.02(1)(c). |
| `hasWrittenContractWithOwner` | boolean | Changes where the prime's notice must appear. |
| `usesSubcontractors` | boolean | Defaults to `true` for `role: "prime"`. |
| `contractedDirectlyWithOwner` | boolean | Defaults to `true` for `role: "prime"`. |
| `claimantIsLandOwner` | boolean | s. 779.02(1)(d). |
| `primeIsLandOwner` | boolean | Feeds s. 779.02(1)(e) for non-prime claimants. |
| `asOf` | ISO date | Defaults to today. Makes results reproducible in tests. |
| `dueSoonWithinDays` | integer | Default `14`. |
| `includeElectionDays` | boolean | Default `false` — see below. |
| `observeSundayShift` | boolean | Default `true`. |
| `additionalClosureDates` | ISO date[] | County-specific court closures. |
| `preliminaryNoticeServedOn` | ISO date | Optional. Enables compliance checking. |
| `noticeOfIntentServedOn` | ISO date | Optional. |
| `lienClaimFiledOn` | ISO date | Optional. Unlocks deadlines 5 and 6. |
| `lienClaimCopyServedOn` | ISO date | Optional. |
| `foreclosureActionFiledOn` | ISO date | Optional. |

Bad input throws `InputError` with a message naming the offending field. Nothing is silently
coerced.

---

## Design decisions worth knowing about

These are the places where the statute is ambiguous, or where a naive implementation quietly goes
wrong. Each one is covered by a named test.

**When in doubt, produce the earlier date.** An early filing is merely early. A late one destroys
the lien. Every judgment call below resolves in that direction.

**Saturday is a secular day.** Section 990.001(4)(b) extends a deadline falling on "a Sunday or
legal holiday" — Saturday is neither. The Saturday extension lives in (4)(c) and reaches only
filings with a government office that has no Saturday hours. So a lien claim due Saturday moves to
Monday; a notice served on a private owner does not. The library models this with a `target` of
`"court"` or `"owner"` on each deadline.

**The notice of intent moves backward.** It must be served "at least 30 days before" the filing.
Rolling it forward off a Sunday would shorten that gap below the statutory minimum, so a closed day
sends it one day earlier instead of one day later.

**Election days are legal holidays but are not treated as closures by default.** Section 995.20
lists the partisan primary and general election days as legal holidays, but clerk of circuit court
offices generally stay open. Counting them would push a filing deadline one day *later* than it
really is. Pass `includeElectionDays: true` if you have confirmed a closure.

**Months clamp at the end of the month.** Section 990.001(4) does not say how a period expressed in
months behaves when the anniversary day does not exist in the target month. Six months from
August 31 is treated as February 28 (or 29), not March 2 or 3. Clamping is never later than the
alternative reading.

**Everything is UTC internally.** Day arithmetic on local-time `Date` objects can shift by one day
across a daylight saving boundary. There is a test for exactly that.

**A residential project with an unknown unit count returns "indeterminate," not a guess.** It is
the one input whose absence genuinely changes the answer, so the library says so instead of
assuming.

---

## Scope

**In scope:** private construction liens under Wis. Stat. ch. 779, subch. I (ss. 779.01 to 779.06).

**Out of scope, deliberately:**

- Public improvement projects (ss. 779.14 to 779.17) — a different scheme with bond claims and its
  own deadlines.
- Whether a particular item of work counts as "last furnishing." Punch list and warranty work
  generally do not restart the clock, and that determination is factual.
- Lien priority, amount, or validity. This library computes dates only.
- Every other state.

---

## Development

```bash
npm test              # 90 tests, node:test, no framework
npm run coverage      # line/branch/function coverage
npm run test:watch
```

The test suite is the specification. [`test/scenarios.test.js`](test/scenarios.test.js) holds
end-to-end fact patterns written the way they would arrive at a title company's desk — a drywall
sub on a spec house, a lumberyard on a 12-unit apartment building, the GC with a written contract.
If a rule here is wrong, that is the file to change first, because it encodes the outcome someone
would be relying on.

```
src/
  index.js       public API, input validation
  rules.js       the s. 779.02(1) notice-exception decision tree
  deadlines.js   the s. 779.06 deadline set
  adjust.js      s. 990.001(4) weekend and holiday adjustment
  holidays.js    s. 995.20 legal holidays
  dates.js       UTC calendar arithmetic
  statutes.js    citations and quoted operative text
```

## Contributing

Corrections to the statutory logic are the most valuable contributions, and they are welcome from
non-programmers — an issue that says "this date is wrong and here is why" is enough. See
[CONTRIBUTING.md](CONTRIBUTING.md).

## License

MIT. The quoted statutory text is published by the State of Wisconsin and is not subject to
copyright.
