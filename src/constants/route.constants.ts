export const ROUTES = {
  HOME: '/',
  LOGIN: '/login',
  REGISTER: '/register',
  ACCOUNT: '/account',
  FORBIDDEN: '/403',
  NOT_FOUND: '/404',
} as const;

export type AppRoutePath = (typeof ROUTES)[keyof typeof ROUTES];

/** Where a signed-in user lands by default (after sign-in, or when opening `/`). */
export const DEFAULT_AUTHENTICATED_ROUTE: string = ROUTES.ACCOUNT;
