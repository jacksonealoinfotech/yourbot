import { ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';

import { Button } from '@/components/ui/Button';
import { DEFAULT_AUTHENTICATED_ROUTE } from '@/constants/route.constants';

export function ForbiddenPage() {
  return (
    <div className="flex max-w-md flex-col items-center text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-red-500/10 text-[var(--color-error)]">
        <ShieldAlert className="h-7 w-7" aria-hidden="true" />
      </div>
      <p className="text-sm font-semibold uppercase tracking-wider text-[var(--color-error)]">
        403 Forbidden
      </p>
      <h1 className="mt-2 text-2xl font-bold tracking-tight text-[var(--color-text-primary)]">
        Access denied
      </h1>
      <p className="mt-2 text-sm text-[var(--color-text-secondary)]">
        Your account does not have access to this page.
      </p>
      <div className="mt-6">
        <Link to={DEFAULT_AUTHENTICATED_ROUTE}>
          <Button variant="primary">Go to the app</Button>
        </Link>
      </div>
    </div>
  );
}
