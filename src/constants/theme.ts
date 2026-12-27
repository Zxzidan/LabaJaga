/**
 * LabaJaga Surabaya — Design Tokens
 * Exact implementation of DESIGN.md ("Warung-Friendly Financial Clarity")
 */

import '@/global.css';

import { Platform } from 'react-native';

export const Palette = {
  bgCanvas: '#F7F6F2', // Warm Alabaster
  bgSurface: '#FFFFFF', // Crisp Paper
  bgSubtle: '#FAF9F6', // Soft Stone

  brandPrimary: '#064E3B', // Surabaya Deep Emerald
  brandAccent: '#065F46', // Fresh Jade
  brandTint: '#ECFDF5', // Soft Emerald Wash
  brandBorder: '#A7F3D0',
  brandGold: '#D97706', // Warm Gold Accent
  brandGoldTint: '#FEF3C7',

  textPrimary: '#18181B', // Charcoal Ink
  textSecondary: '#52525B', // Muted Zinc
  textMuted: '#71717A',

  borderDefault: '#E4E4E7', // Stone Hairline
  borderStrong: '#D4D4D8',

  white: '#FFFFFF',
  dangerText: '#991B1B',
  dangerBg: '#FEE2E2',
  dangerBorder: '#FCA5A5',
  dangerCard: '#FEF2F2',

  warningText: '#78350F',
  warningBg: '#FEF3C7',
  warningBorder: '#FDE68A',
  warningCard: '#FFFBEB',

  safeText: '#064E3B',
  safeBg: '#D1FAE5',
  safeBorder: '#A7F3D0',
} as const;

export const MarginZones = {
  AMAN: {
    bg: '#D1FAE5',
    border: '#A7F3D0',
    text: '#064E3B',
    cardBg: '#FFFFFF',
    cardBorder: '#E4E4E7',
    label: 'ZONA AMAN',
    icon: 'shield-check',
  },
  WASPADA: {
    bg: '#FEF3C7',
    border: '#FDE68A',
    text: '#78350F',
    cardBg: '#FFFBEB',
    cardBorder: '#FDE68A',
    label: 'ZONA WASPADA',
    icon: 'alert-circle',
  },
  BONCOS: {
    bg: '#FEE2E2',
    border: '#FCA5A5',
    text: '#991B1B',
    cardBg: '#FEF2F2',
    cardBorder: '#FCA5A5',
    label: 'ZONA BONCOS',
    icon: 'alert-octagon',
  },
} as const;

// Keep light/dark export shape compatible with any helper that references Colors
export const Colors = {
  light: {
    text: Palette.textPrimary,
    background: Palette.bgCanvas,
    backgroundElement: Palette.bgSubtle,
    backgroundSelected: Palette.brandTint,
    textSecondary: Palette.textSecondary,
    surface: Palette.bgSurface,
    border: Palette.borderDefault,
    brand: Palette.brandPrimary,
    brandAccent: Palette.brandAccent,
  },
  dark: {
    // High-trust warm paper theme kept intentionally high-contrast for bright kitchen/market use
    text: Palette.textPrimary,
    background: Palette.bgCanvas,
    backgroundElement: Palette.bgSubtle,
    backgroundSelected: Palette.brandTint,
    textSecondary: Palette.textSecondary,
    surface: Palette.bgSurface,
    border: Palette.borderDefault,
    brand: Palette.brandPrimary,
    brandAccent: Palette.brandAccent,
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    sans: 'System',
    serif: 'ui-serif',
    rounded: 'ui-rounded',
    mono: 'ui-monospace',
  },
  android: {
    sans: 'sans-serif',
    serif: 'serif',
    rounded: 'sans-serif',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
});

export const Radii = {
  card: 16,
  control: 12,
  pill: 9999,
} as const;

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 72 }) ?? 0;
export const MaxContentWidth = 1280;
