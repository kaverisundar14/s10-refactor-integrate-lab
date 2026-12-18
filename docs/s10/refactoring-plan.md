# Refactoring plan: three modules, one checkout

Rule: one seam per change, compare after each. The baseline (`baseline/opening-afternoon.json`) is captured before
any code changes and is never edited.

| Step | Seam | What changes | Files (at most 3 production) | Check after |
| --- | --- | --- | --- | --- |
| 0 | — | Capture the baseline from last year's 1,000 carts | baseline/ | `npm run baseline:capture` |
| 1 | Capture → inventory | New `src/contracts/order.ts`; capture returns an Order; checkout passes its lines to inventory as they are | contracts/order.ts, capture/index.ts, checkout/glue.ts | `npm run baseline:compare` |
| 2 | Inventory → notify | `confirmationMessage()` takes `Order`; converts `totalPaise` to rupees inside; `checkout()` passes `Order` directly with no manual conversion | `src/notify/index.ts`, `src/checkout/glue.ts` | `npm run baseline:compare` |
| 3 | — | Contract tests at each seam, errata, evidence | tests, docs | `npm run evidence` |

## Risks at each seam (what to look for in the assistant's diff)

- Seam 1: the two modules disagree about quantity-0 lines (capture drops them, inventory rejects them). Watch for a
  validator copied from inventory running before capture's normalising: the compare would show accepted → rejected.
  Also watch the error codes: customers see their messages, so a renamed code is a regression.
- Seam 2:
  - **Money units (highest risk)**: notify currently expects `total` in rupees (decimal). If the assistant passes `totalPaise` without converting inside `confirmationMessage`, every accepted amount is 100× too large (e.g., ₹2,674.00 becomes ₹2,67,400.00). Caught by `npm run baseline:compare` — `customer message changed` for every accepted order.
  - **Item count field**: glue currently sums `l.quantity` from the Order. If the assistant copies an older draft that sums `l.qty`, itemCount will be `NaN` or 0. Caught by baseline — message shows "NaN items" or "0 items".
  - **Old `Confirmation` interface still accepted**: if `confirmationMessage` keeps the flat `{ name, orderRef, itemCount, total }` shape but `glue.ts` now passes an `Order` object, TypeScript may surface a type error; if the assistant adds a type cast, it compiles but the message is wrong. Caught by typecheck and then by baseline compare.
  - **Wrong divisor for paise**: dividing by 1000 instead of 100 gives 10× too small an amount. Caught by baseline compare (`customer message changed`).

Reviewed by: kaverisundar14
