import { ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';

import { Button } from '@/components/ui/Button';
import { DEFAULT_AUTHENTICATED_ROUTE } from '@/constants/route.constants';

export function ForbiddenPage() {
  return (
    <div className="flex max-w-md flex-col items-center text-center">
      <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-[color-mix(in_srgb,var(--color-error)_10%,transparent)] text-[var(--color-error)] ring-1 ring-[color-mix(in_srgb,var(--color-error)_22%,transparent)] ring-inset">
        <ShieldAlert className="h-6 w-6" aria-hidden="true" />
      </div>
      <p className="text-xs font-semibold tracking-[0.12em] text-[var(--color-error)] uppercase">
        403 Forbidden
      </p>
      <h1 className="mt-2 text-[28px] font-semibold tracking-[-0.025em] text-[var(--color-text-primary)]">
        Access denied
      </h1>
      <p className="mt-2 text-sm text-[var(--color-text-muted)]">
        Your account does not have access to this page.
      </p>
      <div className="mt-6">
        <Link to={DEFAULT_AUTHENTICATED_ROUTE}>
          <Button variant="primary" size="large">
            Go to the app
          </Button>
        </Link>
      </div>
    </div>
  );
}
