import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { captureOrder, type RawCart } from '../../src/capture/index.js';
import { loadStock, reserve } from '../../src/inventory/index.js';
import { confirmationMessage } from '../../src/notify/index.js';
import { Order } from '../../src/contracts/order.js';

// Independent reference formatter: always divides by 100 so the test cannot pass with a buggy formatRupees
const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2 });
const rupeesFromPaise = (paise: number) => inr.format(paise / 100);

const replay: RawCart[] = readFileSync(
  resolve(import.meta.dirname, '../../data/s10/replay/opening-afternoon.jsonl'),
  'utf8',
)
  .trim()
  .split('\n')
  .map((line) => JSON.parse(line) as RawCart);

const stock = loadStock();

describe('seam 1: capture → inventory', () => {
  it('every cart capture accepts produces a valid Order that inventory never rejects with ZERO_QUANTITY', () => {
    for (const cart of replay) {
      const result = captureOrder(cart);
      if (!result.ok) continue;

      // The Order must pass the contract
      const parsed = Order.safeParse(result.order);
      expect(parsed.success, `${cart.cartId}: Order failed contract validation`).toBe(true);

      // inventory must not answer ZERO_QUANTITY (no quantity-0 lines should reach it)
      const res = reserve(
        { orderRef: result.order.orderRef, items: result.order.lines.map(({ sku, quantity }) => ({ sku, quantity })) },
        stock,
      );
      if (!res.ok) {
        expect(res.code, `${cart.cartId}: inventory rejected with ZERO_QUANTITY`).not.toBe('ZERO_QUANTITY');
      }
    }
  });
});

describe('seam 2: inventory → notify', () => {
  it('confirmation amount equals totalPaise formatted as rupees and item count equals sum of quantities', () => {
    for (const cart of replay) {
      const result = captureOrder(cart);
      if (!result.ok) continue;

      const order = result.order;
      const message = confirmationMessage(order);

      // Amount in message must match paise/100 formatted as rupees — test uses its own formatter so a
      // buggy notify.formatRupees (missing /100) cannot make both sides agree
      const expectedAmount = rupeesFromPaise(order.totalPaise);
      expect(message, `${cart.cartId}: amount in message does not match totalPaise formatted as rupees`).toContain(
        expectedAmount,
      );

      // Item count in message must equal sum of line quantities
      const expectedCount = order.lines.reduce((n, l) => n + l.quantity, 0);
      const countStr = expectedCount === 1 ? '1 item' : `${expectedCount} items`;
      expect(message, `${cart.cartId}: item count in message does not match sum of quantities`).toContain(countStr);
    }
  });
});
