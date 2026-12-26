/**
 * Neutraliza posibles payloads de CSV Formula Injection (Excel / Calc / Sheets).
 */
export function sanitizeCsvCell(value: string | null | undefined): string {
  if (!value) return "";
  if (/^[\s]*[=+\-@\t\r]/.test(value)) {
    return `'${value}`;
  }
  return value;
}

/**
 * Devuelve el primer y último día del mes en curso (YYYY-MM-DD, UTC).
 */
export function getCurrentMonthDateRange(now: Date = new Date()): {
  from: string;
  to: string;
} {
  const year = now.getUTCFullYear();
  const monthIdx = now.getUTCMonth();
  const month = String(monthIdx + 1).padStart(2, "0");
  const lastDay = String(
    new Date(Date.UTC(year, monthIdx + 1, 0)).getUTCDate()
  ).padStart(2, "0");
  return {
    from: `${year}-${month}-01`,
    to: `${year}-${month}-${lastDay}`,
  };
}
