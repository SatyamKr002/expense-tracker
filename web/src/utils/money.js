/**
 * Formats an amount with the currency symbol: whole amounts without
 * decimals (₹1,200), anything else with both (₹1,162.50, never ₹1,162.5).
 */
export function formatMoney(currency, amount) {
  const value = Math.abs(Number(amount) || 0);
  const decimals = Number.isInteger(Math.round(value * 100) / 100) ? 0 : 2;
  return `${currency}${value.toLocaleString(undefined, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

/** Parses user input; returns null unless it is a positive number with at most 2 decimals. */
export function parseMoney(input) {
  const text = String(input ?? '').trim();
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return null;
  const value = Number(text);
  return value > 0 ? value : null;
}

/** Rounds to cents, avoiding floating-point drift like 0.1 + 0.2. */
export const roundCents = (value) => Math.round((Number(value) || 0) * 100) / 100;

export function formatMoneyCompact(currency, amount) {
  const value = Math.abs(Number(amount) || 0);
  const short = (n, unit) => `${currency}${n >= 10 ? Math.round(n) : Number(n.toFixed(1))}${unit}`;
  if (value >= 1e6) return short(value / 1e6, 'M');
  if (value >= 1e3) return short(value / 1e3, 'k');
  return `${currency}${Math.round(value)}`;
}
