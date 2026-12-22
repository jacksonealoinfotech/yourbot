import { Segmented } from 'antd';
import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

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
  const showLegend = series.length > 1;

  const tooltip = (
    <Tooltip
      labelFormatter={(label) => (typeof label === 'string' ? formatDay(label) : '')}
      formatter={(value, name) => [formatNumber(Number(value)), name]}
      cursor={
        kind === 'line'
          ? { stroke: 'var(--color-border-strong)' }
          : { fill: 'var(--color-bg-muted)' }
      }
      contentStyle={{
        background: 'var(--color-bg-elevated)',
        border: '1px solid var(--color-border)',
        borderRadius: 8,
        color: 'var(--color-text-primary)',
        fontSize: 12,
      }}
      labelStyle={{ color: 'var(--color-text-secondary)', marginBottom: 4 }}
    />
  );
  const axes = (
    <>
      <CartesianGrid vertical={false} stroke="var(--color-border)" />
      <XAxis
        dataKey="date"
        tickFormatter={(value: string) => formatDay(value)}
        tick={AXIS_TICK}
        tickLine={false}
        axisLine={{ stroke: 'var(--color-border)' }}
        minTickGap={24}
      />
      <YAxis
        allowDecimals={false}
        tickFormatter={(value: number) => formatNumber(value)}
        tick={AXIS_TICK}
        tickLine={false}
        axisLine={false}
        width={48}
      />
      {tooltip}
      {showLegend ? (
        <Legend
          position="top"
          height={28}
          iconType="plainline"
          wrapperStyle={{ fontSize: 12, color: 'var(--color-text-secondary)' }}
        />
      ) : null}
    </>
  );

  return (
    <div>
      <div className="mb-2 flex justify-end">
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
              <LineChart data={[...data]} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                {axes}
                {series.map((item) => (
                  <Line
                    key={item.key}
                    type="monotone"
                    dataKey={item.key}
                    name={item.label}
                    stroke={item.color}
                    strokeWidth={2}
                    dot={false}
                    activeDot={{ r: 4, strokeWidth: 2, stroke: 'var(--color-bg-surface)' }}
                    isAnimationActive={false}
                  />
                ))}
              </LineChart>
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
                    isAnimationActive={false}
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
