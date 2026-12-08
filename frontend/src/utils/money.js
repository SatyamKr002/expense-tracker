/** Formats an amount with the chosen currency symbol and 2 decimals where needed. */
export function formatMoney(currency, amount) {
  const value = Number(amount) || 0;
  return `${currency}${Math.abs(value).toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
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
