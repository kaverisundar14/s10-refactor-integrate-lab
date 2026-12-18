import { describe, expect, it } from 'vitest';
import { confirmationMessage, formatRupees } from '../../src/notify/index.js';
import type { Order } from '../../src/contracts/order.js';

const order = (overrides: Partial<Order> = {}): Order => ({
  orderRef: 'CART-1',
  customerId: 'CUST-1',
  customerName: 'Asha',
  lines: [{ sku: 'SKU-A', quantity: 1, unitPricePaise: 149900 }],
  totalPaise: 149900,
  ...overrides,
});

describe('notify', () => {
  it('formatRupees converts paise to rupees with Indian grouping', () => {
    expect(formatRupees(149900)).toBe('₹1,499.00');
    expect(formatRupees(267400)).toBe('₹2,674.00');
    expect(formatRupees(100)).toBe('₹1.00');
  });

  it('confirmation message formats paise from Order.totalPaise', () => {
    expect(confirmationMessage(order())).toBe(
      "Hi Asha, your Kartly order CART-1 is confirmed: 1 item, ₹1,499.00. We'll text you when it ships.",
    );
  });

  it('item count sums quantities across lines', () => {
    const o = order({
      lines: [
        { sku: 'SKU-A', quantity: 3, unitPricePaise: 100 },
        { sku: 'SKU-B', quantity: 6, unitPricePaise: 100 },
      ],
      totalPaise: 900,
    });
    expect(confirmationMessage(o)).toContain('9 items');
  });

  it('pluralises "1 item" correctly', () => {
    expect(confirmationMessage(order())).toContain('1 item,');
    const multi = order({ lines: [{ sku: 'SKU-A', quantity: 2, unitPricePaise: 100 }], totalPaise: 200 });
    expect(confirmationMessage(multi)).toContain('2 items,');
  });
});
