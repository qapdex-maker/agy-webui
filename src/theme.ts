import { Platform } from 'react-native';

export interface StudioTheme {
  isDark: boolean;
  bg: string;
  surface: string;
  surfaceLow: string;
  surfaceHigh: string;
  border: string;
  text: string;
  textMuted: string;
  primary: string;
  primarySoft: string;
  onPrimary: string;
  teal: string;
  tealSoft: string;
  amber: string;
  amberSoft: string;
  danger: string;
  dangerSoft: string;
  codeBg: string;
  monoFont: string;
}

export const lightTheme: StudioTheme = {
  isDark: false,
  bg: '#F4F7FB',
  surface: '#FFFFFF',
  surfaceLow: '#F8FAFD',
  surfaceHigh: '#EDF2FA',
  border: '#DDE3EE',
  text: '#1F1F1F',
  textMuted: '#5F6368',
  primary: '#1A73E8',
  primarySoft: '#E8F0FE',
  onPrimary: '#FFFFFF',
  teal: '#00796B',
  tealSoft: '#E0F2F1',
  amber: '#B06000',
  amberSoft: '#FEF7E0',
  danger: '#C5221F',
  dangerSoft: '#FCE8E6',
  codeBg: '#F1F4F9',
  monoFont: Platform.OS === 'web' ? '"JetBrains Mono", "Fira Code", monospace' : 'monospace',
};

export const darkTheme: StudioTheme = {
  isDark: true,
  bg: '#0E1117',
  surface: '#161B22',
  surfaceLow: '#11161D',
  surfaceHigh: '#1F2631',
  border: '#2B3340',
  text: '#E6EDF3',
  textMuted: '#9AA5B4',
  primary: '#8AB4F8',
  primarySoft: '#1B2B44',
  onPrimary: '#081C3A',
  teal: '#80CBC4',
  tealSoft: '#132D2B',
  amber: '#FDD663',
  amberSoft: '#332914',
  danger: '#F28B82',
  dangerSoft: '#3B1918',
  codeBg: '#0B0E14',
  monoFont: Platform.OS === 'web' ? '"JetBrains Mono", "Fira Code", monospace' : 'monospace',
};
