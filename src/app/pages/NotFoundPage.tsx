import { FileQuestion } from 'lucide-react';
import { Link } from 'react-router-dom';

import { Button } from '@/components/ui/Button';
import { DEFAULT_AUTHENTICATED_ROUTE } from '@/constants/route.constants';

export function NotFoundPage() {
  return (
    <div className="flex max-w-md flex-col items-center text-center">
      <p
        aria-hidden="true"
        className="text-gradient text-[96px] leading-none font-semibold tracking-[-0.05em] tabular-nums"
      >
        404
      </p>
      <p className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold tracking-[0.12em] text-[var(--color-primary)] uppercase">
        <FileQuestion className="h-3.5 w-3.5" aria-hidden="true" />
        404 Error
      </p>
      <h1 className="mt-2 text-[28px] font-semibold tracking-[-0.025em] text-[var(--color-text-primary)]">
        Page not found
      </h1>
      <p className="mt-2 text-sm text-[var(--color-text-muted)]">
        The page you requested does not exist or may have been moved.
      </p>
      <div className="mt-6 flex gap-3">
        <Link to={DEFAULT_AUTHENTICATED_ROUTE}>
          <Button variant="primary" size="large">
            Go to the app
          </Button>
        </Link>
      </div>
    </div>
  );
}
