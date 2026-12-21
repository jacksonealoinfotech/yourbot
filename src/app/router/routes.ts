import { lazy } from 'react';

export const LazyLoginPage = lazy(() =>
  import('@/features/auth/pages/LoginPage').then((m) => ({ default: m.LoginPage })),
);

export const LazyRegisterPage = lazy(() =>
  import('@/features/auth/pages/RegisterPage').then((m) => ({ default: m.RegisterPage })),
);

export const LazyAccountPage = lazy(() =>
  import('@/features/account/pages/AccountPage').then((m) => ({ default: m.AccountPage })),
);

export const LazyForbiddenPage = lazy(() =>
  import('@/app/pages/ForbiddenPage').then((m) => ({ default: m.ForbiddenPage })),
);

export const LazyNotFoundPage = lazy(() =>
  import('@/app/pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage })),
);
