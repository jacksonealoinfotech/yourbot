import type { FailureResponsibility } from '@/features/failures/types/failure.types';

interface ResponsibilityMeta {
  label: string;
  color: string;
}

const RESPONSIBILITY_META: Record<'owner' | 'visitor' | 'platform', ResponsibilityMeta> = {
  owner: { label: 'You can fix this', color: 'gold' },
  visitor: { label: 'Caused by a visitor', color: 'default' },
  platform: { label: 'Platform issue', color: 'blue' },
};

export function responsibilityMeta(responsibility: FailureResponsibility): ResponsibilityMeta {
  return responsibility in RESPONSIBILITY_META
    ? RESPONSIBILITY_META[responsibility as keyof typeof RESPONSIBILITY_META]
    : { label: responsibility, color: 'default' };
}

export function isOwnerFixable(responsibility: FailureResponsibility): boolean {
  return responsibility === 'owner';
}
