/** Tanggal formulir admin (YYYY-MM-DD, kalender WIB) ke instan UTC dan sebaliknya. */
const WIB = 7 * 3_600_000;

export function startOfWibDate(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [y, m, d] = value.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d) - WIB);
}

export function endOfWibDate(value: string): Date | null {
  const start = startOfWibDate(value);
  return start ? new Date(start.getTime() + 86_400_000 - 1000) : null;
}

export function toWibDateInput(instant: Date | null): string {
  return instant ? new Date(instant.getTime() + WIB).toISOString().slice(0, 10) : "";
}
