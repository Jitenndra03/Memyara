import { formatPaiseToINR } from './money';
import type { CartValidateItem } from './types';

export function normalizeWhatsAppDigits(raw: string): string {
  return raw.replace(/[^0-9]/g, '');
}

export function buildWhatsAppInquiryMessage(options: {
  storeName: string;
  items: CartValidateItem[];
  totalPaise: number;
  note?: string;
}): string {
  const { storeName, items, totalPaise, note } = options;
  const lines: string[] = [
    `Hello ${storeName}, I would like to inquire about availability for:`,
    '',
  ];
  items.forEach((item, index) => {
    const qty =
      item.status === 'stock_changed' ? item.available_quantity : item.requested_quantity;
    if (qty <= 0 || item.unit_price_paise === null) return;
    lines.push(
      `${index + 1}. ${item.name ?? 'Item'} × ${qty} — ${formatPaiseToINR(item.line_total_paise)} (${formatPaiseToINR(item.unit_price_paise)} each)`,
    );
  });
  lines.push('');
  lines.push(`Estimated total: ${formatPaiseToINR(totalPaise)}`);
  if (note?.trim()) {
    lines.push('');
    lines.push(`Note: ${note.trim()}`);
  }
  lines.push('');
  lines.push('Please confirm current availability and next steps. (This message is an inquiry, not a confirmed order.)');
  return lines.join('\n');
}

export function buildWhatsAppUrl(phoneDigits: string, message: string): string | null {
  const digits = normalizeWhatsAppDigits(phoneDigits);
  if (!digits) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
