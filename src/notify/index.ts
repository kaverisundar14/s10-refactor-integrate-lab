// Notification: writes the SMS a customer gets.
// Takes the Order contract directly; converts totalPaise to rupees internally.
// Money is in integer paise until this module formats it for the customer.
import type { Order } from '../contracts/order.js';

const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2 });

export function formatRupees(paise: number): string {
  return inr.format(paise / 100);
}

export function confirmationMessage(order: Order): string {
  const count = order.lines.reduce((n, l) => n + l.quantity, 0);
  const items = count === 1 ? '1 item' : `${count} items`;
  return `Hi ${order.customerName}, your Kartly order ${order.orderRef} is confirmed: ${items}, ${formatRupees(order.totalPaise)}. We'll text you when it ships.`;
}

export function rejectionMessage(name: string, orderRef: string, reason: string): string {
  return `Sorry ${name}, we couldn't place order ${orderRef}: ${reason}. You have not been charged.`;
}
