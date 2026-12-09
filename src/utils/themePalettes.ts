export type PaletteId = 'ocean' | 'emerald' | 'graphite' | 'amber' | 'violet' | 'rose';

export interface ThemePaletteDefinition {
  id: PaletteId;
  name: string;
  description: string;
  swatchLight: string;
  swatchDark: string;
  light: {
    accent: string;
    accentHover: string;
    accentFg: string;
    accentSoft: string;
    accentBorder: string;
    canvas: string;
    ambient1: string;
    ambient2: string;
    ambient3: string;
    chartPrimary: string;
  };
  dark: {
    accent: string;
    accentHover: string;
    accentFg: string;
    accentSoft: string;
    accentBorder: string;
    canvas: string;
    ambient1: string;
    ambient2: string;
    ambient3: string;
    chartPrimary: string;
  };
}

export const THEME_PALETTES: ThemePaletteDefinition[] = [
  {
    id: 'ocean',
    name: 'Океан',
    description: 'Классический ледяной синий',
    swatchLight: '#007AFF',
    swatchDark: '#38BDF8',
    light: {
      accent: '#0071E3',
      accentHover: '#0062C4',
      accentFg: '#FFFFFF',
      accentSoft: 'rgba(0, 113, 227, 0.12)',
      accentBorder: 'rgba(0, 113, 227, 0.28)',
      canvas: '#EEF4FA',
      ambient1: 'rgba(56, 189, 248, 0.26)',
      ambient2: 'rgba(59, 130, 246, 0.20)',
      ambient3: 'rgba(186, 230, 253, 0.36)',
      chartPrimary: '#0369A1',
    },
    dark: {
      accent: '#38BDF8',
      accentHover: '#7DD3FC',
      accentFg: '#082F49',
      accentSoft: 'rgba(56, 189, 248, 0.16)',
      accentBorder: 'rgba(56, 189, 248, 0.34)',
      canvas: '#070D17',
      ambient1: 'rgba(14, 116, 144, 0.28)',
      ambient2: 'rgba(29, 78, 216, 0.22)',
      ambient3: 'rgba(15, 23, 42, 0.45)',
      chartPrimary: '#38BDF8',
    },
  },
  {
    id: 'graphite',
    name: 'Графит',
    description: 'Строгий титановый монохром',
    swatchLight: '#1E293B',
    swatchDark: '#E2E8F0',
    light: {
      accent: '#18181B',
      accentHover: '#27272A',
      accentFg: '#FFFFFF',
      accentSoft: 'rgba(24, 24, 27, 0.08)',
      accentBorder: 'rgba(24, 24, 27, 0.22)',
      canvas: '#EFF1F5',
      ambient1: 'rgba(148, 163, 184, 0.24)',
      ambient2: 'rgba(203, 213, 225, 0.32)',
      ambient3: 'rgba(226, 232, 240, 0.35)',
      chartPrimary: '#1E293B',
    },
    dark: {
      accent: '#F1F5F9',
      accentHover: '#FFFFFF',
      accentFg: '#09090B',
      accentSoft: 'rgba(241, 245, 249, 0.14)',
      accentBorder: 'rgba(241, 245, 249, 0.28)',
      canvas: '#09090D',
      ambient1: 'rgba(71, 85, 105, 0.24)',
      ambient2: 'rgba(51, 65, 85, 0.22)',
      ambient3: 'rgba(24, 24, 27, 0.4)',
      chartPrimary: '#CBD5E1',
    },
  },
  {
    id: 'emerald',
    name: 'Изумруд',
    description: 'Свежий альпийский нефрит',
    swatchLight: '#059669',
    swatchDark: '#34D399',
    light: {
      accent: '#047857',
      accentHover: '#065F46',
      accentFg: '#FFFFFF',
      accentSoft: 'rgba(4, 120, 87, 0.12)',
      accentBorder: 'rgba(4, 120, 87, 0.28)',
      canvas: '#ECF5F1',
      ambient1: 'rgba(52, 211, 153, 0.24)',
      ambient2: 'rgba(20, 184, 166, 0.18)',
      ambient3: 'rgba(167, 243, 208, 0.32)',
      chartPrimary: '#0F766E',
    },
    dark: {
      accent: '#34D399',
      accentHover: '#6EE7B7',
      accentFg: '#022C22',
      accentSoft: 'rgba(52, 211, 153, 0.16)',
      accentBorder: 'rgba(52, 211, 153, 0.32)',
      canvas: '#06110E',
      ambient1: 'rgba(6, 95, 70, 0.30)',
      ambient2: 'rgba(13, 148, 136, 0.20)',
      ambient3: 'rgba(6, 78, 59, 0.28)',
      chartPrimary: '#2DD4BF',
    },
  },
  {
    id: 'violet',
    name: 'Аметист',
    description: 'Мягкий сумеречный ирис',
    swatchLight: '#4F46E5',
    swatchDark: '#A5B4FC',
    light: {
      accent: '#4F46E5',
      accentHover: '#4338CA',
      accentFg: '#FFFFFF',
      accentSoft: 'rgba(79, 70, 229, 0.12)',
      accentBorder: 'rgba(79, 70, 229, 0.26)',
      canvas: '#F1F0FA',
      ambient1: 'rgba(129, 140, 248, 0.24)',
      ambient2: 'rgba(167, 139, 250, 0.20)',
      ambient3: 'rgba(199, 210, 254, 0.32)',
      chartPrimary: '#4338CA',
    },
    dark: {
      accent: '#A5B4FC',
      accentHover: '#C7D2FE',
      accentFg: '#1E1B4B',
      accentSoft: 'rgba(165, 180, 252, 0.16)',
      accentBorder: 'rgba(165, 180, 252, 0.32)',
      canvas: '#090914',
      ambient1: 'rgba(67, 56, 202, 0.28)',
      ambient2: 'rgba(109, 40, 217, 0.22)',
      ambient3: 'rgba(30, 27, 75, 0.35)',
      chartPrimary: '#818CF8',
    },
  },
  {
    id: 'amber',
    name: 'Янтарь',
    description: 'Тёплое шампань и солнце',
    swatchLight: '#B45309',
    swatchDark: '#FBBF24',
    light: {
      accent: '#B45309',
      accentHover: '#92400E',
      accentFg: '#FFFFFF',
      accentSoft: 'rgba(180, 83, 9, 0.11)',
      accentBorder: 'rgba(180, 83, 9, 0.26)',
      canvas: '#F7F3EC',
      ambient1: 'rgba(251, 191, 36, 0.24)',
      ambient2: 'rgba(245, 158, 11, 0.18)',
      ambient3: 'rgba(253, 230, 138, 0.30)',
      chartPrimary: '#B45309',
    },
    dark: {
      accent: '#FBBF24',
      accentHover: '#FCD34D',
      accentFg: '#271403',
      accentSoft: 'rgba(251, 191, 36, 0.16)',
      accentBorder: 'rgba(251, 191, 36, 0.32)',
      canvas: '#110D07',
      ambient1: 'rgba(146, 64, 14, 0.28)',
      ambient2: 'rgba(180, 83, 9, 0.20)',
      ambient3: 'rgba(69, 26, 3, 0.32)',
      chartPrimary: '#F59E0B',
    },
  },
  {
    id: 'rose',
    name: 'Коралл',
    description: 'Закатный рубин и роза',
    swatchLight: '#BE123C',
    swatchDark: '#FDA4AF',
    light: {
      accent: '#BE123C',
      accentHover: '#9F1239',
      accentFg: '#FFFFFF',
      accentSoft: 'rgba(190, 18, 60, 0.11)',
      accentBorder: 'rgba(190, 18, 60, 0.26)',
      canvas: '#F9F1F3',
      ambient1: 'rgba(251, 113, 133, 0.22)',
      ambient2: 'rgba(244, 63, 94, 0.16)',
      ambient3: 'rgba(254, 205, 211, 0.32)',
      chartPrimary: '#BE123C',
    },
    dark: {
      accent: '#FB7185',
      accentHover: '#FDA4AF',
      accentFg: '#3B0714',
      accentSoft: 'rgba(251, 113, 133, 0.16)',
      accentBorder: 'rgba(251, 113, 133, 0.32)',
      canvas: '#12080C',
      ambient1: 'rgba(159, 18, 57, 0.28)',
      ambient2: 'rgba(190, 18, 60, 0.20)',
      ambient3: 'rgba(76, 5, 25, 0.30)',
      chartPrimary: '#FB7185',
    },
  },
];

export function isValidPaletteId(value: unknown): value is PaletteId {
  return (
    typeof value === 'string' &&
    THEME_PALETTES.some((p) => p.id === value)
  );
}

export function getThemePalette(id: string | null | undefined): ThemePaletteDefinition {
  return THEME_PALETTES.find((p) => p.id === id) ?? THEME_PALETTES[0];
}

export function getThemeCssVars(id: PaletteId, isDark: boolean): Record<string, string> {
  const palette = getThemePalette(id);
  const mode = isDark ? palette.dark : palette.light;
  return {
    '--app-accent': mode.accent,
    '--app-accent-hover': mode.accentHover,
    '--app-accent-fg': mode.accentFg,
    '--app-accent-soft': mode.accentSoft,
    '--app-accent-border': mode.accentBorder,
    '--app-canvas': mode.canvas,
    '--app-ambient-1': mode.ambient1,
    '--app-ambient-2': mode.ambient2,
    '--app-ambient-3': mode.ambient3,
    '--app-chart-primary': mode.chartPrimary,
  };
}
