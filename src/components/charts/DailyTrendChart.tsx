import { Segmented } from 'antd';
import { useId, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  type TooltipContentProps,
  XAxis,
  YAxis,
} from 'recharts';

import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';
import { formatDay } from '@/utils/date.utils';
import { formatNumber } from '@/utils/format.utils';

export interface DailyTrendSeries<TKey extends string> {
  key: TKey;
  label: string;
  /** A chart slot (`var(--color-chart-1)`, …): series keep their colour across filters. */
  color: string;
}

export interface DailyTrendChartProps<TKey extends string> {
  /** Names the chart for screen readers and captions the table view. */
  title: string;
  data: readonly ({ date: string } & Record<TKey, number>)[];
  series: readonly DailyTrendSeries<TKey>[];
  kind?: 'line' | 'bar';
  height?: number;
}

type View = 'chart' | 'table';

const AXIS_TICK = { fill: 'var(--color-text-muted)', fontSize: 12 };

function TrendTooltip({ active, payload, label }: TooltipContentProps) {
  if (!active || payload.length === 0) {
    return null;
  }
  return (
    <div className="min-w-36 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg-elevated)] px-3 py-2.5 text-xs shadow-[var(--shadow-lg)]">
      <p className="mb-1.5 font-medium text-[var(--color-text-primary)]">
        {formatDay(String(label))}
      </p>
      {payload.map((item) => (
        <p
          key={String(item.dataKey)}
          className="flex items-center gap-2 leading-5 text-[var(--color-text-secondary)]"
        >
          <span
            className="h-2 w-2 rounded-full"
            style={{ background: item.color }}
            aria-hidden="true"
          />
          {item.name}
          <span className="tabular-nums ml-auto pl-4 font-semibold text-[var(--color-text-primary)]">
            {formatNumber(Number(item.value))}
          </span>
        </p>
      ))}
    </div>
  );
}

/**
 * A daily series as a line or bar chart, with a table view of the same numbers (values are
 * never hover-only). Days are `YYYY-MM-DD`; fill gaps first with `fillDailySeries`.
 */
export function DailyTrendChart<TKey extends string>({
  title,
  data,
  series,
  kind = 'line',
  height = 260,
}: DailyTrendChartProps<TKey>) {
  const [view, setView] = useState<View>('chart');
  const animate = !usePrefersReducedMotion();
  const gradientId = `trend-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;

  const axes = (
    <>
      <CartesianGrid vertical={false} stroke="var(--color-border)" strokeDasharray="3 4" />
      <XAxis
        dataKey="date"
        tickFormatter={(value: string) => formatDay(value)}
        tick={AXIS_TICK}
        tickLine={false}
        axisLine={false}
        tickMargin={8}
        minTickGap={32}
      />
      <YAxis
        allowDecimals={false}
        tickFormatter={(value: number) => formatNumber(value)}
        tick={AXIS_TICK}
        tickLine={false}
        axisLine={false}
        width={40}
      />
      <Tooltip
        content={TrendTooltip}
        cursor={
          kind === 'line'
            ? { stroke: 'var(--color-border-strong)', strokeDasharray: '3 3' }
            : { fill: 'var(--color-bg-muted)' }
        }
      />
    </>
  );

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--color-text-secondary)]">
          {series.map((item) => (
            <li key={item.key} className="inline-flex items-center gap-1.5">
              <span
                className="h-2 w-2 rounded-full"
                style={{ background: item.color }}
                aria-hidden="true"
              />
              {item.label}
            </li>
          ))}
        </ul>
        <Segmented<View>
          size="small"
          aria-label={`${title}: view as`}
          options={[
            { label: 'Chart', value: 'chart' },
            { label: 'Table', value: 'table' },
          ]}
          value={view}
          onChange={setView}
        />
      </div>

      {view === 'chart' ? (
        <figure className="m-0">
          <figcaption className="sr-only">{`${title}. Switch to the table view to read the values.`}</figcaption>
          <ResponsiveContainer width="100%" height={height}>
            {kind === 'line' ? (
              <AreaChart data={[...data]} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                <defs>
                  {series.map((item) => (
                    <linearGradient
                      key={item.key}
                      id={`${gradientId}-${item.key}`}
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop offset="0%" stopColor={item.color} stopOpacity={0.2} />
                      <stop offset="100%" stopColor={item.color} stopOpacity={0} />
                    </linearGradient>
                  ))}
                </defs>
                {axes}
                {series.map((item) => (
                  <Area
                    key={item.key}
                    type="monotone"
                    dataKey={item.key}
                    name={item.label}
                    stroke={item.color}
                    strokeWidth={2}
                    fill={`url(#${gradientId}-${item.key})`}
                    dot={false}
                    activeDot={{ r: 4, strokeWidth: 2, stroke: 'var(--color-bg-surface)' }}
                    isAnimationActive={animate}
                    animationDuration={600}
                    animationEasing="ease-out"
                  />
                ))}
              </AreaChart>
            ) : (
              <BarChart
                data={[...data]}
                margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
                barCategoryGap={2}
              >
                {axes}
                {series.map((item) => (
                  <Bar
                    key={item.key}
                    dataKey={item.key}
                    name={item.label}
                    fill={item.color}
                    radius={[4, 4, 0, 0]}
                    maxBarSize={24}
                    isAnimationActive={animate}
                    animationDuration={500}
                  />
                ))}
              </BarChart>
            )}
          </ResponsiveContainer>
        </figure>
      ) : (
        <div className="max-h-80 overflow-auto rounded-md border border-[var(--color-border)]">
          <table className="w-full text-sm">
            <caption className="sr-only">{title}</caption>
            <thead className="sticky top-0 bg-[var(--color-bg-muted)] text-left text-xs text-[var(--color-text-secondary)]">
              <tr>
                <th scope="col" className="px-3 py-2 font-medium">
                  Day
                </th>
                {series.map((item) => (
                  <th key={item.key} scope="col" className="px-3 py-2 text-right font-medium">
                    {item.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[...data].reverse().map((row) => (
                <tr key={row.date} className="border-t border-[var(--color-border)]">
                  <th scope="row" className="px-3 py-1.5 text-left font-normal">
                    {formatDay(row.date)}
                  </th>
                  {series.map((item) => (
                    <td key={item.key} className="px-3 py-1.5 text-right tabular-nums">
                      {formatNumber(row[item.key])}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
