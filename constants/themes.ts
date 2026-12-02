import { ThemeMode } from '@/types/japa';

export interface ThemePalette {
  mode: ThemeMode;
  isDark: boolean;
  background: string;
  surface: string;
  surfaceElevated: string;
  surfaceMuted: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  border: string;
  accentDefault: string;
  success: string;
  warning: string;
  danger: string;
  cardShadow: string;
  tabBar: string;
  ringTrack: string;
  beadInactive: string;
}

export const THEMES: Record<ThemeMode, ThemePalette> = {
  light: {
    mode: 'light',
    isDark: false,
    background: '#FAF7F2',
    surface: '#FFFFFF',
    surfaceElevated: '#FFFDF9',
    surfaceMuted: '#EFE9DF',
    text: '#1E1B18',
    textSecondary: '#5F574F',
    textMuted: '#8F857A',
    border: '#E6DED2',
    accentDefault: '#C26D27',
    success: '#2E7D52',
    warning: '#C9831B',
    danger: '#C44536',
    cardShadow: 'rgba(30, 27, 24, 0.06)',
    tabBar: '#FFFFFF',
    ringTrack: '#E8DFD3',
    beadInactive: '#DDD3C5',
  },
  dark: {
    mode: 'dark',
    isDark: true,
    background: '#141210',
    surface: '#1E1B18',
    surfaceElevated: '#26221E',
    surfaceMuted: '#2B2621',
    text: '#F5EFE6',
    textSecondary: '#BFB5A8',
    textMuted: '#8B8175',
    border: '#332E28',
    accentDefault: '#E08A3C',
    success: '#4CAF7A',
    warning: '#E5A23C',
    danger: '#E06050',
    cardShadow: 'rgba(0, 0, 0, 0.35)',
    tabBar: '#191614',
    ringTrack: '#332E28',
    beadInactive: '#3A342E',
  },
  amoled: {
    mode: 'amoled',
    isDark: true,
    background: '#000000',
    surface: '#0E0E0E',
    surfaceElevated: '#161616',
    surfaceMuted: '#1A1A1A',
    text: '#F5F2EC',
    textSecondary: '#B5AFA6',
    textMuted: '#78726A',
    border: '#242424',
    accentDefault: '#E89242',
    success: '#4CAF7A',
    warning: '#E5A23C',
    danger: '#E06050',
    cardShadow: 'rgba(0, 0, 0, 0)',
    tabBar: '#050505',
    ringTrack: '#222222',
    beadInactive: '#2A2A2A',
  },
  saffron: {
    mode: 'saffron',
    isDark: false,
    background: '#FFF2DF',
    surface: '#FFFBF4',
    surfaceElevated: '#FFFFFF',
    surfaceMuted: '#F7E3C6',
    text: '#381E0B',
    textSecondary: '#6F4726',
    textMuted: '#9B704C',
    border: '#EBD1AE',
    accentDefault: '#C65102',
    success: '#2E7D52',
    warning: '#B96F0E',
    danger: '#B83B2A',
    cardShadow: 'rgba(120, 62, 12, 0.08)',
    tabBar: '#FFF8ED',
    ringTrack: '#F0D8B8',
    beadInactive: '#E8CBA5',
  },
  high_contrast: {
    mode: 'high_contrast',
    isDark: true,
    background: '#000000',
    surface: '#0A0A0A',
    surfaceElevated: '#141414',
    surfaceMuted: '#1F1F1F',
    text: '#FFFFFF',
    textSecondary: '#FACC15',
    textMuted: '#E5E7EB',
    border: '#FFFFFF',
    accentDefault: '#38BDF8',
    success: '#4ADE80',
    warning: '#FACC15',
    danger: '#FB7185',
    cardShadow: 'rgba(0, 0, 0, 0)',
    tabBar: '#000000',
    ringTrack: '#3F3F46',
    beadInactive: '#52525B',
  },
};

export const ACCENT_COLORS = [
  '#C26D27', // Warm Saffron
  '#B83B2A', // Kumkum Crimson
  '#C2597E', // Lotus Rose
  '#2E7D52', // Tulsi Green
  '#21768A', // Peacock Teal
  '#4B5BA6', // Sacred Indigo
  '#9E6B1E', // Temple Gold
  '#7A543E', // Sandalwood
];

export const COLOR_BLIND_ACCENT_COLORS = [
  '#E69F00', // Okabe-Ito Orange
  '#0072B2', // Okabe-Ito Blue
  '#009E73', // Bluish Green
  '#D55E00', // Vermilion
  '#CC79A7', // Reddish Purple
  '#56B4E9', // Sky Blue
  '#F0E442', // Amber Yellow
  '#4B5563', // Neutral Slate
];

export interface CounterIconOption {
  id: string;
  labelKey: string;
  symbol: string;
}

export const COUNTER_ICONS: CounterIconOption[] = [
  { id: 'om', labelKey: 'icon_om', symbol: 'ॐ' },
  { id: 'lotus', labelKey: 'icon_lotus', symbol: '🪷' },
  { id: 'mala', labelKey: 'icon_mala', symbol: '📿' },
  { id: 'diya', labelKey: 'icon_diya', symbol: '🪔' },
  { id: 'temple', labelKey: 'icon_temple', symbol: '🛕' },
  { id: 'sun', labelKey: 'icon_sun', symbol: '☀️' },
  { id: 'moon', labelKey: 'icon_moon', symbol: '🌙' },
  { id: 'sparkles', labelKey: 'icon_peace', symbol: '✨' },
];

export const BEAD_PRESETS = [9, 27, 54, 108, 1008] as const;

export const DEFAULT_MILESTONES = [1, 11, 21, 51, 108] as const;

/**
 * Selects the matching serif or sans script font family for Telugu or Devanagari text.
 */
export function getScriptFontFamily(
  text: string,
  variant: 'serif' | 'sans' = 'serif'
): string | undefined {
  if (/[\u0C00-\u0C7F]/.test(text)) {
    return variant === 'serif' ? 'NotoSerifTelugu_600SemiBold' : 'NotoSansTelugu_500Medium';
  }
  if (/[\u0B80-\u0BFF]/.test(text)) {
    return 'NotoSansTamil_500Medium';
  }
  if (/[\u0C80-\u0CFF]/.test(text)) {
    return 'NotoSansKannada_500Medium';
  }
  if (/[\u0D00-\u0D7F]/.test(text)) {
    return 'NotoSansMalayalam_500Medium';
  }
  if (/[\u0980-\u09FF]/.test(text)) {
    return 'NotoSansBengali_500Medium';
  }
  if (/[\u0A80-\u0AFF]/.test(text)) {
    return 'NotoSansGujarati_500Medium';
  }
  if (/[\u0B00-\u0B7F]/.test(text)) {
    return 'NotoSansOriya_500Medium';
  }
  if (/[\u0900-\u097F]/.test(text)) {
    return variant === 'serif' ? 'NotoSerifDevanagari_600SemiBold' : 'NotoSansDevanagari_500Medium';
  }
  return undefined;
}
