export type BuiltinPaletteId =
  | 'ocean'
  | 'ruby'
  | 'graphite'
  | 'emerald'
  | 'violet'
  | 'amber'
  | 'rose'
  | 'teal'
  | 'indigo'
  | 'sakura'
  | 'citrus'
  | 'bronze'
  | 'frost';

export type BackgroundStyle = 'streaks' | 'waves' | 'glow';

export const BACKGROUND_STYLE_OPTIONS: {
  id: BackgroundStyle;
  label: string;
  description: string;
}[] = [
  { id: 'streaks', label: 'Полосы', description: 'Вертикальные световые ленты' },
  { id: 'waves', label: 'Волны', description: 'Плавные слоёные переходы' },
  { id: 'glow', label: 'Градиент', description: 'Мягкое свечение' },
];

export function isValidBackgroundStyle(value: unknown): value is BackgroundStyle {
  return value === 'streaks' || value === 'waves' || value === 'glow';
}

export type PaletteId = BuiltinPaletteId | `custom_${string}`;

export interface CustomThemeDefinition {
  id: `custom_${string}`;
  name: string;
  accentHex: string;
  ambientHex: string;
}

export interface ThemeModeTokens {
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
}

export interface ThemePaletteDefinition {
  id: string;
  name: string;
  description: string;
  swatchLight: string;
  swatchDark: string;
  isCustom?: boolean;
  light: ThemeModeTokens;
  dark: ThemeModeTokens;
}

