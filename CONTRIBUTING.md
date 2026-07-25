# Contributing

## The most useful contribution

**A date that is wrong.** If this library computes a deadline that does not match what the statute
requires, that is the highest-value issue you can file, and you do not need to write any code to
file it.

Open an issue with:

1. The facts (role, dates, project type).
2. The date the library returned.
3. The date you believe is correct.
4. Why — a statute section, a case, or a county practice.

That is enough. Someone will turn it into a failing test.

## The test suite is the specification

Every rule is covered by a named test. Before changing logic in `src/`, find the test that asserts
the current behavior — if there isn't one, the first commit should add it.

```bash
npm test
npm run coverage
```

New statutory logic needs:

- A citation in `src/statutes.js`, with the operative text quoted.
- A unit test for the rule in isolation.
- A fact pattern in `test/scenarios.test.js` if it changes a real-world outcome.

## Style

- No dependencies. This library is used in contexts where a supply chain is a liability, and the
  zero-dependency guarantee is a feature.
- Pure functions. Nothing in `src/` reads the clock except `todayISO`, and callers can always pass
  `asOf` to make results reproducible.
- Comments explain *why*, especially where the statute is ambiguous and the code picks a reading.
- When a reading is genuinely uncertain, pick the one that produces the earlier date, and say so in
  a comment.

## Adding a jurisdiction

The date engine (`dates.js`, `adjust.js`) is not Wisconsin-specific, but the rules are. A second
state belongs in a sibling module with its own statute file and its own tests rather than as
branches inside the Wisconsin rules. Open an issue before starting so the structure can be agreed
on.

## What will not be merged

- Anything that makes the library assert a legal conclusion rather than compute a date.
- Silent fallbacks. If an input is missing and it matters, the result should say so.
- Deadline logic without a citation.
