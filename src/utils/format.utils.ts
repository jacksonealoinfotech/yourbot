const integerFormatter = new Intl.NumberFormat();
const percentFormatter = new Intl.NumberFormat(undefined, {
  style: 'percent',
  maximumFractionDigits: 1,
});

/** A count in the user's locale (1,234). */
export function formatNumber(value: number): string {
  return integerFormatter.format(value);
}

/** A 0-1 ratio as a percentage in the user's locale (12.5%). */
export function formatPercent(ratio: number): string {
  return percentFormatter.format(ratio);
}

/** A latency: milliseconds below one second, seconds above (850 ms, 1.4 s). */
export function formatDuration(ms: number): string {
  if (ms < 1000) {
    return `${formatNumber(Math.round(ms))} ms`;
  }
  return `${new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(ms / 1000)} s`;
}
