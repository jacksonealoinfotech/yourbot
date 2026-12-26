import { theme as antdTheme, type ThemeConfig } from 'antd';

import type { ResolvedTheme } from '@/types';

/**
 * Colour values for Ant Design. Keep in step with src/styles/variables.css (light) and
 * src/styles/theme.css (dark) so antd components and Tailwind classes never disagree.
 */
const PALETTE = {
  light: {
    primary: '#5b5bd6',
    primaryText: '#5b5bd6',
    canvas: '#fafafa',
    surface: '#ffffff',
    elevated: '#ffffff',
    muted: '#f4f4f5',
    border: '#e9e9ec',
    borderStrong: '#d4d4d8',
    text: '#18181b',
    textSecondary: '#52525b',
    textMuted: '#71717a',
    success: '#15803d',
    warning: '#b45309',
    error: '#dc2626',
    info: '#0369a1',
    ring: 'rgb(91 91 214 / 0.22)',
    tableHeader: '#fafafa',
    rowHover: '#fafafb',
    mask: 'rgb(24 24 27 / 0.32)',
    successBg: '#ecfdf3',
    successBorder: '#bbf7d0',
    warningBg: '#fffbeb',
    warningBorder: '#fde68a',
    errorBg: '#fef2f2',
    errorBorder: '#fecaca',
    infoBg: '#f0f9ff',
    infoBorder: '#bae6fd',
  },
  dark: {
    // Solid fills a shade deeper than the text colour so white labels keep 4.5:1 contrast.
    primary: '#6363dc',
    primaryText: '#8b8bf3',
    canvas: '#09090b',
    surface: '#111113',
    elevated: '#18181b',
    muted: '#1c1c1f',
    border: 'rgba(255,255,255,0.08)',
    borderStrong: 'rgba(255,255,255,0.14)',
    text: '#fafafa',
    textSecondary: '#c4c4cc',
    textMuted: '#9a9aa4',
    success: '#4ade80',
    warning: '#fbbf24',
    error: '#f87171',
    info: '#38bdf8',
    ring: 'rgb(124 124 240 / 0.3)',
    tableHeader: '#141416',
    rowHover: '#161618',
    mask: 'rgb(0 0 0 / 0.6)',
    successBg: 'rgba(74,222,128,0.1)',
    successBorder: 'rgba(74,222,128,0.25)',
    warningBg: 'rgba(251,191,36,0.1)',
    warningBorder: 'rgba(251,191,36,0.25)',
    errorBg: 'rgba(248,113,113,0.1)',
    errorBorder: 'rgba(248,113,113,0.25)',
    infoBg: 'rgba(56,189,248,0.1)',
    infoBorder: 'rgba(56,189,248,0.25)',
  },
} as const;

const FONT_FAMILY =
  "'Inter Variable', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";