export const DEFAULT_GLASS_OPACITY = 0.44;
export const MIN_GLASS_OPACITY = 0.16;
export const MAX_GLASS_OPACITY = 0.72;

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
      accentSoft: 'rgba(0, 113, 227, 0.14)',
      accentBorder: 'rgba(0, 113, 227, 0.30)',
      canvas: '#EBF3FB',
      ambient1: 'rgba(56, 189, 248, 0.32)',
      ambient2: 'rgba(59, 130, 246, 0.24)',
      ambient3: 'rgba(186, 230, 253, 0.42)',
      chartPrimary: '#0369A1',
    },
    dark: {
      accent: '#38BDF8',
      accentHover: '#7DD3FC',
      accentFg: '#082F49',
      accentSoft: 'rgba(56, 189, 248, 0.18)',
      accentBorder: 'rgba(56, 189, 248, 0.36)',
      canvas: '#060C16',
      ambient1: 'rgba(14, 116, 144, 0.34)',
      ambient2: 'rgba(29, 78, 216, 0.28)',
      ambient3: 'rgba(15, 23, 42, 0.5)',
      chartPrimary: '#38BDF8',
    },
  },
  {
    id: 'ruby',
    name: 'Рубин',
    description: 'Алые и золотые полосы',
    swatchLight: '#C81E4F',
    swatchDark: '#FB7185',
    light: {
      accent: '#B91C4A',
      accentHover: '#9F1239',
      accentFg: '#FFFFFF',
      accentSoft: 'rgba(185, 28, 74, 0.14)',
      accentBorder: 'rgba(185, 28, 74, 0.32)',
      canvas: '#FBF1EF',
      ambient1: 'rgba(225, 29, 72, 0.42)',
      ambient2: 'rgba(245, 158, 11, 0.46)',
      ambient3: 'rgba(251, 146, 60, 0.38)',
      chartPrimary: '#D97706',
    },
    dark: {
      accent: '#FB7185',
      accentHover: '#FDA4AF',
      accentFg: '#2E0712',
      accentSoft: 'rgba(251, 113, 133, 0.22)',
      accentBorder: 'rgba(251, 113, 133, 0.40)',
      canvas: '#1A040A',
      ambient1: 'rgba(220, 38, 92, 0.56)',
      ambient2: 'rgba(245, 158, 11, 0.52)',
      ambient3: 'rgba(159, 18, 57, 0.54)',
      chartPrimary: '#FBBF24',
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
      accentSoft: 'rgba(24, 24, 27, 0.10)',
      accentBorder: 'rgba(24, 24, 27, 0.24)',
      canvas: '#EDF0F5',
      ambient1: 'rgba(148, 163, 184, 0.28)',
      ambient2: 'rgba(203, 213, 225, 0.36)',
      ambient3: 'rgba(226, 232, 240, 0.4)',
      chartPrimary: '#1E293B',
    },
    dark: {
      accent: '#F1F5F9',
      accentHover: '#FFFFFF',
      accentFg: '#09090B',
      accentSoft: 'rgba(241, 245, 249, 0.16)',
      accentBorder: 'rgba(241, 245, 249, 0.30)',
      canvas: '#08090C',
      ambient1: 'rgba(71, 85, 105, 0.30)',
      ambient2: 'rgba(51, 65, 85, 0.26)',
      ambient3: 'rgba(24, 24, 27, 0.45)',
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
      accentSoft: 'rgba(4, 120, 87, 0.14)',
      accentBorder: 'rgba(4, 120, 87, 0.30)',
      canvas: '#E9F5F0',
      ambient1: 'rgba(52, 211, 153, 0.28)',
      ambient2: 'rgba(20, 184, 166, 0.22)',
      ambient3: 'rgba(167, 243, 208, 0.38)',
      chartPrimary: '#0F766E',
    },
    dark: {
      accent: '#34D399',
      accentHover: '#6EE7B7',
      accentFg: '#022C22',
      accentSoft: 'rgba(52, 211, 153, 0.18)',
      accentBorder: 'rgba(52, 211, 153, 0.34)',
      canvas: '#05100D',
      ambient1: 'rgba(6, 95, 70, 0.36)',
      ambient2: 'rgba(13, 148, 136, 0.26)',
      ambient3: 'rgba(6, 78, 59, 0.34)',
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
      accentSoft: 'rgba(79, 70, 229, 0.14)',
      accentBorder: 'rgba(79, 70, 229, 0.28)',
      canvas: '#EFEFFA',
      ambient1: 'rgba(129, 140, 248, 0.28)',
      ambient2: 'rgba(167, 139, 250, 0.24)',
      ambient3: 'rgba(199, 210, 254, 0.38)',
      chartPrimary: '#4338CA',
    },
    dark: {
      accent: '#A5B4FC',
      accentHover: '#C7D2FE',
      accentFg: '#1E1B4B',
      accentSoft: 'rgba(165, 180, 252, 0.18)',
      accentBorder: 'rgba(165, 180, 252, 0.34)',
      canvas: '#080814',
      ambient1: 'rgba(67, 56, 202, 0.34)',
      ambient2: 'rgba(109, 40, 217, 0.28)',
      ambient3: 'rgba(30, 27, 75, 0.42)',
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
      accentSoft: 'rgba(180, 83, 9, 0.13)',
      accentBorder: 'rgba(180, 83, 9, 0.28)',
      canvas: '#F7F2E9',
      ambient1: 'rgba(251, 191, 36, 0.28)',
      ambient2: 'rgba(245, 158, 11, 0.22)',
      ambient3: 'rgba(253, 230, 138, 0.36)',
      chartPrimary: '#B45309',
    },
    dark: {
      accent: '#FBBF24',
      accentHover: '#FCD34D',
      accentFg: '#271403',
      accentSoft: 'rgba(251, 191, 36, 0.18)',
      accentBorder: 'rgba(251, 191, 36, 0.34)',
      canvas: '#110C06',
      ambient1: 'rgba(146, 64, 14, 0.34)',
      ambient2: 'rgba(180, 83, 9, 0.24)',
      ambient3: 'rgba(69, 26, 3, 0.38)',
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
      accentSoft: 'rgba(190, 18, 60, 0.13)',
      accentBorder: 'rgba(190, 18, 60, 0.28)',
      canvas: '#F9EFF2',
      ambient1: 'rgba(251, 113, 133, 0.26)',
      ambient2: 'rgba(244, 63, 94, 0.20)',
      ambient3: 'rgba(254, 205, 211, 0.38)',
      chartPrimary: '#BE123C',
    },
    dark: {
      accent: '#FB7185',
      accentHover: '#FDA4AF',
      accentFg: '#3B0714',
      accentSoft: 'rgba(251, 113, 133, 0.18)',
      accentBorder: 'rgba(251, 113, 133, 0.34)',
      canvas: '#12070B',
      ambient1: 'rgba(159, 18, 57, 0.34)',
      ambient2: 'rgba(190, 18, 60, 0.24)',
      ambient3: 'rgba(76, 5, 25, 0.36)',
      chartPrimary: '#FB7185',
    },
  },
  {
    id: 'teal',
    name: 'Лагуна',
    description: 'Глубокая морская бирюза',
    swatchLight: '#0D9488',
    swatchDark: '#2DD4BF',
    light: {
      accent: '#0F766E',
      accentHover: '#115E59',
      accentFg: '#FFFFFF',
      accentSoft: 'rgba(15, 118, 110, 0.13)',
      accentBorder: 'rgba(15, 118, 110, 0.28)',
      canvas: '#EBF6F6',
      ambient1: 'rgba(45, 212, 191, 0.28)',
      ambient2: 'rgba(6, 182, 212, 0.22)',
      ambient3: 'rgba(153, 246, 228, 0.38)',
      chartPrimary: '#0F766E',
    },
    dark: {
      accent: '#2DD4BF',
      accentHover: '#5EEAD4',
      accentFg: '#042F2E',
      accentSoft: 'rgba(45, 212, 191, 0.18)',
      accentBorder: 'rgba(45, 212, 191, 0.34)',
      canvas: '#051213',
      ambient1: 'rgba(17, 94, 89, 0.36)',
      ambient2: 'rgba(14, 116, 144, 0.26)',
      ambient3: 'rgba(19, 78, 74, 0.34)',
      chartPrimary: '#2DD4BF',
    },
  },
  {
    id: 'indigo',
    name: 'Полночь',
    description: 'Глубокий королевский сапфир',
    swatchLight: '#1D4ED8',
    swatchDark: '#60A5FA',
    light: {
      accent: '#1D4ED8',
      accentHover: '#1E40AF',
      accentFg: '#FFFFFF',
      accentSoft: 'rgba(29, 78, 216, 0.13)',
      accentBorder: 'rgba(29, 78, 216, 0.28)',
      canvas: '#EDF1FC',
      ambient1: 'rgba(96, 165, 250, 0.30)',
      ambient2: 'rgba(99, 102, 241, 0.22)',
      ambient3: 'rgba(191, 219, 254, 0.38)',
      chartPrimary: '#1E40AF',
    },
    dark: {
      accent: '#60A5FA',
      accentHover: '#93C5FD',
      accentFg: '#0A193D',
      accentSoft: 'rgba(96, 165, 250, 0.18)',
      accentBorder: 'rgba(96, 165, 250, 0.34)',
      canvas: '#050814',
      ambient1: 'rgba(30, 58, 138, 0.40)',
      ambient2: 'rgba(67, 56, 202, 0.28)',
      ambient3: 'rgba(23, 37, 84, 0.42)',
      chartPrimary: '#60A5FA',
    },
  },
  {
    id: 'sakura',
    name: 'Сакура',
    description: 'Розовый кварц и фуксия',
    swatchLight: '#DB2777',
    swatchDark: '#F472B6',
    light: {
      accent: '#BE185D',
      accentHover: '#9D174D',
      accentFg: '#FFFFFF',
      accentSoft: 'rgba(190, 24, 93, 0.12)',
      accentBorder: 'rgba(190, 24, 93, 0.26)',
      canvas: '#FAF0F6',
      ambient1: 'rgba(244, 114, 182, 0.28)',
      ambient2: 'rgba(232, 121, 249, 0.20)',
      ambient3: 'rgba(251, 207, 232, 0.38)',
      chartPrimary: '#BE185D',
    },
    dark: {
      accent: '#F472B6',
      accentHover: '#F9A8D4',
      accentFg: '#3B0722',
      accentSoft: 'rgba(244, 114, 182, 0.18)',
      accentBorder: 'rgba(244, 114, 182, 0.34)',
      canvas: '#130710',
      ambient1: 'rgba(157, 23, 77, 0.34)',
      ambient2: 'rgba(134, 25, 143, 0.26)',
      ambient3: 'rgba(80, 7, 36, 0.36)',
      chartPrimary: '#F472B6',
    },
  },
  {
    id: 'citrus',
    name: 'Лайм',
    description: 'Ботанический свежий цитрус',
    swatchLight: '#4D7C0F',
    swatchDark: '#A3E635',
    light: {
      accent: '#4D7C0F',
      accentHover: '#3F6212',
      accentFg: '#FFFFFF',
      accentSoft: 'rgba(77, 124, 15, 0.13)',
      accentBorder: 'rgba(77, 124, 15, 0.28)',
      canvas: '#F2F7EB',
      ambient1: 'rgba(163, 230, 53, 0.28)',
      ambient2: 'rgba(74, 222, 128, 0.20)',
      ambient3: 'rgba(217, 249, 157, 0.38)',
      chartPrimary: '#4D7C0F',
    },
    dark: {
      accent: '#A3E635',
      accentHover: '#BEF264',
      accentFg: '#1A2E05',
      accentSoft: 'rgba(163, 230, 53, 0.18)',
      accentBorder: 'rgba(163, 230, 53, 0.34)',
      canvas: '#0A1006',
      ambient1: 'rgba(63, 98, 18, 0.36)',
      ambient2: 'rgba(21, 128, 61, 0.24)',
      ambient3: 'rgba(54, 83, 20, 0.36)',
      chartPrimary: '#A3E635',
    },
  },
  {
    id: 'bronze',
    name: 'Терракота',
    description: 'Тёплая медь и осенний закат',
    swatchLight: '#C2410C',
    swatchDark: '#FB923C',
    light: {
      accent: '#C2410C',
      accentHover: '#9A3412',
      accentFg: '#FFFFFF',
      accentSoft: 'rgba(194, 65, 12, 0.12)',
      accentBorder: 'rgba(194, 65, 12, 0.28)',
      canvas: '#FAF1EC',
      ambient1: 'rgba(251, 146, 60, 0.28)',
      ambient2: 'rgba(248, 113, 113, 0.18)',
      ambient3: 'rgba(254, 215, 170, 0.38)',
      chartPrimary: '#C2410C',
    },
    dark: {
      accent: '#FB923C',
      accentHover: '#FDBA74',
      accentFg: '#2E1003',
      accentSoft: 'rgba(251, 146, 60, 0.18)',
      accentBorder: 'rgba(251, 146, 60, 0.34)',
      canvas: '#130A06',
      ambient1: 'rgba(154, 52, 18, 0.36)',
      ambient2: 'rgba(185, 28, 28, 0.22)',
      ambient3: 'rgba(67, 20, 7, 0.38)',
      chartPrimary: '#FB923C',
    },
  },
  {
    id: 'frost',
    name: 'Арктика',
    description: 'Хрустальный циан и серебро',
    swatchLight: '#0284C7',
    swatchDark: '#67E8F9',
    light: {
      accent: '#0369A1',
      accentHover: '#075985',
      accentFg: '#FFFFFF',
      accentSoft: 'rgba(3, 105, 161, 0.13)',
      accentBorder: 'rgba(3, 105, 161, 0.28)',
      canvas: '#ECF7FA',
      ambient1: 'rgba(103, 232, 249, 0.30)',
      ambient2: 'rgba(125, 211, 252, 0.26)',
      ambient3: 'rgba(207, 250, 254, 0.42)',
      chartPrimary: '#0369A1',
    },
    dark: {
      accent: '#67E8F9',
      accentHover: '#A5F3FC',
      accentFg: '#083344',
      accentSoft: 'rgba(103, 232, 249, 0.18)',
      accentBorder: 'rgba(103, 232, 249, 0.34)',
      canvas: '#051015',
      ambient1: 'rgba(21, 94, 117, 0.38)',
      ambient2: 'rgba(3, 105, 161, 0.26)',
      ambient3: 'rgba(8, 51, 68, 0.40)',
      chartPrimary: '#67E8F9',
    },
  },
];

