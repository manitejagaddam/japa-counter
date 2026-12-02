import { THEMES, ThemePalette } from '@/constants/themes';
import { useJapaStore } from '@/store/useJapaStore';

export function useThemePalette(): ThemePalette & { accent: string } {
  const themeMode = useJapaStore((s) => s.settings.theme);
  const accentColor = useJapaStore((s) => s.settings.accentColor);
  const palette = THEMES[themeMode] ?? THEMES.saffron;
  return {
    ...palette,
    accent: accentColor || palette.accentDefault,
  };
}
