import { Platform } from 'react-native';

export type ColorScheme = 'light' | 'dark';
export type ThemePreference = 'system' | 'light' | 'dark';

export interface ThemeColors {
  bg: string;
  surface: string;
  surface2: string;
  border: string;
  borderStrong: string;
  text: string;
  textMuted: string;
  accent: string;
  onAccent: string;
  success: string;
  warning: string;
  danger: string;
  accentSoft: string;
  accentHover: string;
  successSoft: string;
  successInk: string;
  warningSoft: string;
  warningInk: string;
  dangerSoft: string;
  dangerInk: string;
  onDanger: string;
  neutralSoft: string;
  neutralInk: string;
  scrim: string;
  focusRing: string;
  shadow: string | null;
  skeletonHighlight: string;
  authBg: string;
  brand: string;
  brandPressed: string;
  onBrand: string;
}

export const lightColors: ThemeColors = {
  bg: '#FFF9F0',
  surface: '#FFFFFF',
  surface2: '#F8EEDF',
  border: '#E8D7C0',
  borderStrong: '#8F775E',
  text: '#2A1E17',
  textMuted: '#7A6557',
  accent: '#A85A24',
  onAccent: '#FFFFFF',
  success: '#2F7D4F',
  warning: '#8A5A12',
  danger: '#B23A3A',
  accentSoft: '#F3DDC4',
  accentHover: '#8A4719',
  successSoft: '#E3F2E8',
  successInk: '#256B43',
  warningSoft: '#FBEBCB',
  warningInk: '#8A5A12',
  dangerSoft: '#F9DEDC',
  dangerInk: '#B23A3A',
  onDanger: '#FFFFFF',
  neutralSoft: '#F1E7D8',
  neutralInk: '#6B5748',
  scrim: 'rgba(42,30,23,0.40)',
  focusRing: '#A85A24',
  shadow: '#2A1E17',
  skeletonHighlight: '#FFF9F0',
  authBg: '#F7F0E5',
  brand: '#6E533F',
  brandPressed: '#553D2D',
  onBrand: '#FFFFFF',
};

export const darkColors: ThemeColors = {
  bg: '#1C1511',
  surface: '#261D18',
  surface2: '#33261F',
  border: '#45352B',
  borderStrong: '#806856',
  text: '#FFF4E6',
  textMuted: '#C9B5A1',
  accent: '#F0B66E',
  onAccent: '#2A1A0E',
  success: '#7ED9A3',
  warning: '#F2C14E',
  danger: '#FF9B8F',
  accentSoft: '#3E2D21',
  accentHover: '#F7C88E',
  successSoft: '#1F3A2A',
  successInk: '#7ED9A3',
  warningSoft: '#3D2F14',
  warningInk: '#F2C14E',
  dangerSoft: '#44211E',
  dangerInk: '#FF9B8F',
  onDanger: '#2A1A0E',
  neutralSoft: '#33261F',
  neutralInk: '#D8C3AE',
  scrim: 'rgba(0,0,0,0.60)',
  focusRing: '#F0B66E',
  shadow: null,
  skeletonHighlight: '#45352B',
  authBg: '#1C1511',
  brand: '#F0B66E',
  brandPressed: '#F7C88E',
  onBrand: '#2A1A0E',
};

export interface ProjectTint {
  name: string;
  base: string;
  ink: string;
}

export const projectTints: Record<ColorScheme, ProjectTint[]> = {
  light: [
    { name: 'Honey', base: '#F7E7B8', ink: '#6B4A0A' },
    { name: 'Sage', base: '#DDEBCF', ink: '#34521F' },
    { name: 'Terracotta', base: '#F3D6CC', ink: '#7A3324' },
    { name: 'Taupe', base: '#E7DED2', ink: '#4D3B2C' },
  ],
  dark: [
    { name: 'Honey', base: '#3B3117', ink: '#F2C879' },
    { name: 'Sage', base: '#24351F', ink: '#A9D68F' },
    { name: 'Terracotta', base: '#3F241E', ink: '#F2A792' },
    { name: 'Taupe', base: '#332A22', ink: '#D8C3AE' },
  ],
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  pill: 999,
} as const;

export const fonts = {
  regular: Platform.select({ ios: 'System', android: 'sans-serif', default: 'System' }),
  medium: Platform.select({ ios: 'System', android: 'sans-serif-medium', default: 'System' }),
  semibold: Platform.select({ ios: 'System', android: 'sans-serif-medium', default: 'System' }),
  bold: Platform.select({ ios: 'System', android: 'sans-serif', default: 'System' }),
} as const;

export const typography = {
  display: { size: 28, lineHeight: 34, weight: '700' },
  title: { size: 22, lineHeight: 28, weight: '700' },
  heading: { size: 17, lineHeight: 24, weight: '600' },
  body: { size: 15, lineHeight: 22, weight: '400' },
  label: { size: 13, lineHeight: 18, weight: '600' },
  caption: { size: 12, lineHeight: 16, weight: '400' },
} as const;

// Doc 3 B3 type scale, used by Phase 5+ screens. The older `typography` names above stay for the approved auth screens.
export const textStyles = {
  display: { fontSize: 32, lineHeight: 38, fontWeight: '700' },
  h1: { fontSize: 28, lineHeight: 34, fontWeight: '700' },
  h2: { fontSize: 20, lineHeight: 26, fontWeight: '600' },
  h3: { fontSize: 17, lineHeight: 24, fontWeight: '600' },
  body: { fontSize: 16, lineHeight: 24, fontWeight: '400' },
  bodySmall: { fontSize: 14, lineHeight: 20, fontWeight: '400' },
  label: { fontSize: 14, lineHeight: 20, fontWeight: '600' },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '500' },
  numeric: { fontSize: 16, lineHeight: 20, fontWeight: '600', fontVariant: ['tabular-nums'] },
} as const;

export type TextVariant = keyof typeof textStyles;
