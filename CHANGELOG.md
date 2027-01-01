# Changelog

## 0.1.2 (2027-01-01)
- Fix: an order code directly after text that looks like its prefix (`MA DH: DH7K3M9Q`) was missed and reported as `no_match`. `extractOrderCodes` may now return overlapping candidates; look each one up, as `matchTransfer` does.
- New: `matchTransferAsync` for asynchronous lookups (Prisma, Drizzle, pg...). `matchTransfer` now throws if its lookup returns a Promise, instead of reporting a wrong `underpaid`.
- New: optional `paidAmount` on an order, so a top-up after a short transfer can complete it.
- Fix: a lookup may return `null`, and an invalid order amount throws instead of giving `NaN`.
- Docs: the webhook examples record the transaction and mark the order in one database transaction, so a failure in between no longer loses the order. The README now says that deduplication is your code's job.

## 0.1.1 (2027-01-01)
- Docs: security policy, contributing guide, offline example (`examples/basic.mjs`), clearer README about what the library does and never does.

## 0.1.0 (2027-01-01)
- First release: VietQR build/parse with CRC check, SePay webhook verification (HMAC-SHA256 and API key), order codes and transfer matching.
