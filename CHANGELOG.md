# Changelog

## 1.0.0

First release.

- Computes all six Wisconsin construction lien deadlines under Wis. Stat. ss. 779.02 and 779.06:
  the prime contractor's 10-day notice, the 60-day subcontractor and supplier notice, the 30-day
  notice of intent, the 6-month lien claim filing, the 30-day service of the filed claim, and the
  2-year foreclosure action.
- Evaluates all five preliminary-notice exceptions in s. 779.02(1) and reports every one that
  applies, not just the first match.
- Time computation under s. 990.001(4), distinguishing the (4)(b) Sunday and legal holiday rule
  from the narrower (4)(c) Saturday rule for filings with a government office.
- Wisconsin legal holidays per s. 995.20, including the Sunday observance shift. Election days are
  on the statutory list but are excluded from closure calculations by default, because counting
  them would push a filing deadline later than it actually is.
- Backward adjustment for the notice of intent, which is a "at least 30 days before" deadline and
  cannot be satisfied by acting later.
- Optional compliance checking: supply the dates of what has already been served or filed and each
  deadline reports satisfied or missed, with cross-checks on the 30-day notice-of-intent gap.
- Command line interface with human and JSON output, and exit codes suitable for a cron check.
- Browser demo that runs the library client-side with no server round trip.
- Zero dependencies. 92 tests on `node:test`, run on Node 20, 22, and 24 across Linux, Windows, and
  macOS, and under five time zones.
