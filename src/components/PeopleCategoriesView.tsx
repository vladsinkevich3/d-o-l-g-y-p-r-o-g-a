import React, { useMemo, useState } from 'react';
import {
  Check,
  Download,
  Monitor,
  Moon,
  Palette,
  Pencil,
  Plus,
  Share,
  SlidersHorizontal,
  Smartphone,
  Sun,
  Trash2,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { Category, Person } from '../types/debt';
import { generateSafeId } from '../utils/debtMath';
import {
  BACKGROUND_STYLE_OPTIONS,
  BackgroundStyle,
  CustomThemeDefinition,
  DEFAULT_GLASS_OPACITY,
  getAllThemePalettes,
  MAX_GLASS_OPACITY,
  MIN_GLASS_OPACITY,
  PaletteId,
} from '../utils/themePalettes';
import { PILL_SPRING } from '../utils/motionPresets';
import { usePWAInstall } from '../utils/usePWAInstall';
import type { ThemeMode } from '../App';

const CATEGORY_COLORS = [
  '#0284c7',
  '#d97706',
  '#7c3aed',
  '#0d9488',
  '#db2777',
  '#475569',
  '#16a34a',
  '#dc2626',
];

const QUICK_CUSTOM_COLORS = [
  '#0071E3',
  '#0D9488',
  '#7C3AED',
  '#DB2777',
  '#EA580C',
  '#16A34A',
  '#2563EB',
  '#E11D48',
];

export function PeopleCategoriesView({
  people,
  categories,
  paletteId,
  customThemes,
  glassOpacity,
  themeMode,
  isDark,
  onSelectPalette,
  onAddCustomTheme,
  onDeleteCustomTheme,
  onChangeGlassOpacity,
  onSelectThemeMode,
  disableFloating,
  onToggleDisableFloating,
  bgStyle = 'streaks',
  onChangeBgStyle,
  bgBrightness = 1.5,
  onChangeBgBrightness,
  onAddPersonClick,
  onEditPersonClick,
  onDeletePerson,
  onSaveCategory,
  onDeleteCategory,
  onExportExcel,
}: {
  people: Person[];
  categories: Category[];
  paletteId: PaletteId;
  customThemes: CustomThemeDefinition[];
  glassOpacity: number;
  themeMode: ThemeMode;
  isDark: boolean;
  disableFloating?: boolean;
  onToggleDisableFloating?: (enabled: boolean) => void;
  bgStyle?: BackgroundStyle;
  onChangeBgStyle?: (next: BackgroundStyle) => void;
  bgBrightness?: number;
  onChangeBgBrightness?: (next: number) => void;
  onSelectPalette: (id: PaletteId) => void;
  onAddCustomTheme: (theme: CustomThemeDefinition) => void;
  onDeleteCustomTheme: (id: `custom_${string}`) => void;
  onChangeGlassOpacity: (next: number) => void;
  onSelectThemeMode: (mode: ThemeMode) => void;
  onAddPersonClick: () => void;
  onEditPersonClick: (p: Person) => void;
  onDeletePerson: (p: Person) => void;
  onSaveCategory: (c: Category, isNew: boolean) => Promise<void>;
  onDeleteCategory: (c: Category) => Promise<void>;
  onExportExcel?: () => void;
}) {
  const [catName, setCatName] = useState('');
  const [catColor, setCatColor] = useState(CATEGORY_COLORS[0]);
  const [catError, setCatError] = useState('');

  // Custom theme creation form state
  const [showCustomThemeForm, setShowCustomThemeForm] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customAccentHex, setCustomAccentHex] = useState('#0D9488');
  const [customAmbientHex, setCustomAmbientHex] = useState('#38BDF8');
  const [customThemeError, setCustomThemeError] = useState('');

  // PWA install helper
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showInstallGuide, setShowInstallGuide] = useState(false);

  const allPalettes = useMemo(() => getAllThemePalettes(customThemes), [customThemes]);

  const minTransparency = Math.round((1 - MAX_GLASS_OPACITY) * 100); // 15%
  const maxTransparency = Math.round((1 - MIN_GLASS_OPACITY) * 100); // 82%
  const currentTransparency = Math.round((1 - glassOpacity) * 100);

  const handleTransparencySliderChange = (pct: number) => {
    const clampedPct = Math.max(minTransparency, Math.min(maxTransparency, pct));
    const nextOpacity = Math.round((1 - clampedPct / 100) * 100) / 100;
    onChangeGlassOpacity(nextOpacity);
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setCatError('');
    if (!catName.trim()) {
      setCatError('Введите название категории.');
      return;
    }
    await onSaveCategory(
      {
        id: generateSafeId('cat'),
        name: catName.trim(),
        color: catColor,
      },
      true
    );
    setCatName('');
  };

  const handleCreateCustomTheme = (e: React.FormEvent) => {
    e.preventDefault();
    setCustomThemeError('');
    const trimmed = customName.trim();
    if (!trimmed) {
      setCustomThemeError('Введите название вашей темы.');
      return;
    }
    const newTheme: CustomThemeDefinition = {
      id: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: trimmed.slice(0, 28),
      accentHex: customAccentHex,
      ambientHex: customAmbientHex,
    };
    onAddCustomTheme(newTheme);
    setCustomName('');
    setShowCustomThemeForm(false);
  };

  return (
    <div className="space-y-6 sm:space-y-8">
      <div>
        <h1 className="text-xl font-semibold text-slate-900 dark:text-white">Настройки</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
          Прозрачность Liquid Glass, цветовые темы, люди, категории и установка на телефон
        </p>
      </div>

      {/* Appearance, Liquid Glass Transparency & Custom Themes */}
      <section className="glass-panel rounded-2xl sm:rounded-3xl p-4 sm:p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Оформление и цветовая гамма
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Выберите готовую палитру, создайте свою тему и настройте прозрачность стекла
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 glass-track rounded-full self-start sm:self-auto">
            {(
              [
                { id: 'system', label: 'Авто', icon: Monitor },
                { id: 'light', label: 'Светлая', icon: Sun },
                { id: 'dark', label: 'Тёмная', icon: Moon },
              ] as const
            ).map((opt) => {
              const Icon = opt.icon;
              const active = themeMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onSelectThemeMode(opt.id)}
                  className={`min-h-[36px] sm:min-h-0 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-full transition-all whitespace-nowrap ${
                    active
                      ? 'glass-segment-active text-slate-900 dark:text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Liquid Glass Transparency Slider */}
        <div className="p-4 glass-track rounded-2xl space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-accent shrink-0" />
              <label
                htmlFor="glass-transparency-slider"
                className="text-xs font-semibold text-slate-900 dark:text-white"
              >
                Прозрачность Liquid Glass
              </label>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono-num font-semibold text-accent">
                {currentTransparency}%
              </span>
              <div className="inline-flex items-center gap-1">
                {[
                  { label: 'Матовое', opacity: 0.72 },
                  { label: 'Баланс', opacity: DEFAULT_GLASS_OPACITY },
                  { label: 'Кристалл', opacity: 0.24 },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => onChangeGlassOpacity(preset.opacity)}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded-full transition-colors ${
                      Math.abs(glassOpacity - preset.opacity) < 0.04
                        ? 'glass-segment-active text-slate-900 dark:text-white'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <input
            id="glass-transparency-slider"
            type="range"
            min={minTransparency}
            max={maxTransparency}
            step={1}
            value={currentTransparency}
            onChange={(e) => handleTransparencySliderChange(Number(e.target.value))}
            aria-label="Прозрачность Liquid Glass в процентах"
            className="w-full h-2 rounded-full cursor-pointer accent-current text-accent"
            style={{ accentColor: 'var(--app-accent)' }}
          />
          <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
            <span>Плотное стекло ({minTransparency}%)</span>
            <span>Прозрачный воздух ({maxTransparency}%)</span>
          </div>
        </div>

        {/* Interface Stability & Background Customization */}
        <div className="p-4 glass-track rounded-2xl space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="space-y-0.5">
              <span className="text-xs font-semibold text-slate-900 dark:text-white">
                Фиксация интерфейса (убрать плавание)
              </span>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Блокирует сдвиг и плавание элементов при скролле и касании на телефоне
              </p>
            </div>
            <button
              type="button"
              onClick={() => onToggleDisableFloating?.(!disableFloating)}
              aria-pressed={disableFloating}
              className={`min-h-[38px] px-4 py-1.5 text-xs font-medium rounded-full whitespace-nowrap shrink-0 transition-all ${
                disableFloating
                  ? 'glass-segment-active text-slate-900 dark:text-white font-semibold border border-accent'
                  : 'glass-control text-slate-600 dark:text-slate-400'
              }`}
            >
              {disableFloating ? 'Включено' : 'Выключено'}
            </button>
          </div>

          <div className="pt-3 border-t border-slate-900/[0.06] dark:border-white/[0.08] space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <span className="text-xs font-semibold text-slate-900 dark:text-white">
                  Стиль заднего фона
                </span>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {BACKGROUND_STYLE_OPTIONS.find((o) => o.id === bgStyle)?.description}
                </p>
              </div>
              <div
                role="tablist"
                aria-label="Стиль заднего фона"
                className="inline-flex items-center gap-1 p-1 glass-track rounded-full self-start sm:self-auto"
              >
                {BACKGROUND_STYLE_OPTIONS.map((opt) => {
                  const active = bgStyle === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => onChangeBgStyle?.(opt.id)}
                      className={`relative min-h-[36px] sm:min-h-[30px] px-3 py-1 text-xs font-medium rounded-full transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'text-slate-900 dark:text-white font-semibold'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="bg-style-pill"
                          transition={PILL_SPRING}
                          className="absolute inset-0 glass-segment-active rounded-full"
                        />
                      )}
                      <span className="relative z-10">{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-900/[0.06] dark:border-white/[0.08] space-y-2.5">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-900 dark:text-white">
              <span>Яркость заднего фона</span>
              <span className="font-mono-num text-accent">{Math.round(bgBrightness * 100)}%</span>
            </div>
            <input
              type="range"
              min={100}
              max={190}
              step={5}
              value={Math.round(bgBrightness * 100)}
              onChange={(e) => onChangeBgBrightness?.(Number(e.target.value) / 100)}
              aria-label="Яркость заднего фона в процентах"
              className="w-full h-2 rounded-full cursor-pointer accent-current text-accent"
              style={{ accentColor: 'var(--app-accent)' }}
            />
            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
              <span>Мягкий (100%)</span>
              <span>Яркий насыщенный (190%)</span>
            </div>
          </div>
        </div>

        {/* Built-in + Custom Palettes Grid */}
        <div className="space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
            {allPalettes.map((p) => {
              const active = p.id === paletteId;
              const swatch = isDark ? p.swatchDark : p.swatchLight;
              return (
                <div key={p.id} className="relative group">
                  <button
                    type="button"
                    onClick={() => onSelectPalette(p.id as PaletteId)}
                    aria-pressed={active}
                    className={`w-full min-h-[58px] flex items-center justify-between gap-2.5 p-3 rounded-2xl text-left transition-all ${
                      active
                        ? 'glass-segment-active border border-accent text-slate-900 dark:text-white'
                        : 'glass-control text-slate-700 dark:text-slate-200'
                    } ${p.isCustom ? 'pr-9' : ''}`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-5 h-5 rounded-full shrink-0 ring-1 ring-black/10 dark:ring-white/25 shadow-xs"
                        style={{ backgroundColor: swatch }}
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">{p.name}</div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                          {p.description}
                        </div>
                      </div>
                    </div>
                    {active && <Check className="w-3.5 h-3.5 text-accent shrink-0" />}
                  </button>

                  {p.isCustom && (
                    <button
                      type="button"
                      onClick={() => onDeleteCustomTheme(p.id as `custom_${string}`)}
                      aria-label={`Удалить тему ${p.name}`}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-lg transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* Create custom theme button + expandable editor */}
          <div className="pt-1">
            <button
              type="button"
              onClick={() => {
                setShowCustomThemeForm((v) => !v);
                setCustomThemeError('');
              }}
              className="min-h-[38px] sm:min-h-0 inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium glass-control text-slate-800 dark:text-slate-100 rounded-full"
            >
              <Palette className="w-3.5 h-3.5 text-accent" />
              <span>{showCustomThemeForm ? 'Скрыть конструктор темы' : '+ Создать свою тему'}</span>
            </button>
          </div>

          <AnimatePresence initial={false}>
            {showCustomThemeForm && (
              <motion.form
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                onSubmit={handleCreateCustomTheme}
                className="overflow-hidden"
              >
                <div className="p-4 glass-track rounded-2xl space-y-4 mt-2">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label
                        htmlFor="custom-theme-name"
                        className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                      >
                        Название темы
                      </label>
                      <input
                        id="custom-theme-name"
                        type="text"
                        maxLength={28}
                        value={customName}
                        onChange={(e) => setCustomName(e.target.value)}
                        placeholder="Например, Мята или Неон"
                        className="w-full min-h-[40px] sm:min-h-0 px-3 py-1.5 text-sm glass-input rounded-xl text-slate-900 dark:text-white"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="custom-theme-accent"
                        className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                      >
                        Акцентный цвет (кнопки)
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          id="custom-theme-accent"
                          type="color"
                          value={customAccentHex}
                          onChange={(e) => setCustomAccentHex(e.target.value.toUpperCase())}
                          className="w-10 h-10 rounded-xl border border-slate-300/60 dark:border-white/20 bg-transparent cursor-pointer shrink-0 p-0.5"
                        />
                        <input
                          type="text"
                          aria-label="HEX акцентного цвета"
                          value={customAccentHex}
                          onChange={(e) => setCustomAccentHex(e.target.value)}
                          className="flex-1 min-h-[40px] sm:min-h-0 px-3 py-1.5 text-xs font-mono-num glass-input rounded-xl text-slate-900 dark:text-white"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="custom-theme-ambient"
                        className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                      >
                        Оттенок свечения фона
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          id="custom-theme-ambient"
                          type="color"
                          value={customAmbientHex}
                          onChange={(e) => setCustomAmbientHex(e.target.value.toUpperCase())}
                          className="w-10 h-10 rounded-xl border border-slate-300/60 dark:border-white/20 bg-transparent cursor-pointer shrink-0 p-0.5"
                        />
                        <input
                          type="text"
                          aria-label="HEX оттенка свечения"
                          value={customAmbientHex}
                          onChange={(e) => setCustomAmbientHex(e.target.value)}
                          className="flex-1 min-h-[40px] sm:min-h-0 px-3 py-1.5 text-xs font-mono-num glass-input rounded-xl text-slate-900 dark:text-white"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 mr-1">
                        Палитра акцента:
                      </span>
                      {QUICK_CUSTOM_COLORS.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => setCustomAccentHex(hex)}
                          aria-label={`Выбрать акцент ${hex}`}
                          className={`w-5 h-5 rounded-full transition-transform ${
                            customAccentHex.toUpperCase() === hex
                              ? 'ring-2 ring-offset-2 ring-slate-900 dark:ring-white dark:ring-offset-slate-900 scale-110'
                              : ''
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>

                    <button
                      type="submit"
                      className="min-h-[40px] sm:min-h-0 inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium glass-accent-btn rounded-full whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Сохранить и применить тему</span>
                    </button>
                  </div>

                  {customThemeError && (
                    <p className="text-xs text-rose-600 dark:text-rose-400">{customThemeError}</p>
                  )}
                </div>
              </motion.form>
            )}
          </AnimatePresence>
        </div>

        {/* Home-screen Mini Icon Preview & PWA Install Sub-row */}
        <div className="pt-4 border-t border-slate-900/[0.06] dark:border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="./apple-touch-icon.png"
              alt="Иконка приложения Долгомер на экране телефона"
              width={48}
              height={48}
              className="w-12 h-12 rounded-[13px] shadow-md ring-1 ring-black/10 dark:ring-white/20 shrink-0"
            />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-900 dark:text-white">
                Иконка для главного экрана телефона
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {isInstalled
                  ? 'Приложение установлено на устройство с фирменной иконкой Liquid Glass'
                  : 'Добавьте «Долгомер» на экран «Домой» iPhone или Android для запуска в 1 тап'}
              </div>
            </div>
          </div>

          {!isInstalled && (
            <div className="flex items-center gap-2 shrink-0">
              {isInstallable ? (
                <button
                  type="button"
                  onClick={() => void install()}
                  className="min-h-[40px] sm:min-h-0 inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium glass-accent-btn rounded-full whitespace-nowrap"
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>Добавить на экран</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowInstallGuide((v) => !v)}
                  className="min-h-[40px] sm:min-h-0 inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium glass-control text-slate-800 dark:text-slate-100 rounded-full whitespace-nowrap"
                >
                  <Share className="w-3.5 h-3.5" />
                  <span>{isIOS ? 'Как добавить на iPhone' : 'На главный экран'}</span>
                </button>
              )}
            </div>
          )}
        </div>

        <AnimatePresence initial={false}>
          {showInstallGuide && !isInstalled && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <div className="p-3.5 glass-track rounded-2xl text-xs text-slate-700 dark:text-slate-300 space-y-1">
                {isIOS ? (
                  <>
                    <div className="font-semibold text-slate-900 dark:text-white">
                      Установка на iPhone / iPad (Safari):
                    </div>
                    <p>
                      1. Нажмите кнопку <span className="font-semibold">Поделиться</span> (квадрат со стрелкой вверх) на нижней панели Safari.
                    </p>
                    <p>
                      2. Выберите <span className="font-semibold">«На экран Домой»</span> → нажмите <span className="font-semibold">«Добавить»</span>.
                    </p>
                    <p className="text-slate-500 dark:text-slate-400">
                      Если на уже добавленной иконке сверху осталась светлая полоса, удалите старый ярлык и добавьте его заново.
                    </p>
                  </>
                ) : (
                  <>
                    <div className="font-semibold text-slate-900 dark:text-white">
                      Добавление на экран телефона (Android / Chrome):
                    </div>
                    <p>
                      Откройте меню браузера (⋮) и выберите <span className="font-semibold">«Добавить на главный экран»</span> или <span className="font-semibold">«Установить приложение»</span>.
                    </p>
                  </>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {/* Excel Backup & Export section */}
      {onExportExcel && (
        <section className="glass-panel rounded-2xl sm:rounded-3xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Download className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Экспорт данных в Excel
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Выгрузить все операции, людей, категории и график возвратов в файл .xlsx
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onExportExcel}
            className="min-h-[40px] sm:min-h-0 inline-flex items-center justify-center gap-2 px-5 py-2 text-xs font-medium glass-accent-btn rounded-full whitespace-nowrap self-start sm:self-auto"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Скачать таблицу Excel</span>
          </button>
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* People Section */}
        <section className="glass-panel rounded-2xl sm:rounded-3xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-900/[0.06] dark:border-white/[0.08] flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Список людей ({people.length})
            </h2>
            <button
              type="button"
              onClick={onAddPersonClick}
              className="min-h-[40px] sm:min-h-0 inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium glass-accent-btn rounded-full whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Добавить человека</span>
            </button>
          </div>

          {people.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              Контактов пока нет.
            </div>
          ) : (
            <div className="glass-divider">
              {people.map((person) => (
                <div
                  key={person.id}
                  className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 glass-row-hover transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 dark:text-white truncate">
                      {person.name}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      <span className="font-mono-num">
                        {person.telegram || 'Telegram не указан'}
                      </span>
                      {person.phone ? ` · ${person.phone}` : ''}
                      {person.note ? ` · ${person.note}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onEditPersonClick(person)}
                      aria-label={`Редактировать ${person.name}`}
                      className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 flex items-center justify-center p-1.5 text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-xl"
                    >
                      <Pencil className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeletePerson(person)}
                      aria-label={`Удалить ${person.name}`}
                      className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 flex items-center justify-center p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-xl"
                    >
                      <Trash2 className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Categories Section */}
        <section className="glass-panel rounded-2xl sm:rounded-3xl overflow-hidden">
          <div className="px-4 sm:px-5 py-4 border-b border-slate-900/[0.06] dark:border-white/[0.08]">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Категории долгов ({categories.length})
            </h2>
          </div>

          <form
            onSubmit={handleAddCategory}
            className="p-4 border-b border-slate-900/[0.06] dark:border-white/[0.08] space-y-3"
          >
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                aria-label="Название новой категории"
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="Новая категория (например, Кофе)"
                className="flex-1 min-h-[44px] sm:min-h-0 px-3 py-2 text-sm glass-input rounded-xl text-slate-900 dark:text-white"
              />
              <button
                type="submit"
                className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium glass-accent-btn rounded-full whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Добавить категорию</span>
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate-500 dark:text-slate-400">Цвет:</span>
              {CATEGORY_COLORS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setCatColor(hex)}
                  aria-label={`Выбрать цвет ${hex}`}
                  className={`w-6 h-6 sm:w-5 sm:h-5 rounded-full transition-transform ${
                    catColor === hex
                      ? 'ring-2 ring-offset-2 ring-slate-900 dark:ring-white dark:ring-offset-slate-900 scale-110'
                      : ''
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
            {catError && <p className="text-xs text-rose-600 dark:text-rose-400">{catError}</p>}
          </form>

          <div className="glass-divider">
            {categories.map((cat) => (
              <div
                key={cat.id}
                className="px-4 sm:px-5 py-3 flex items-center justify-between gap-3 glass-row-hover transition-colors"
              >
                <div className="flex items-center gap-2.5 text-sm font-medium text-slate-900 dark:text-white">
                  <span
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{ backgroundColor: cat.color }}
                    aria-hidden="true"
                  />
                  <span>{cat.name}</span>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteCategory(cat)}
                  aria-label={`Удалить категорию ${cat.name}`}
                  className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 flex items-center justify-center p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-xl"
                >
                  <Trash2 className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
