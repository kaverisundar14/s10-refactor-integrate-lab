// Checkout: capture → inventory → notify. Both seams now run on the Order contract.
// notify receives the Order directly; no conversions remain here.
import { captureOrder, type RawCart } from '../capture/index.js';
import { reserve, type Stock } from '../inventory/index.js';
import { confirmationMessage, rejectionMessage } from '../notify/index.js';
import type { Outcome } from './outcome.js';

const REASONS: Record<string, (sku?: string) => string> = {
  EMPTY_CART: () => 'your cart has no items',
  INVALID_QTY: () => 'a quantity in your cart is not valid',
  ZERO_QUANTITY: () => 'an item in your cart has no quantity',
  OUT_OF_STOCK: (sku) => `${sku} is out of stock`,
  UNKNOWN_SKU: (sku) => `${sku} is no longer sold`,
  INVALID_ORDER: () => 'an item in your cart is not valid',
};

export function reasonText(code: string, sku?: string): string {
  return (REASONS[code] ?? (() => 'something went wrong'))(sku);
}

export function checkout(cart: RawCart, stock: Stock): Outcome {
  const rejected = (code: string, sku?: string): Outcome => ({
    orderRef: cart.cartId, status: 'rejected', reason: code, reserved: [],
    message: rejectionMessage(cart.customer.name, cart.cartId, reasonText(code, sku)),
  });

  const captured = captureOrder(cart);
  if (!captured.ok) return rejected(captured.code);
  const order = captured.order;

  const res = reserve({ orderRef: order.orderRef, items: order.lines.map(({ sku, quantity }) => ({ sku, quantity })) }, stock);
  if (!res.ok) return rejected(res.code, res.sku);

  return {
    orderRef: order.orderRef,
    status: 'accepted',
    reason: null,
    reserved: res.reserved,
    message: confirmationMessage(order),
  };
}