function normalizeHex(raw: string, fallback = '#0071E3'): string {
  const cleaned = raw.trim().replace(/[^#0-9a-fA-F]/g, '');
  if (/^#[0-9a-fA-F]{6}$/.test(cleaned)) return cleaned.toUpperCase();
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) return `#${cleaned.toUpperCase()}`;
  return fallback;
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const safe = normalizeHex(hex);
  return {
    r: parseInt(safe.slice(1, 3), 16),
    g: parseInt(safe.slice(3, 5), 16),
    b: parseInt(safe.slice(5, 7), 16),
  };
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((x) => x.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

function mixHex(hexA: string, hexB: string, weightB: number): string {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  const t = Math.max(0, Math.min(1, weightB));
  return rgbToHex(a.r + (b.r - a.r) * t, a.g + (b.g - a.g) * t, a.b + (b.b - a.b) * t);
}

function relativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const conv = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * conv(r) + 0.7152 * conv(g) + 0.0722 * conv(b);
}

export function buildCustomThemePalette(custom: CustomThemeDefinition): ThemePaletteDefinition {
  const accentLightBase = normalizeHex(custom.accentHex, '#0071E3');
  const ambientBase = normalizeHex(custom.ambientHex || custom.accentHex, accentLightBase);

  // Ensure accessible readable accent in light mode (darken slightly if overly pastel)
  const lightLum = relativeLuminance(accentLightBase);
  const lightAccent = lightLum > 0.45 ? mixHex(accentLightBase, '#0F172A', 0.35) : accentLightBase;
  const lightHover = mixHex(lightAccent, '#000000', 0.16);
  const lightFg = relativeLuminance(lightAccent) > 0.42 ? '#0F172A' : '#FFFFFF';
  const lightRgb = hexToRgb(lightAccent);
  const ambRgb = hexToRgb(ambientBase);

  // Bright, luminous accent for dark glass mode
  const darkLum = relativeLuminance(accentLightBase);
  const darkAccent = darkLum < 0.28 ? mixHex(accentLightBase, '#FFFFFF', 0.42) : accentLightBase;
  const darkHover = mixHex(darkAccent, '#FFFFFF', 0.22);
  const darkFg = relativeLuminance(darkAccent) > 0.42 ? '#08101C' : '#FFFFFF';
  const darkRgb = hexToRgb(darkAccent);

  return {
    id: custom.id,
    name: custom.name.trim() || 'Своя тема',
    description: 'Пользовательская палитра',
    swatchLight: lightAccent,
    swatchDark: darkAccent,
    isCustom: true,
    light: {
      accent: lightAccent,
      accentHover: lightHover,
      accentFg: lightFg,
      accentSoft: `rgba(${lightRgb.r}, ${lightRgb.g}, ${lightRgb.b}, 0.13)`,
      accentBorder: `rgba(${lightRgb.r}, ${lightRgb.g}, ${lightRgb.b}, 0.30)`,
      canvas: mixHex('#F3F5F8', ambientBase, 0.10),
      ambient1: `rgba(${ambRgb.r}, ${ambRgb.g}, ${ambRgb.b}, 0.30)`,
      ambient2: `rgba(${lightRgb.r}, ${lightRgb.g}, ${lightRgb.b}, 0.22)`,
      ambient3: `rgba(${ambRgb.r}, ${ambRgb.g}, ${ambRgb.b}, 0.18)`,
      chartPrimary: lightAccent,
    },
    dark: {
      accent: darkAccent,
      accentHover: darkHover,
      accentFg: darkFg,
      accentSoft: `rgba(${darkRgb.r}, ${darkRgb.g}, ${darkRgb.b}, 0.18)`,
      accentBorder: `rgba(${darkRgb.r}, ${darkRgb.g}, ${darkRgb.b}, 0.36)`,
      canvas: mixHex('#070A12', ambientBase, 0.08),
      ambient1: `rgba(${ambRgb.r}, ${ambRgb.g}, ${ambRgb.b}, 0.32)`,
      ambient2: `rgba(${darkRgb.r}, ${darkRgb.g}, ${darkRgb.b}, 0.22)`,
      ambient3: `rgba(${ambRgb.r}, ${ambRgb.g}, ${ambRgb.b}, 0.18)`,
      chartPrimary: darkAccent,
    },
  };
}

export function isValidPaletteId(
  value: unknown,
  customThemes: CustomThemeDefinition[] = []
): value is PaletteId {
  if (typeof value !== 'string') return false;
  if (THEME_PALETTES.some((p) => p.id === value)) return true;
  return customThemes.some((c) => c.id === value);
}

export function getAllThemePalettes(
  customThemes: CustomThemeDefinition[] = []
): ThemePaletteDefinition[] {
  return [...THEME_PALETTES, ...customThemes.map(buildCustomThemePalette)];
}

export function getThemePalette(
  id: string | null | undefined,
  customThemes: CustomThemeDefinition[] = []
): ThemePaletteDefinition {
  const all = getAllThemePalettes(customThemes);
  return all.find((p) => p.id === id) ?? THEME_PALETTES[0];
}

export function clampGlassOpacity(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_GLASS_OPACITY;
  return Math.max(MIN_GLASS_OPACITY, Math.min(MAX_GLASS_OPACITY, Math.round(value * 100) / 100));
}

export function getGlassSurfaceCssVars(
  glassOpacity: number,
  isDark: boolean
): Record<string, string> {
  const alpha = clampGlassOpacity(glassOpacity);
  const hoverAlpha = Math.min(0.90, alpha + 0.10);
  const strongAlpha = Math.min(0.94, alpha + 0.16);
  const blurPx = Math.round(22 + (1 - alpha) * 18);

  if (isDark) {
    // Slightly firmer readable scrim on dark glass while preserving crisp specular rim & color refraction
    const darkSurface = Math.min(0.82, alpha + 0.08);
    return {
      '--lg-surface': `rgba(12, 16, 26, ${alpha.toFixed(2)})`,
      '--lg-surface-readable': `rgba(12, 16, 26, ${darkSurface.toFixed(2)})`,
      '--lg-surface-hover': `rgba(22, 30, 46, ${hoverAlpha.toFixed(2)})`,
      '--lg-surface-strong': `rgba(10, 14, 24, ${strongAlpha.toFixed(2)})`,
      '--lg-surface-subtle': `rgba(255, 255, 255, ${(0.065 + alpha * 0.065).toFixed(3)})`,
      '--lg-segment-active': `rgba(255, 255, 255, ${(0.18 + alpha * 0.08).toFixed(2)})`,
      '--lg-backdrop-bright': '0.92',
      '--lg-blur': `${blurPx}px`,
    };
  }

  // Light glass needs crisp bright frost so dark text keeps >= 4.5:1 contrast over vivid streaks
  const lightAlpha = Math.min(0.86, alpha + 0.16);
  const lightReadable = Math.min(0.90, lightAlpha + 0.08);
  const lightHover = Math.min(0.94, lightAlpha + 0.10);
  const lightStrong = Math.min(0.95, lightAlpha + 0.16);
  const lightSubtle = Math.min(0.76, Math.max(0.42, alpha + 0.08));

  return {
    '--lg-surface': `rgba(255, 255, 255, ${lightAlpha.toFixed(2)})`,
    '--lg-surface-readable': `rgba(255, 255, 255, ${lightReadable.toFixed(2)})`,
    '--lg-surface-hover': `rgba(255, 255, 255, ${lightHover.toFixed(2)})`,
    '--lg-surface-strong': `rgba(255, 255, 255, ${lightStrong.toFixed(2)})`,
    '--lg-surface-subtle': `rgba(255, 255, 255, ${lightSubtle.toFixed(2)})`,
    '--lg-segment-active': `rgba(255, 255, 255, ${Math.min(0.98, lightAlpha + 0.28).toFixed(2)})`,
    '--lg-backdrop-bright': '1.06',
    '--lg-blur': `${blurPx}px`,
  };
}

function extractRgbTriplet(color: string, fallback: string): string {
  const m = color.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (m) return `${m[1]}, ${m[2]}, ${m[3]}`;
  return fallback;
}

export function getThemeCssVars(
  id: string,
  isDark: boolean,
  customThemes: CustomThemeDefinition[] = [],
  glassOpacity: number = DEFAULT_GLASS_OPACITY
): Record<string, string> {
  const palette = getThemePalette(id, customThemes);
  const mode = isDark ? palette.dark : palette.light;
  const accentRgb = hexToRgb(mode.accent);
  const chartRgb = hexToRgb(mode.chartPrimary);
  const accentTriplet = `${accentRgb.r}, ${accentRgb.g}, ${accentRgb.b}`;
  const chartTriplet = `${chartRgb.r}, ${chartRgb.g}, ${chartRgb.b}`;
  const ambient1Rgb = extractRgbTriplet(mode.ambient1, accentTriplet);
  const ambient2Rgb = extractRgbTriplet(mode.ambient2, chartTriplet);
  const ambient3Rgb = extractRgbTriplet(mode.ambient3, accentTriplet);

  return {
    '--app-accent': mode.accent,
    '--app-accent-rgb': accentTriplet,
    '--app-chart-rgb': chartTriplet,
    '--app-ambient1-rgb': ambient1Rgb,
    '--app-ambient2-rgb': ambient2Rgb,
    '--app-ambient3-rgb': ambient3Rgb,
    '--app-accent-hover': mode.accentHover,
    '--app-accent-fg': mode.accentFg,
    '--app-accent-soft': mode.accentSoft,
    '--app-accent-border': mode.accentBorder,
    '--app-canvas': mode.canvas,
    '--app-ambient-1': mode.ambient1,
    '--app-ambient-2': mode.ambient2,
    '--app-ambient-3': mode.ambient3,
    '--app-chart-primary': mode.chartPrimary,
    ...getGlassSurfaceCssVars(glassOpacity, isDark),
  };
}
