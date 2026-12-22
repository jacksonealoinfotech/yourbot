const DAY_MS = 24 * 60 * 60 * 1000;

function utcDay(time: number): string {
  return new Date(time).toISOString().slice(0, 10);
}

/**
 * The backend groups daily series by UTC calendar day (`YYYY-MM-DD`) and leaves out days with
 * no traffic. This returns one row per day of the period, ending today (UTC), with the missing
 * days filled with zeros, so a chart's x-axis is the real timeline.
 */
export function fillDailySeries<TKey extends string>(
  rows: readonly ({ date: string } & Record<TKey, number>)[],
  days: number,
  keys: readonly TKey[],
  now: number = Date.now(),
): ({ date: string } & Record<TKey, number>)[] {
  const byDate = new Map(rows.map((row) => [row.date, row]));
  const firstExpected = utcDay(now - (days - 1) * DAY_MS);
  // The period is "the last N × 24 hours", so it can start on the day before `firstExpected`.
  const earliest = rows.reduce((min, row) => (row.date < min ? row.date : min), firstExpected);

  const result: ({ date: string } & Record<TKey, number>)[] = [];
  const today = utcDay(now);
  for (let time = Date.parse(`${earliest}T00:00:00Z`); ; time += DAY_MS) {
    const date = utcDay(time);
    if (date > today) {
      break;
    }
    const row = byDate.get(date);
    const filled = { date } as { date: string } & Record<TKey, number>;
    for (const key of keys) {
      (filled as Record<TKey, number>)[key] = row ? row[key] : 0;
    }
    result.push(filled);
  }
  return result;
}
