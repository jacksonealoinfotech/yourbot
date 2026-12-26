import { describe, expect, it } from 'vitest';

import { buildSetupSteps, isSetupComplete } from '@/features/dashboard/utils/setup.utils';

const website = { status: 'ready' as const, domain: 'example.com' };
const base = { website, tested: false, hasActiveKey: false, installed: false };
const states = (signals: Parameters<typeof buildSetupSteps>[0]) =>
  buildSetupSteps(signals).map((step) => step.state);

describe('setup steps', () => {
  it('has exactly one next step', () => {
    expect(states({ ...base, website: { ...website, status: 'indexing' } })).toEqual([
      'done',
      'current',
      'upcoming',
      'upcoming',
    ]);
    expect(states(base)).toEqual(['done', 'done', 'current', 'upcoming']);
    expect(states({ ...base, tested: true })).toEqual(['done', 'done', 'done', 'current']);
  });

  it('flags a website that could not be read', () => {
    expect(states({ ...base, website: { ...website, status: 'failed' } })[1]).toBe('problem');
  });

  it('is complete once the widget was used, tested or not', () => {
    expect(isSetupComplete({ ...base, tested: true, hasActiveKey: true })).toBe(false);
    expect(isSetupComplete({ ...base, installed: true })).toBe(true);
  });
});
