import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

export interface PageContainerProps {
  children: ReactNode;
  maxWidth?: 'lg' | 'xl' | '2xl' | 'full';
  className?: string;
}

const MAX_WIDTH_MAP: Record<NonNullable<PageContainerProps['maxWidth']>, string> = {
  lg: 'max-w-5xl',
  xl: 'max-w-6xl',
  '2xl': 'max-w-7xl',
  full: 'max-w-full',
};

export function PageContainer({ children, maxWidth = '2xl', className }: PageContainerProps) {
  return (
    <div
      className={cn(
        'animate-fade-up mx-auto w-full px-4 py-6 sm:px-6 sm:py-8 lg:px-8',
        MAX_WIDTH_MAP[maxWidth],
        className,
      )}
    >
      {children}
    </div>
  );
}
