export function formatPaiseToINR(paise: number): string {
  const isNegative = paise < 0;
  const abs = Math.abs(Math.trunc(paise));
  const rupees = Math.floor(abs / 100);
  const remPaise = abs % 100;
  const formattedRupees = new Intl.NumberFormat('en-IN').format(rupees);
  const fraction = remPaise > 0 ? `.${String(remPaise).padStart(2, '0')}` : '';
  return `${isNegative ? '-' : ''}₹${formattedRupees}${fraction}`;
}

export function parseRupeesToPaise(input: string): number | null {
  const cleaned = input.trim().replace(/[₹,\s]/g, '');
  if (!cleaned) return null;
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(cleaned);
  if (!match) return null;
  const rupees = Number(match[1]);
  const paiseStr = (match[2] ?? '').padEnd(2, '0');
  const paise = paiseStr ? Number(paiseStr) : 0;
  if (!Number.isSafeInteger(rupees * 100 + paise)) return null;
  return rupees * 100 + paise;
}

export function paiseToRupeesInput(paise: number | null | undefined): string {
  if (paise === null || paise === undefined) return '';
  const rupees = Math.floor(paise / 100);
  const rem = paise % 100;
  return rem === 0 ? String(rupees) : `${rupees}.${String(rem).padStart(2, '0')}`;
}
