export const APP_STORAGE_KEYS = {
  THEME: 'chatbot_user_theme',
  SIDEBAR_COLLAPSED: 'chatbot_user_sidebar_collapsed',
  WIDGET_APPEARANCE: 'chatbot_user_widget_appearance',
} as const;

/** Backend pagination: `page` starts at 1, `page_size` is 1-100 (default 20). */
export const PAGINATION_DEFAULTS = {
  PAGE: 1,
  PAGE_SIZE: 20,
  PAGE_SIZE_OPTIONS: [10, 20, 50, 100] as const,
} as const;

/** Values match the backend `UserRole` enum exactly. */
export const USER_ROLES = {
  USER: 'user',
  ADMIN: 'admin',
  SUPERUSER: 'superuser',
} as const;

export type UserRole = (typeof USER_ROLES)[keyof typeof USER_ROLES];
