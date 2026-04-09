/** Date-only helpers in UTC to avoid timezone drift on scheduled cash-flow dates. */

export function compareIsoDate(a: string, b: string): number {
  return a.localeCompare(b);
}

export function utcDayOfWeek(isoDate: string): number {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function daysInMonthUtc(year: number, month1to12: number): number {
  return new Date(Date.UTC(year, month1to12, 0)).getUTCDate();
}

export function toIsoUtc(year: number, month1to12: number, day: number): string {
  const dim = daysInMonthUtc(year, month1to12);
  const d = Math.min(day, dim);
  const mm = String(month1to12).padStart(2, "0");
  const dd = String(d).padStart(2, "0");
  return `${year}-${mm}-${dd}`;
}

export function parseIsoParts(isoDate: string): { y: number; m: number; d: number } {
  const [y, m, d] = isoDate.split("-").map(Number);
  return { y, m, d };
}

export function addDaysUtc(isoDate: string, delta: number): string {
  const { y, m, d } = parseIsoParts(isoDate);
  const t = Date.UTC(y, m - 1, d) + delta * 86400000;
  const nd = new Date(t);
  return toIsoUtc(nd.getUTCFullYear(), nd.getUTCMonth() + 1, nd.getUTCDate());
}

export function addMonthsUtc(isoDate: string, deltaMonths: number): string {
  const { y, m, d } = parseIsoParts(isoDate);
  const nm = m + deltaMonths;
  const y2 = y + Math.floor((nm - 1) / 12);
  const m2 = ((nm - 1) % 12) + 1;
  return toIsoUtc(y2, m2, d);
}

export function startOfMonthUtc(isoDate: string): string {
  const { y, m } = parseIsoParts(isoDate);
  return toIsoUtc(y, m, 1);
}

export function endOfMonthUtc(isoDate: string): string {
  const { y, m } = parseIsoParts(isoDate);
  const dim = daysInMonthUtc(y, m);
  return toIsoUtc(y, m, dim);
}
