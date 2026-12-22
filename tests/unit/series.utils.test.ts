import { describe, expect, it } from 'vitest';

import { formatDuration, formatPercent } from '@/utils/format.utils';
import { fillDailySeries } from '@/utils/series.utils';

const NOW = Date.parse('2026-12-22T15:00:00Z');

describe('fillDailySeries', () => {
  it('returns one row per UTC day ending today, with missing days as zero', () => {
    const rows = fillDailySeries(
      [
        { date: '2026-12-17', requests: 4, unique_visitors: 2 },
        { date: '2026-12-21', requests: 9, unique_visitors: 3 },
      ],
      7,
      ['requests', 'unique_visitors'],
      NOW,
    );

    expect(rows.map((row) => row.date)).toEqual([
      '2026-12-16',
      '2026-12-17',
      '2026-12-18',
      '2026-12-19',
      '2026-12-20',
      '2026-12-21',
      '2026-12-22',
    ]);
    expect(rows[1]).toEqual({ date: '2026-12-17', requests: 4, unique_visitors: 2 });
    expect(rows[2]).toEqual({ date: '2026-12-18', requests: 0, unique_visitors: 0 });
  });

  it('keeps a day from the start of the rolling window before the first expected day', () => {
    const rows = fillDailySeries([{ date: '2026-12-15', failures: 1 }], 7, ['failures'], NOW);
    expect(rows[0]).toEqual({ date: '2026-12-15', failures: 1 });
    expect(rows).toHaveLength(8);
  });

  it('crosses month boundaries', () => {
    const rows = fillDailySeries([], 3, ['failures'], Date.parse('2027-01-01T01:00:00Z'));
    expect(rows.map((row) => row.date)).toEqual(['2026-12-30', '2026-12-31', '2027-01-01']);
  });
});

describe('format utils', () => {
  it('formats latency in ms below a second and seconds above', () => {
    expect(formatDuration(850)).toBe('850 ms');
    expect(formatDuration(1430)).toBe('1.4 s');
  });

  it('formats ratios as percentages', () => {
    expect(formatPercent(0.125)).toBe('12.5%');
  });
});
