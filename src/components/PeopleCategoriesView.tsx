import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  Coins,
  Monitor,
  Moon,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Share,
  Smartphone,
  Sun,
  Trash2,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { Category, CurrencyCode, Person } from '../types/debt';
import { generateSafeId } from '../utils/debtMath';
import {
  computePairRateValue,
  CustomCryptoItem,
  CustomFiatRow,
  EXTENDED_FIAT_DEFAULTS_TO_USD,
  KNOWN_CRYPTO_CATALOG,
  KNOWN_FIAT_CATALOG,
  RateAnchorCode,
  RateDirectionMode,
  roundRate,
} from '../utils/exchangeRates';
import { PaletteId, THEME_PALETTES } from '../utils/themePalettes';
import { usePWAInstall } from '../utils/usePWAInstall';
import { ClearableDecimalInput } from './ClearableDecimalInput';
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

export function PeopleCategoriesView({
  people,
  categories,
  baseCurrency,
  extendedFiatRates,
  cryptoRates,
  customFiatRows,
  customCryptoItems,
  rateAnchor,
  rateDirection,
  autoUpdateRates,
  ratesUpdatedAt,
  ratesSource,
  ratesRefreshing,
  ratesError,
  paletteId,
  themeMode,
  isDark,
  onSelectPalette,
  onSelectThemeMode,
  onToggleAutoUpdateRates,
  onRefreshRates,
  onAddPersonClick,
  onEditPersonClick,
  onDeletePerson,
  onSaveCategory,
  onDeleteCategory,
  onChangeRateAnchor,
  onChangeRateDirection,
  onEditFiatPairRate,
  onAddFiatRow,
  onRemoveFiatRow,
  onResetFiatRows,
  onUpdateCryptoRate,
  onAddCryptoItem,
  onRemoveCryptoItem,
  onResetCryptoItems,
}: {
  people: Person[];
  categories: Category[];
  baseCurrency: CurrencyCode;
  extendedFiatRates: Record<string, number>;
  cryptoRates: Record<string, number>;
  customFiatRows: CustomFiatRow[];
  customCryptoItems: CustomCryptoItem[];
  rateAnchor: RateAnchorCode;
  rateDirection: RateDirectionMode;
  autoUpdateRates: boolean;
  ratesUpdatedAt: string;
  ratesSource: string;
  ratesRefreshing: boolean;
  ratesError: string;
  paletteId: PaletteId;
  themeMode: ThemeMode;
  isDark: boolean;
  onSelectPalette: (id: PaletteId) => void;
  onSelectThemeMode: (mode: ThemeMode) => void;
  onToggleAutoUpdateRates: (next: boolean) => void;
  onRefreshRates: () => Promise<void>;
  onAddPersonClick: () => void;
  onEditPersonClick: (p: Person) => void;
  onDeletePerson: (p: Person) => void;
  onSaveCategory: (c: Category, isNew: boolean) => Promise<void>;
  onDeleteCategory: (c: Category) => Promise<void>;
  onChangeRateAnchor: (anchor: RateAnchorCode) => void;
  onChangeRateDirection: (dir: RateDirectionMode) => void;
  onEditFiatPairRate: (pairCode: string, nextValue: number) => void;
  onAddFiatRow: (row: CustomFiatRow, initialUsdRate?: number) => void;
  onRemoveFiatRow: (id: string) => void;
  onResetFiatRows: () => void;
  onUpdateCryptoRate: (symbol: string, usdPrice: number) => void;
  onAddCryptoItem: (item: CustomCryptoItem, initialUsdPrice?: number) => void;
  onRemoveCryptoItem: (id: string) => void;
  onResetCryptoItems: () => void;
}) {
  const [catName, setCatName] = useState('');
  const [catColor, setCatColor] = useState(CATEGORY_COLORS[0]);
  const [catError, setCatError] = useState('');

  // Custom fiat row creation state
  const [showAddFiat, setShowAddFiat] = useState(false);
  const [newFiatCode, setNewFiatCode] = useState('');
  const [newFiatName, setNewFiatName] = useState('');
  const [fiatFormError, setFiatFormError] = useState('');

  // Custom crypto creation state
  const [showAddCrypto, setShowAddCrypto] = useState(false);
  const [newCryptoSymbol, setNewCryptoSymbol] = useState('');
  const [newCryptoName, setNewCryptoName] = useState('');
  const [cryptoFormError, setCryptoFormError] = useState('');

  // PWA install helper
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showInstallGuide, setShowInstallGuide] = useState(false);

  const visibleFiatRows = useMemo(
    () => customFiatRows.filter((row) => row.code !== rateAnchor),
    [customFiatRows, rateAnchor]
  );

  const availableFiatCatalog = useMemo(
    () =>
      KNOWN_FIAT_CATALOG.filter(
        (item) => !customFiatRows.some((r) => r.code.toUpperCase() === item.code.toUpperCase())
      ),
    [customFiatRows]
  );

  const availableCryptoCatalog = useMemo(
    () =>
      KNOWN_CRYPTO_CATALOG.filter(
        (item) =>
          !customCryptoItems.some((c) => c.symbol.toUpperCase() === item.symbol.toUpperCase())
      ),
    [customCryptoItems]
  );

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

  const handleCreateFiatRow = (e: React.FormEvent) => {
    e.preventDefault();
    setFiatFormError('');
    const cleanCode = newFiatCode.trim().toUpperCase().replace(/[^A-Z]/g, '');
    if (cleanCode.length < 2 || cleanCode.length > 5) {
      setFiatFormError('Введите код валюты из 2–5 латинских букв (например, TRY).');
      return;
    }
    if (customFiatRows.some((r) => r.code === cleanCode)) {
      setFiatFormError(`Валюта ${cleanCode} уже есть в вашей таблице.`);
      return;
    }
    const catalogMatch = KNOWN_FIAT_CATALOG.find((c) => c.code === cleanCode);
    const name = newFiatName.trim() || catalogMatch?.name || cleanCode;
    const defaultUsd = extendedFiatRates[cleanCode] ?? EXTENDED_FIAT_DEFAULTS_TO_USD[cleanCode] ?? 1;
    onAddFiatRow({ id: generateSafeId('fiat'), code: cleanCode, name }, defaultUsd);
    setNewFiatCode('');
    setNewFiatName('');
    setShowAddFiat(false);
  };

  const handleCreateCryptoItem = (e: React.FormEvent) => {
    e.preventDefault();
    setCryptoFormError('');
    const cleanSym = newCryptoSymbol.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (cleanSym.length < 2 || cleanSym.length > 8) {
      setCryptoFormError('Введите тикер монеты (например, NOT или AVAX).');
      return;
    }
    if (customCryptoItems.some((c) => c.symbol === cleanSym)) {
      setCryptoFormError(`Монета ${cleanSym} уже добавлена.`);
      return;
    }
    const catalogMatch = KNOWN_CRYPTO_CATALOG.find((c) => c.symbol === cleanSym);
    const name = newCryptoName.trim() || catalogMatch?.name || cleanSym;
    onAddCryptoItem({ id: generateSafeId('cr'), symbol: cleanSym, name });
    setNewCryptoSymbol('');
    setNewCryptoName('');
    setShowAddCrypto(false);
  };

  const baseUsdValue = extendedFiatRates[baseCurrency] || 1;

  return (
    <div className="space-y-6 sm:space-y-8">
      <div>
        <h1 className="text-xl font-semibold text-slate-900 dark:text-white">
          Люди, курсы и оформление
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
          Контакты, категории, настраиваемая таблица валют, криптовалюты и палитра Liquid Glass
        </p>
      </div>

      {/* Appearance, Color Palette & Home Screen Icon */}
      <section className="glass-panel rounded-2xl sm:rounded-3xl p-4 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Оформление и цветовая гамма
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Выберите акцентную палитру и режим темы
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

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {THEME_PALETTES.map((p) => {
            const active = p.id === paletteId;
            const swatch = isDark ? p.swatchDark : p.swatchLight;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectPalette(p.id)}
                aria-pressed={active}
                className={`min-h-[56px] flex items-center justify-between gap-2.5 p-3 rounded-2xl text-left transition-all ${
                  active
                    ? 'glass-segment-active border border-accent text-slate-900 dark:text-white'
                    : 'glass-control text-slate-700 dark:text-slate-200'
                }`}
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
            );
          })}
        </div>

        {/* Home-screen Mini Icon Preview & PWA Install Sub-row */}
        <div className="pt-4 border-t border-slate-900/[0.06] dark:border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="./apple-touch-icon.png"
              alt="Иконка приложения Баланс на экране телефона"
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
                  : 'Добавьте «Баланс» на экран «Домой» iPhone или Android для запуска в 1 тап'}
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

      {/* Customizable Exchange Rates Table */}
      <section className="glass-panel rounded-2xl sm:rounded-3xl p-4 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Таблица курсов валют
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {ratesUpdatedAt
                ? `Обновлено: ${new Date(ratesUpdatedAt).toLocaleString('ru-RU')}${ratesSource ? ` · ${ratesSource}` : ''}`
                : 'Настройте свою таблицу курсов и переключайте направление пересчёта'}
            </p>
            {ratesError && (
              <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">{ratesError}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <label className="min-h-[40px] sm:min-h-0 inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-medium glass-control rounded-full text-slate-700 dark:text-slate-200 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={autoUpdateRates}
                onChange={(e) => onToggleAutoUpdateRates(e.target.checked)}
                className="w-3.5 h-3.5 accent-current text-accent"
              />
              <span>Автообновление</span>
            </label>
            <button
              type="button"
              disabled={ratesRefreshing}
              onClick={() => void onRefreshRates()}
              className="min-h-[40px] sm:min-h-0 inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium glass-accent-btn rounded-full disabled:opacity-60 whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${ratesRefreshing ? 'animate-spin' : ''}`} />
              <span>{ratesRefreshing ? 'Обновление...' : 'Обновить курсы'}</span>
            </button>
          </div>
        </div>

        {/* Anchor currency + Direction toggles */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 glass-track rounded-2xl">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300 px-1">
              База таблицы:
            </span>
            <div className="inline-flex items-center gap-1 p-0.5 glass-track rounded-full">
              {(['BYN', 'RUB', 'USD'] as RateAnchorCode[]).map((anchor) => {
                const active = rateAnchor === anchor;
                return (
                  <button
                    key={anchor}
                    type="button"
                    onClick={() => onChangeRateAnchor(anchor)}
                    aria-pressed={active}
                    className={`min-h-[34px] sm:min-h-0 px-3 py-1 text-xs font-mono-num font-medium rounded-full transition-all ${
                      active
                        ? 'glass-segment-active text-slate-900 dark:text-white'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {anchor}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="inline-flex items-center gap-1 p-0.5 glass-track rounded-full self-start sm:self-auto">
            <button
              type="button"
              onClick={() => onChangeRateDirection('to_ref')}
              aria-pressed={rateDirection === 'to_ref'}
              className={`min-h-[34px] sm:min-h-0 inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded-full transition-all whitespace-nowrap ${
                rateDirection === 'to_ref'
                  ? 'glass-segment-active text-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <ArrowLeftRight className="w-3 h-3" />
              <span>Валюты → {rateAnchor}</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeRateDirection('from_ref')}
              aria-pressed={rateDirection === 'from_ref'}
              className={`min-h-[34px] sm:min-h-0 inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded-full transition-all whitespace-nowrap ${
                rateDirection === 'from_ref'
                  ? 'glass-segment-active text-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <span>{rateAnchor} → к валютам</span>
            </button>
          </div>
        </div>

        {/* Customizable fiat rows grid */}
        {visibleFiatRows.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400 glass-track rounded-2xl">
            Нет добавленных валют для сравнения с {rateAnchor}. Нажмите «+ Добавить валюту» ниже.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {visibleFiatRows.map((row) => {
              const pairValue = computePairRateValue(
                row.code,
                rateAnchor,
                rateDirection,
                extendedFiatRates
              );
              const labelText =
                rateDirection === 'to_ref'
                  ? `1 ${row.code} → ${rateAnchor}`
                  : `1 ${rateAnchor} → ${row.code}`;

              // Helpful x100 hint for small-unit currencies like RUB or KZT
              const showHundredHint =
                pairValue > 0 && (pairValue < 0.08 || (row.code === 'RUB' && rateDirection === 'to_ref'));

              return (
                <div
                  key={row.id}
                  className="p-3.5 glass-control rounded-2xl space-y-2 transition-all"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <label
                        htmlFor={`fiat-rate-${row.code}`}
                        className="block text-xs font-semibold font-mono-num text-slate-900 dark:text-white"
                      >
                        {labelText}
                      </label>
                      <span className="block text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {row.name}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveFiatRow(row.id)}
                      aria-label={`Удалить валюту ${row.code}`}
                      className="p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-lg transition-colors shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <ClearableDecimalInput
                    id={`fiat-rate-${row.code}`}
                    ariaLabel={labelText}
                    value={pairValue}
                    placeholder="0.00"
                    onCommit={(val) => onEditFiatPairRate(row.code, val)}
                    className="min-h-[40px] sm:min-h-0 px-3 py-1.5 text-sm font-mono-num glass-input rounded-xl text-slate-900 dark:text-white"
                  />

                  {showHundredHint && (
                    <div className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400">
                      100 {rateDirection === 'to_ref' ? row.code : rateAnchor} ≈{' '}
                      {roundRate(pairValue * 100)}{' '}
                      {rateDirection === 'to_ref' ? rateAnchor : row.code}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Add fiat currency + reset toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={() => {
              setShowAddFiat((v) => !v);
              setFiatFormError('');
            }}
            className="min-h-[38px] sm:min-h-0 inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium glass-control text-slate-800 dark:text-slate-100 rounded-full"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{showAddFiat ? 'Скрыть форму' : 'Добавить валюту'}</span>
          </button>

          <button
            type="button"
            onClick={onResetFiatRows}
            className="min-h-[38px] sm:min-h-0 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white rounded-full transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Сбросить стандартные</span>
          </button>
        </div>

        <AnimatePresence initial={false}>
          {showAddFiat && (
            <motion.form
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              onSubmit={handleCreateFiatRow}
              className="overflow-hidden"
            >
              <div className="p-3.5 glass-track rounded-2xl space-y-3">
                {availableFiatCatalog.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 mr-1">
                      Быстрый выбор:
                    </span>
                    {availableFiatCatalog.slice(0, 8).map((item) => (
                      <button
                        key={item.code}
                        type="button"
                        onClick={() => {
                          onAddFiatRow(
                            { id: generateSafeId('fiat'), code: item.code, name: item.name },
                            extendedFiatRates[item.code] ?? EXTENDED_FIAT_DEFAULTS_TO_USD[item.code] ?? 1
                          );
                          setShowAddFiat(false);
                        }}
                        className="px-2.5 py-1 text-xs font-mono-num glass-control rounded-full text-slate-800 dark:text-slate-100 hover:border-accent"
                      >
                        + {item.code}
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    maxLength={5}
                    aria-label="Код новой валюты"
                    value={newFiatCode}
                    onChange={(e) => setNewFiatCode(e.target.value.toUpperCase())}
                    placeholder="Код (например, TRY)"
                    className="sm:w-40 min-h-[40px] sm:min-h-0 px-3 py-1.5 text-sm font-mono-num glass-input rounded-xl text-slate-900 dark:text-white"
                  />
                  <input
                    type="text"
                    maxLength={40}
                    aria-label="Название новой валюты"
                    value={newFiatName}
                    onChange={(e) => setNewFiatName(e.target.value)}
                    placeholder="Название (необязательно)"
                    className="flex-1 min-h-[40px] sm:min-h-0 px-3 py-1.5 text-sm glass-input rounded-xl text-slate-900 dark:text-white"
                  />
                  <button
                    type="submit"
                    className="min-h-[40px] sm:min-h-0 px-4 py-1.5 text-xs font-medium glass-accent-btn rounded-full whitespace-nowrap"
                  >
                    Добавить в таблицу
                  </button>
                </div>
                {fiatFormError && (
                  <p className="text-xs text-rose-600 dark:text-rose-400">{fiatFormError}</p>
                )}
              </div>
            </motion.form>
          )}
        </AnimatePresence>
      </section>

      {/* Customizable Cryptocurrencies to USD Table */}
      <section className="glass-panel rounded-2xl sm:rounded-3xl p-4 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-accent-soft flex items-center justify-center text-accent shrink-0">
              <Coins className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Криптовалюты к доллару ($ USD)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Курсы к 1 USD с автообновлением и возможностью добавлять любые монеты
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setShowAddCrypto((v) => !v);
                setCryptoFormError('');
              }}
              className="min-h-[38px] sm:min-h-0 inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium glass-control text-slate-800 dark:text-slate-100 rounded-full"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{showAddCrypto ? 'Скрыть' : 'Добавить монету'}</span>
            </button>
            <button
              type="button"
              onClick={onResetCryptoItems}
              aria-label="Сбросить список криптовалют"
              className="min-h-[38px] sm:min-h-0 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white rounded-full transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Сбросить</span>
            </button>
          </div>
        </div>

        <AnimatePresence initial={false}>
          {showAddCrypto && (
            <motion.form
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              onSubmit={handleCreateCryptoItem}
              className="overflow-hidden"
            >
              <div className="p-3.5 glass-track rounded-2xl space-y-3">
                {availableCryptoCatalog.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 mr-1">
                      Популярные:
                    </span>
                    {availableCryptoCatalog.map((item) => (
                      <button
                        key={item.symbol}
                        type="button"
                        onClick={() => {
                          onAddCryptoItem({
                            id: generateSafeId('cr'),
                            symbol: item.symbol,
                            name: item.name,
                          });
                          setShowAddCrypto(false);
                        }}
                        className="px-2.5 py-1 text-xs font-mono-num glass-control rounded-full text-slate-800 dark:text-slate-100 hover:border-accent"
                      >
                        + {item.symbol}
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    maxLength={8}
                    aria-label="Тикер монеты"
                    value={newCryptoSymbol}
                    onChange={(e) => setNewCryptoSymbol(e.target.value.toUpperCase())}
                    placeholder="Тикер (например, NOT)"
                    className="sm:w-40 min-h-[40px] sm:min-h-0 px-3 py-1.5 text-sm font-mono-num glass-input rounded-xl text-slate-900 dark:text-white"
                  />
                  <input
                    type="text"
                    maxLength={40}
                    aria-label="Название монеты"
                    value={newCryptoName}
                    onChange={(e) => setNewCryptoName(e.target.value)}
                    placeholder="Название (необязательно)"
                    className="flex-1 min-h-[40px] sm:min-h-0 px-3 py-1.5 text-sm glass-input rounded-xl text-slate-900 dark:text-white"
                  />
                  <button
                    type="submit"
                    className="min-h-[40px] sm:min-h-0 px-4 py-1.5 text-xs font-medium glass-accent-btn rounded-full whitespace-nowrap"
                  >
                    Добавить монету
                  </button>
                </div>
                {cryptoFormError && (
                  <p className="text-xs text-rose-600 dark:text-rose-400">{cryptoFormError}</p>
                )}
              </div>
            </motion.form>
          )}
        </AnimatePresence>

        {customCryptoItems.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400 glass-track rounded-2xl">
            Список криптовалют пуст. Нажмите «Добавить монету» выше.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {customCryptoItems.map((coin) => {
              const priceUsd = cryptoRates[coin.symbol] ?? 0;
              const inBaseCurrency =
                priceUsd > 0 && baseCurrency !== 'USD' && baseUsdValue > 0
                  ? roundRate(priceUsd / baseUsdValue)
                  : null;
              return (
                <div key={coin.id} className="p-3.5 glass-control rounded-2xl space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <label
                        htmlFor={`crypto-rate-${coin.symbol}`}
                        className="block text-xs font-semibold font-mono-num text-slate-900 dark:text-white"
                      >
                        1 {coin.symbol} → USD
                      </label>
                      <span className="block text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {coin.name}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveCryptoItem(coin.id)}
                      aria-label={`Удалить монету ${coin.symbol}`}
                      className="p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-lg transition-colors shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <ClearableDecimalInput
                    id={`crypto-rate-${coin.symbol}`}
                    ariaLabel={`1 ${coin.symbol} в USD`}
                    value={priceUsd}
                    placeholder="0.00"
                    onCommit={(val) => onUpdateCryptoRate(coin.symbol, val)}
                    className="min-h-[40px] sm:min-h-0 px-3 py-1.5 text-sm font-mono-num glass-input rounded-xl text-slate-900 dark:text-white"
                  />

                  {inBaseCurrency !== null && (
                    <div className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400 truncate">
                      ≈ {inBaseCurrency.toLocaleString('ru-RU', { maximumFractionDigits: 2 })}{' '}
                      {baseCurrency}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
