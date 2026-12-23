import { Nunito_500Medium } from '@expo-google-fonts/nunito/500Medium';
import { Nunito_700Bold } from '@expo-google-fonts/nunito/700Bold';
import { Nunito_900Black } from '@expo-google-fonts/nunito/900Black';

// The login screen is one illustrated scene with its own colors, the same in light and dark mode.
export const LOGIN = {
  bg: '#1e1512',
  glow: 'radial-gradient(circle at 50% 24%, #5a3a22 0%, #1e1512 52%)',
  bubble: '#fdf1e1',
  heart: '#ff8f8f',
  panel: '#ffffff',
  text: '#3a2418',
  subtitle: '#8a5a2b',
  muted: '#7d6652',
  line: '#d9c5ac',
  dot: '#eaddcb',
  field: '#faf4ec',
  focus: '#b9844a',
  primary: '#6d513d',
  onPrimary: '#ffffff',
  googleText: '#2b1b12',
} as const;

export const loginFontFiles = { Nunito_500Medium, Nunito_700Bold, Nunito_900Black };
export const loginFonts = { medium: 'Nunito_500Medium', bold: 'Nunito_700Bold', black: 'Nunito_900Black' } as const;