export function buildThemeConfig(mode: ResolvedTheme): ThemeConfig {
  const c = PALETTE[mode];
  const isDark = mode === 'dark';

  return {
    // One antd version in the app, so the class hash only costs bytes and style lookups.
    hashed: false,
    algorithm: isDark ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
    token: {
      colorPrimary: c.primary,
      colorInfo: c.primary,
      colorLink: c.primaryText,
      colorLinkHover: isDark ? '#a5a5f7' : '#4c4cc4',
      colorPrimaryText: c.primaryText,
      colorSuccess: c.success,
      colorWarning: c.warning,
      colorError: c.error,
      // Explicit tints: antd's derived ones turn muddy for the deeper, AA-safe status colours.
      colorSuccessBg: c.successBg,
      colorSuccessBorder: c.successBorder,
      colorWarningBg: c.warningBg,
      colorWarningBorder: c.warningBorder,
      colorErrorBg: c.errorBg,
      colorErrorBorder: c.errorBorder,
      colorInfoBg: c.infoBg,
      colorInfoBorder: c.infoBorder,
      colorBgBase: c.surface,
      colorBgContainer: c.surface,
      colorBgElevated: c.elevated,
      colorBgLayout: c.canvas,
      colorBgMask: c.mask,
      colorFillAlter: c.muted,
      colorBorder: c.borderStrong,
      colorBorderSecondary: c.border,
      colorSplit: c.border,
      colorText: c.text,
      colorTextSecondary: c.textSecondary,
      colorTextTertiary: c.textMuted,
      colorTextDescription: c.textMuted,
      colorTextPlaceholder: c.textMuted,
      fontFamily: FONT_FAMILY,
      fontSize: 14,
      borderRadius: 8,
      borderRadiusLG: 12,
      borderRadiusSM: 6,
      controlHeight: 36,
      controlHeightLG: 42,
      controlHeightSM: 28,
      controlOutline: c.ring,
      controlOutlineWidth: 3,
      lineWidthFocus: 3,
      motionDurationMid: '0.18s',
      motionEaseOut: 'cubic-bezier(0.22, 1, 0.36, 1)',
      boxShadow: isDark
        ? '0 1px 2px 0 rgb(0 0 0 / 0.4), 0 6px 12px -4px rgb(0 0 0 / 0.5)'
        : '0 1px 2px 0 rgb(24 24 27 / 0.04), 0 4px 8px -2px rgb(24 24 27 / 0.06)',
      boxShadowSecondary: isDark
        ? '0 0 0 1px rgba(255,255,255,0.08), 0 16px 32px -8px rgb(0 0 0 / 0.7)'
        : '0 0 0 1px rgb(24 24 27 / 0.05), 0 12px 24px -6px rgb(24 24 27 / 0.12), 0 4px 8px -4px rgb(24 24 27 / 0.06)',
    },
    components: {
      Button: {
        fontWeight: 500,
        primaryShadow: 'none',
        defaultShadow: 'none',
        dangerShadow: 'none',
        paddingInline: 14,
        paddingInlineLG: 18,
      },
      Input: {
        activeShadow: `0 0 0 3px ${c.ring}`,
        paddingInline: 12,
      },
      InputNumber: { activeShadow: `0 0 0 3px ${c.ring}` },
      Select: { activeOutlineColor: c.ring, optionSelectedFontWeight: 500 },
      Card: {
        headerFontSize: 15,
        headerHeight: 52,
        bodyPadding: 20,
        headerPadding: 20,
      },
      Table: {
        headerBg: c.tableHeader,
        headerColor: c.textMuted,
        headerSplitColor: 'transparent',
        headerBorderRadius: 0,
        rowHoverBg: c.rowHover,
        borderColor: c.border,
        cellPaddingBlock: 14,
        cellPaddingInline: 16,
        footerBg: c.surface,
      },
      Tabs: {
        itemColor: c.textSecondary,
        itemHoverColor: c.text,
        itemSelectedColor: c.text,
        itemActiveColor: c.text,
        inkBarColor: c.primaryText,
        titleFontSize: 14,
        horizontalItemPadding: '12px 2px',
        horizontalItemGutter: 24,
        horizontalMargin: '0 0 24px 0',
      },
      Modal: {
        borderRadiusLG: 16,
        titleFontSize: 17,
        contentBg: c.elevated,
        headerBg: c.elevated,
      },
      Drawer: { colorBgElevated: c.surface },
      Tag: { borderRadiusSM: 6, defaultBg: c.muted },
      Tooltip: { borderRadius: 8 },
      Dropdown: { borderRadiusLG: 12, paddingBlock: 7 },
      Menu: { itemBorderRadius: 8, itemSelectedColor: c.primaryText },
      Segmented: { borderRadius: 8, itemSelectedBg: c.surface },
      Alert: { borderRadiusLG: 12 },
      Breadcrumb: { itemColor: c.textMuted, lastItemColor: c.text, linkColor: c.textMuted },
      Pagination: { itemActiveBg: c.surface },
    },
  };
}
