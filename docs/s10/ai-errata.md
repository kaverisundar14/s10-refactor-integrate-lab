# AI errata: what the assistant got wrong

One entry per mistake the assistant made during the integration, including ones you caught before running anything.
The point is the next integration: what to check first.

Template:

```
## Entry N · <one-line title>

- Seam / card:
- What the assistant did:
- Why it looked right:
- How it was caught: (command and the number it showed)
- The fix:
- The check that now guards it: (test name or compare)
- For the next integration: (one line for the team checklist)
```

## Entry 1 · Validated before normalising: last year's zero-quantity bug, again

- Seam / card: seam 1, capture → inventory (T-1051).
- What the assistant did: "parse at the edge": it ran the raw cart through the new `Order` schema first, with the
  rule `quantity ≥ 1` taken from inventory, and only then dropped quantity-0 lines. A cart with a leftover line
  failed the schema and was rejected as INVALID_ORDER.
- Why it looked right: parsing at the edge is good advice, the schema rule is right for real order lines, and the
  normaliser was there, two lines below. Every unit test passed.
- How it was caught: `npm run baseline:compare`: 37 accepted → rejected (CART-0002, CART-0003, CART-0010, …) and
  12 rejection reasons changed (8 EMPTY_CART and 4 INVALID_QTY became INVALID_ORDER).
- The fix: in `captureOrder()`, reject bad quantities first, then normalise, then validate the contract.
- The check that now guards it: `tests/s10/zero-quantity.test.ts` (CART-0002 accepted; leftovers-only is
  EMPTY_CART; negative is INVALID_QTY), and the compare.
- For the next integration: normalise before you validate, and keep each module's error codes.

## Entry 2 · Seam 2 test called the module's own formatter — the bug it was meant to catch would have passed

- Seam / card: seam 2, inventory → notify (T-1002 / T-1003).
- What the assistant did: the initial `tests/s10/seams.test.ts` computed the expected confirmation amount by calling
  `formatRupees(order.totalPaise)` — the same function exported from `src/notify/index.ts`. If notify's
  `formatRupees` omitted the `/100` (the sample-ai-draft bug), both the actual message and the expected value would
  use the wrong amount, so they would match and the test would pass.
- Why it looked right: the test checked `expect(message).toContain(formatRupees(order.totalPaise))` which reads as
  "the message contains the formatted total" — a sensible assertion. The error was subtle: both sides delegated to
  the same (potentially buggy) function.
- How it was caught: running the seam 2 test against `origin/s10/sample-ai-draft` (which passes raw paise to
  `inr.format`) showed the test passing — `2 passed` — even though the baseline:compare showed 942 messages wrong.
- The fix: in `tests/s10/seams.test.ts`, added an independent `rupeesFromPaise` formatter (`inr.format(paise/100)`)
  that does not delegate to `src/notify/index.ts`; the expected amount is now computed independently.
- The check that now guards it: `seam 2: inventory → notify` in `tests/s10/seams.test.ts` — fails on
  `origin/s10/sample-ai-draft` with `₹2,674.00 not found in … ₹2,67,400.00`.
- For the next integration: when a test checks X by calling the same function that produces X, it cannot catch a
  bug in that function. Use an independent reference in seam tests.
