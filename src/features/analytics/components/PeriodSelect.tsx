import { Segmented } from 'antd';

import {
  ANALYTICS_PERIODS,
  type AnalyticsPeriod,
} from '@/features/analytics/types/analytics.types';

export interface PeriodSelectProps {
  value: AnalyticsPeriod;
  onChange: (period: AnalyticsPeriod) => void;
}

const OPTIONS = ANALYTICS_PERIODS.map((days) => ({ label: `${days} days`, value: days }));

export function PeriodSelect({ value, onChange }: PeriodSelectProps) {
  return (
    <Segmented<AnalyticsPeriod>
      aria-label="Period"
      options={OPTIONS}
      value={value}
      onChange={onChange}
    />
  );
}
