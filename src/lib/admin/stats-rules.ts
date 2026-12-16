/** Perubahan persen terhadap periode sebelumnya. null kalau periode sebelumnya nol. */
export function deltaPercent(current: number, previous: number): number | null {
  if (!previous) return null;
  return Math.round(((current - previous) / previous) * 100);
}
