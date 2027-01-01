# Contributing

Thanks for helping. Small, focused pull requests are easiest to review.

## Setup

```bash
git clone https://github.com/trannhat900/vn-bank-pay
cd vn-bank-pay
npm install
npm test        # builds, then runs the tests (Node 18+)
npm run typecheck
```

## Most useful contributions

- **Bank memo formats.** If your bank rewrote a transfer memo in a way `extractOrderCodes` did not catch, open an issue with the memo text. Remove names and account numbers first.
- **Bank BINs.** Corrections to `COMMON_BANK_BINS`, with a link to an official source.
- **Bug reports** with a minimal reproduction.

## Rules

- No new runtime dependencies.
- No network calls or telemetry in the library.
- Add or update a test for every behaviour change.
- Never include real account numbers, API keys or customer data in issues, tests or examples.
