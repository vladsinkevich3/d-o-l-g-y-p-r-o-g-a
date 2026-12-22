import React, { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  BarChart3,
  CalendarClock,
  Check,
  Cloud,
  CloudOff,
  Coins,
  LayoutDashboard,
  LogIn,
  LogOut,
  Plus,
  ReceiptText,
  RefreshCw,
  Settings,
  Users,
  WifiOff,
} from 'lucide-react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { OverviewView } from './components/OverviewView';
import { RatesView } from './components/RatesView';
import { RatesPanelProps } from './components/RatesPanel';
import { TransactionsView } from './components/TransactionsView';
import { SchedulesView } from './components/SchedulesView';
import { SummaryAnalyticsView } from './components/SummaryAnalyticsView';
import { PeopleCategoriesView } from './components/PeopleCategoriesView';
import {
  QuickPersonModal,
  ReceiptPreviewModal,
  ReminderModal,
  TransactionModal,
} from './components/Modals';
import { auth, googleProvider } from './lib/firebase';
import {
  checkCloudHasData,
  cloudCompleteScheduleWithTx,
  cloudDeleteCategory,
  cloudDeletePerson,
  cloudDeleteSchedule,
  cloudDeleteTransaction,
  cloudFetchReceipt,
  cloudHasPdfTransactions,
  cloudSaveBulkTransactions,
  cloudSaveSchedule,
  cloudSaveTransaction,
  cloudSyncMissingRecords,
  cloudUpsertCategory,
  cloudUpsertPerson,
  ensureUserProfile,
  subscribeUserCollections,
  updateUserBaseCurrency,
} from './lib/firestoreSync';
import {
  Category,
  CURRENCIES,
  CurrencyCode,
  DebtTransaction,
  ExchangeRates,
  Person,
  PersonBalanceSummary,
  ReceiptRecord,
  RepaymentSchedule,
  TransactionType,
} from './types/debt';
import {
  computePeriodSummary,
  computePersonBalances,
  DEFAULT_EXCHANGE_RATES_TO_USD,
  generateSafeId,
} from './utils/debtMath';
import { exportLedgerToExcel } from './utils/excelExport';
import {
  applyEditedPairRateValue,
  CustomCryptoItem,
  CustomFiatRow,
  DEFAULT_CRYPTO_ITEMS,
  DEFAULT_CRYPTO_USD_PRICES,
  DEFAULT_CUSTOM_FIAT_ROWS,
  EXTENDED_FIAT_DEFAULTS_TO_USD,
  extractCoreExchangeRates,
  fetchLatestExchangeRates,
  RateAnchorCode,
  RateDirectionMode,
  roundRate,
} from './utils/exchangeRates';
import {
  BackgroundStyle,
  clampGlassOpacity,
  CustomThemeDefinition,
  DEFAULT_GLASS_OPACITY,
  getAllThemePalettes,
  getThemeCssVars,
  getThemePalette,
  isValidBackgroundStyle,
  isValidPaletteId,
  PaletteId,
} from './utils/themePalettes';
import { PILL_SPRING, VIEW_TRANSITION } from './utils/motionPresets';
import {
  getSeedCategories,
  getSeedPeople,
  getSeedSchedules,
  getSeedTransactions,
} from './utils/seedData';
import { useOnlineStatus } from './utils/usePWAInstall';

export type ThemeMode = 'system' | 'light' | 'dark';
type TabId = 'overview' | 'transactions' | 'schedules' | 'summary' | 'rates' | 'people';

const LS_KEYS = {
  people: 'balans_people_v2',
  categories: 'balans_categories_v2',
  transactions: 'balans_transactions_v2',
  schedules: 'balans_schedules_v2',
  receipts: 'balans_receipts_v2',
  themeMode: 'balans_theme_mode_v2',
  paletteId: 'balans_palette_v2',
  customThemes: 'balans_custom_themes_v3',
  glassOpacity: 'balans_glass_opacity_v3',
  baseCurrency: 'balans_base_currency_v2',
  rates: 'balans_rates_v2',
  extendedFiatRates: 'balans_ext_fiat_rates_v3',
  cryptoRates: 'balans_crypto_rates_v3',
  customFiatRows: 'balans_custom_fiat_rows_v3',
  customCryptoItems: 'balans_custom_crypto_v3',
  rateAnchor: 'balans_rate_anchor_v3',
  rateDirection: 'balans_rate_direction_v3',
  autoUpdateRates: 'balans_auto_rates_v2',
  ratesUpdatedAt: 'balans_rates_updated_at_v2',
  ratesSource: 'balans_rates_source_v2',
};

function readStorage<T>(key: string, fallback: () => T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback();
    return JSON.parse(raw) as T;
  } catch {
    return fallback();
  }
}

function getSystemDark(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function sanitizeBaseCurrency(val: unknown): CurrencyCode {
  if (typeof val === 'string' && CURRENCIES.some((c) => c.code === val)) {
    return val as CurrencyCode;
  }
  return 'BYN';
}

function mergeUniqueById<T extends { id: string }>(primary: T[], secondary: T[]): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const item of primary) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      out.push(item);
    }
  }
  for (const item of secondary) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      out.push(item);
    }
  }
  return out;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('overview');
  const [themeMode, setThemeMode] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem(LS_KEYS.themeMode);
      if (saved === 'system' || saved === 'light' || saved === 'dark') return saved;
      return 'system';
    } catch {
      return 'system';
    }
  });
  const [customThemes, setCustomThemes] = useState<CustomThemeDefinition[]>(() =>
    readStorage<CustomThemeDefinition[]>(LS_KEYS.customThemes, () => [])
  );
  const [disableFloating, setDisableFloating] = useState<boolean>(() =>
    readStorage<boolean>('balans_disable_floating_v1', () => true)
  );
  const [bgStyle, setBgStyle] = useState<BackgroundStyle>(() => {
    const saved = readStorage<unknown>('balans_bg_style_v1', () => 'streaks');
    return isValidBackgroundStyle(saved) ? saved : 'streaks';
  });
  const [bgBrightness, setBgBrightness] = useState<number>(() =>
    readStorage<number>('balans_bg_brightness_v1', () => 1.5)
  );

  useEffect(() => {
    try {
      localStorage.setItem('balans_disable_floating_v1', JSON.stringify(disableFloating));
      localStorage.setItem('balans_bg_style_v1', JSON.stringify(bgStyle));
      localStorage.setItem('balans_bg_brightness_v1', JSON.stringify(bgBrightness));
    } catch {}
  }, [disableFloating, bgStyle, bgBrightness]);

  const [glassOpacity, setGlassOpacity] = useState<number>(() =>
    clampGlassOpacity(readStorage<number>(LS_KEYS.glassOpacity, () => DEFAULT_GLASS_OPACITY))
  );
  const [paletteId, setPaletteId] = useState<PaletteId>(() => {
    try {
      const storedCustom = readStorage<CustomThemeDefinition[]>(LS_KEYS.customThemes, () => []);
      const saved = localStorage.getItem(LS_KEYS.paletteId);
      if (isValidPaletteId(saved, storedCustom)) return saved;
      return 'ocean';
    } catch {
      return 'ocean';
    }
  });
  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(getSystemDark);
  const isOnline = useOnlineStatus();

  const isDark = themeMode === 'dark' || (themeMode === 'system' && systemPrefersDark);
  const allPalettes = useMemo(() => getAllThemePalettes(customThemes), [customThemes]);
  const activePalette = useMemo(
    () => getThemePalette(paletteId, customThemes),
    [paletteId, customThemes]
  );

  const [baseCurrency, setBaseCurrency] = useState<CurrencyCode>(() =>
    sanitizeBaseCurrency(readStorage<string>(LS_KEYS.baseCurrency, () => 'BYN'))
  );

  const [extendedFiatRates, setExtendedFiatRates] = useState<Record<string, number>>(() => {
    const storedCore = readStorage<Record<string, number>>(
      LS_KEYS.rates,
      () => DEFAULT_EXCHANGE_RATES_TO_USD
    );
    const storedExt = readStorage<Record<string, number>>(
      LS_KEYS.extendedFiatRates,
      () => EXTENDED_FIAT_DEFAULTS_TO_USD
    );
    const merged: Record<string, number> = {
      ...EXTENDED_FIAT_DEFAULTS_TO_USD,
      ...storedCore,
      ...storedExt,
      USD: 1,
    };
    delete merged.UAH;
    return merged;
  });

  const rates = useMemo<ExchangeRates>(
    () => extractCoreExchangeRates(extendedFiatRates, DEFAULT_EXCHANGE_RATES_TO_USD),
    [extendedFiatRates]
  );

  const [cryptoRates, setCryptoRates] = useState<Record<string, number>>(() => ({
    ...DEFAULT_CRYPTO_USD_PRICES,
    ...readStorage<Record<string, number>>(LS_KEYS.cryptoRates, () => DEFAULT_CRYPTO_USD_PRICES),
  }));

  const [customFiatRows, setCustomFiatRows] = useState<CustomFiatRow[]>(() => {
    const stored = readStorage<CustomFiatRow[]>(LS_KEYS.customFiatRows, () => DEFAULT_CUSTOM_FIAT_ROWS);
    const filtered = stored.filter((r) => r.code !== 'UAH');
    return filtered.length > 0 ? filtered : DEFAULT_CUSTOM_FIAT_ROWS;
  });

  const [customCryptoItems, setCustomCryptoItems] = useState<CustomCryptoItem[]>(() =>
    readStorage<CustomCryptoItem[]>(LS_KEYS.customCryptoItems, () => DEFAULT_CRYPTO_ITEMS)
  );

  const [rateAnchor, setRateAnchor] = useState<RateAnchorCode>(() => {
    const saved = readStorage<string>(LS_KEYS.rateAnchor, () => 'BYN');
    return saved === 'BYN' || saved === 'RUB' || saved === 'USD' ? saved : 'BYN';
  });

  const [rateDirection, setRateDirection] = useState<RateDirectionMode>(() => {
    const saved = readStorage<string>(LS_KEYS.rateDirection, () => 'to_ref');
    return saved === 'to_ref' || saved === 'from_ref' ? saved : 'to_ref';
  });

  const [autoUpdateRates, setAutoUpdateRates] = useState<boolean>(() =>
    readStorage<boolean>(LS_KEYS.autoUpdateRates, () => true)
  );
  const [ratesUpdatedAt, setRatesUpdatedAt] = useState<string>(() =>
    readStorage<string>(LS_KEYS.ratesUpdatedAt, () => '')
  );
  const [ratesSource, setRatesSource] = useState<string>(() =>
    readStorage<string>(LS_KEYS.ratesSource, () => '')
  );
  const [ratesRefreshing, setRatesRefreshing] = useState(false);
  const [ratesError, setRatesError] = useState('');

  // Local / Active data state
  const [people, setPeople] = useState<Person[]>(() => readStorage(LS_KEYS.people, getSeedPeople));
  const [categories, setCategories] = useState<Category[]>(() =>
    readStorage(LS_KEYS.categories, getSeedCategories)
  );
  const [transactions, setTransactions] = useState<DebtTransaction[]>(() =>
    readStorage(LS_KEYS.transactions, getSeedTransactions)
  );
  const [schedules, setSchedules] = useState<RepaymentSchedule[]>(() =>
    readStorage(LS_KEYS.schedules, getSeedSchedules)
  );
  const [localReceipts, setLocalReceipts] = useState<Record<string, ReceiptRecord>>(() =>
    readStorage(LS_KEYS.receipts, () => ({}))
  );

  // Firebase auth state
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [syncBusy, setSyncBusy] = useState(false);
  const [bannerError, setBannerError] = useState('');

  // Modal states
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<DebtTransaction | null>(null);
  const [txPreset, setTxPreset] = useState<{
    personId?: string;
    type?: TransactionType;
    amount?: number;
    currency?: CurrencyCode;
    bulk?: boolean;
  }>({});
  const [editingReceipt, setEditingReceipt] = useState<ReceiptRecord | null>(null);

  const [reminderSummary, setReminderSummary] = useState<PersonBalanceSummary | null>(null);
  const [previewReceipt, setPreviewReceipt] = useState<ReceiptRecord | null>(null);

  const [personModalOpen, setPersonModalOpen] = useState(false);
  const [editingPerson, setEditingPerson] = useState<Person | null>(null);

  // Always start at the very top when opening any tab
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [activeTab]);

  // Listen to device / OS color-scheme changes automatically
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mql = window.matchMedia('(prefers-color-scheme: dark)');
    setSystemPrefersDark(mql.matches);
    const handler = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
    if (typeof mql.addEventListener === 'function') {
      mql.addEventListener('change', handler);
      return () => mql.removeEventListener('change', handler);
    }
    mql.addListener(handler);
    return () => mql.removeListener(handler);
  }, []);

  // Apply resolved dark class, palette CSS custom properties, theme-color meta & persist preferences
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    root.dataset.palette = paletteId;
    const cssVars = getThemeCssVars(paletteId, isDark, customThemes, glassOpacity);
    for (const [prop, val] of Object.entries(cssVars)) {
      root.style.setProperty(prop, val);
    }
    root.style.colorScheme = isDark ? 'dark' : 'light';
    if (cssVars['--app-canvas']) {
      root.style.backgroundColor = cssVars['--app-canvas'];
      document.body.style.backgroundColor = cssVars['--app-canvas'];
      document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => {
        meta.setAttribute('content', cssVars['--app-canvas']);
      });
    }
    try {
      localStorage.setItem(LS_KEYS.themeMode, themeMode);
      localStorage.setItem(LS_KEYS.paletteId, paletteId);
      localStorage.setItem(LS_KEYS.customThemes, JSON.stringify(customThemes));
      localStorage.setItem(LS_KEYS.glassOpacity, JSON.stringify(glassOpacity));
    } catch {
      // ignore
    }
  }, [isDark, themeMode, paletteId, customThemes, glassOpacity]);

  const cycleThemeMode = () => {
    setThemeMode((prev) => (prev === 'system' ? 'light' : prev === 'light' ? 'dark' : 'system'));
  };

  const handleAddCustomTheme = (theme: CustomThemeDefinition) => {
    setCustomThemes((prev) => [...prev, theme]);
    setPaletteId(theme.id);
  };

  const handleDeleteCustomTheme = (id: `custom_${string}`) => {
    setCustomThemes((prev) => prev.filter((item) => item.id !== id));
    if (paletteId === id) {
      setPaletteId('ocean');
    }
  };

  // Persist local mode data when signed out
  useEffect(() => {
    if (user) return;
    try {
      localStorage.setItem(LS_KEYS.people, JSON.stringify(people));
      localStorage.setItem(LS_KEYS.categories, JSON.stringify(categories));
      localStorage.setItem(LS_KEYS.transactions, JSON.stringify(transactions));
      localStorage.setItem(LS_KEYS.schedules, JSON.stringify(schedules));
      localStorage.setItem(LS_KEYS.receipts, JSON.stringify(localReceipts));
    } catch {
      // ignore storage quota errors
    }
  }, [user, people, categories, transactions, schedules, localReceipts]);

  // Persist customizable exchange rates & crypto preferences
  useEffect(() => {
    try {
      localStorage.setItem(LS_KEYS.baseCurrency, JSON.stringify(baseCurrency));
      localStorage.setItem(LS_KEYS.rates, JSON.stringify(rates));
      localStorage.setItem(LS_KEYS.extendedFiatRates, JSON.stringify(extendedFiatRates));
      localStorage.setItem(LS_KEYS.cryptoRates, JSON.stringify(cryptoRates));
      localStorage.setItem(LS_KEYS.customFiatRows, JSON.stringify(customFiatRows));
      localStorage.setItem(LS_KEYS.customCryptoItems, JSON.stringify(customCryptoItems));
      localStorage.setItem(LS_KEYS.rateAnchor, JSON.stringify(rateAnchor));
      localStorage.setItem(LS_KEYS.rateDirection, JSON.stringify(rateDirection));
      localStorage.setItem(LS_KEYS.autoUpdateRates, JSON.stringify(autoUpdateRates));
      localStorage.setItem(LS_KEYS.ratesUpdatedAt, JSON.stringify(ratesUpdatedAt));
      localStorage.setItem(LS_KEYS.ratesSource, JSON.stringify(ratesSource));
    } catch {
      // ignore
    }
  }, [
    baseCurrency,
    rates,
    extendedFiatRates,
    cryptoRates,
    customFiatRows,
    customCryptoItems,
    rateAnchor,
    rateDirection,
    autoUpdateRates,
    ratesUpdatedAt,
    ratesSource,
  ]);

  const handleRefreshRates = async (silent = false) => {
    if (ratesRefreshing) return;
    setRatesRefreshing(true);
    if (!silent) setRatesError('');
    try {
      const cryptoSymbols = customCryptoItems.map((c) => c.symbol);
      const fresh = await fetchLatestExchangeRates(
        rates,
        extendedFiatRates,
        cryptoRates,
        cryptoSymbols
      );
      setExtendedFiatRates(fresh.extendedFiatRates);
      setCryptoRates(fresh.cryptoRates);
      setRatesUpdatedAt(fresh.updatedAt);
      setRatesSource(fresh.source);
      setRatesError('');
    } catch (err) {
      if (!silent) {
        setRatesError(
          err instanceof Error ? err.message : 'Не удалось загрузить свежие курсы валют.'
        );
      }
    } finally {
      setRatesRefreshing(false);
    }
  };

  // Auto-refresh exchange rates on load & every 6 hours when enabled (also upgrade legacy sources to myfin.by)
  useEffect(() => {
    if (!autoUpdateRates) return;
    const SIX_HOURS_MS = 6 * 60 * 60 * 1000;
    const lastMs = ratesUpdatedAt ? Date.parse(ratesUpdatedAt) : 0;
    const needsMyfinUpgrade = !ratesSource.toLowerCase().includes('myfin');
    if (!lastMs || Date.now() - lastMs > SIX_HOURS_MS || needsMyfinUpgrade) {
      void handleRefreshRates(true);
    }
    const timer = setInterval(() => {
      void handleRefreshRates(true);
    }, SIX_HOURS_MS);
    return () => clearInterval(timer);
  }, [autoUpdateRates]);

  // Firebase Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Firestore real-time subscription when signed in
  // Checks both cloud transactions and imported PDF rows so records never vanish on sign-in
  useEffect(() => {
    if (!authReady || !user?.uid) return;
    let active = true;
    let unsubFirestore: (() => void) | null = null;

    const initCloud = async () => {
      setSyncBusy(true);
      setBannerError('');
      try {
        await ensureUserProfile(
          user.uid,
          user.displayName || user.email || 'Пользователь',
          baseCurrency
        );
        const hasCloud = await checkCloudHasData(user.uid);
        const seededKey = `balans_pdf_seeded_v2_${user.uid}`;
        const alreadySeededLocally = (() => {
          try {
            return localStorage.getItem(seededKey) === '1';
          } catch {
            return false;
          }
        })();
        const hasPdfInCloud = hasCloud ? await cloudHasPdfTransactions(user.uid) : false;

        if ((!hasCloud || (!hasPdfInCloud && !alreadySeededLocally)) && active) {
          const localPeople = readStorage(LS_KEYS.people, getSeedPeople);
          const localCats = readStorage(LS_KEYS.categories, getSeedCategories);
          const localTxs = readStorage(LS_KEYS.transactions, getSeedTransactions);
          const localScheds = readStorage(LS_KEYS.schedules, getSeedSchedules);
          const localRecs = readStorage<Record<string, ReceiptRecord>>(LS_KEYS.receipts, () => ({}));

          await cloudSyncMissingRecords(user.uid, {
            people: mergeUniqueById(localPeople, getSeedPeople()),
            categories: mergeUniqueById(localCats, getSeedCategories()),
            transactions: mergeUniqueById(localTxs, getSeedTransactions()),
            schedules: localScheds,
            receipts: localRecs,
          });

          try {
            localStorage.setItem(seededKey, '1');
          } catch {
            // ignore
          }
        }

        if (!active) return;
        unsubFirestore = subscribeUserCollections(user.uid, {
          onPeople: setPeople,
          onCategories: setCategories,
          onTransactions: setTransactions,
          onSchedules: setSchedules,
          onProfileCurrency: (curr) => setBaseCurrency(sanitizeBaseCurrency(curr)),
          onError: (err) => setBannerError(err.message),
        });
      } catch (err) {
        if (active) {
          setBannerError(err instanceof Error ? err.message : 'Ошибка синхронизации Firebase.');
        }
      } finally {
        if (active) setSyncBusy(false);
      }
    };

    void initCloud();

    return () => {
      active = false;
      if (unsubFirestore) unsubFirestore();
    };
  }, [authReady, user?.uid]);

  const handleSyncPdfToCloud = async () => {
    if (!user?.uid || syncBusy) return;
    setSyncBusy(true);
    setBannerError('');
    try {
      await cloudSyncMissingRecords(user.uid, {
        people: mergeUniqueById(people, getSeedPeople()),
        categories: mergeUniqueById(categories, getSeedCategories()),
        transactions: mergeUniqueById(transactions, getSeedTransactions()),
        schedules,
        receipts: localReceipts,
      });
      try {
        localStorage.setItem(`balans_pdf_seeded_v2_${user.uid}`, '1');
      } catch {
        // ignore
      }
    } catch (err) {
      setBannerError(
        err instanceof Error ? err.message : 'Не удалось загрузить таблицу в Firebase.'
      );
    } finally {
      setSyncBusy(false);
    }
  };

  const hasPdfInView = useMemo(
    () => transactions.some((t) => t.id.startsWith('pdf_')),
    [transactions]
  );

  const summaries = useMemo(
    () => computePersonBalances(people, transactions, baseCurrency, rates),
    [people, transactions, baseCurrency, rates]
  );

  const handleGoogleSignIn = async () => {
    setBannerError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Не удалось войти через Google.');
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setPeople(readStorage(LS_KEYS.people, getSeedPeople));
    setCategories(readStorage(LS_KEYS.categories, getSeedCategories));
    setTransactions(readStorage(LS_KEYS.transactions, getSeedTransactions));
    setSchedules(readStorage(LS_KEYS.schedules, getSeedSchedules));
  };

  const handleBaseCurrencyChange = async (curr: CurrencyCode) => {
    setBaseCurrency(curr);
    if (user) {
      await updateUserBaseCurrency(user.uid, user.displayName || 'Пользователь', curr);
    }
  };

  // Custom rate table handlers
  const handleEditFiatPairRate = (pairCode: string, nextValue: number) => {
    setExtendedFiatRates((prev) =>
      applyEditedPairRateValue(pairCode, rateAnchor, rateDirection, nextValue, prev)
    );
  };

  const handleAddFiatRow = (row: CustomFiatRow, initialUsdRate?: number) => {
    setCustomFiatRows((prev) =>
      prev.some((r) => r.code === row.code) ? prev : [...prev, row]
    );
    if (initialUsdRate && Number.isFinite(initialUsdRate) && initialUsdRate > 0) {
      setExtendedFiatRates((prev) => ({
        ...prev,
        [row.code]: prev[row.code] ?? roundRate(initialUsdRate),
      }));
    }
    void handleRefreshRates(true);
  };

  const handleRemoveFiatRow = (id: string) => {
    setCustomFiatRows((prev) => prev.filter((r) => r.id !== id));
  };

  const handleResetFiatRows = () => {
    setCustomFiatRows(DEFAULT_CUSTOM_FIAT_ROWS);
    setExtendedFiatRates((prev) => ({ ...prev, ...EXTENDED_FIAT_DEFAULTS_TO_USD, USD: 1 }));
    setRateAnchor('BYN');
    setRateDirection('to_ref');
  };

  const handleUpdateCryptoRate = (symbol: string, usdPrice: number) => {
    setCryptoRates((prev) => ({ ...prev, [symbol]: roundRate(usdPrice) }));
  };

  const handleAddCryptoItem = (item: CustomCryptoItem, initialUsdPrice?: number) => {
    setCustomCryptoItems((prev) =>
      prev.some((c) => c.symbol === item.symbol) ? prev : [...prev, item]
    );
    if (initialUsdPrice && Number.isFinite(initialUsdPrice) && initialUsdPrice > 0) {
      setCryptoRates((prev) => ({ ...prev, [item.symbol]: roundRate(initialUsdPrice) }));
    } else if (!cryptoRates[item.symbol] && DEFAULT_CRYPTO_USD_PRICES[item.symbol]) {
      setCryptoRates((prev) => ({
        ...prev,
        [item.symbol]: DEFAULT_CRYPTO_USD_PRICES[item.symbol],
      }));
    }
    void handleRefreshRates(true);
  };

  const handleRemoveCryptoItem = (id: string) => {
    setCustomCryptoItems((prev) => prev.filter((c) => c.id !== id));
  };

  const handleResetCryptoItems = () => {
    setCustomCryptoItems(DEFAULT_CRYPTO_ITEMS);
    setCryptoRates((prev) => ({ ...DEFAULT_CRYPTO_USD_PRICES, ...prev }));
  };

  // CRUD handlers (dual: Firestore when signed in, localStorage when offline/demo)
  const handleSavePerson = async (person: Person, isNew: boolean) => {
    if (user) {
      await cloudUpsertPerson(user.uid, person, isNew);
    } else {
      setPeople((prev) =>
        isNew ? [...prev, person] : prev.map((p) => (p.id === person.id ? person : p))
      );
    }
  };

  const handleDeletePerson = async (person: Person) => {
    const usedInTx = transactions.some((t) => t.personId === person.id);
    const usedInSched = schedules.some((s) => s.personId === person.id);
    if (usedInTx || usedInSched) {
      setBannerError(
        `Нельзя удалить контакт «${person.name}», пока у него есть операции или записи в графике.`
      );
      return;
    }
    setBannerError('');
    if (user) {
      await cloudDeletePerson(user.uid, person.id);
    } else {
      setPeople((prev) => prev.filter((p) => p.id !== person.id));
    }
  };

  const handleSaveCategory = async (category: Category, isNew: boolean) => {
    if (user) {
      await cloudUpsertCategory(user.uid, category, isNew);
    } else {
      setCategories((prev) =>
        isNew ? [...prev, category] : prev.map((c) => (c.id === category.id ? category : c))
      );
    }
  };

  const handleDeleteCategory = async (category: Category) => {
    if (categories.length <= 1) {
      setBannerError('Должна остаться хотя бы одна категория.');
      return;
    }
    const used = transactions.some((t) => t.categoryId === category.id);
    if (used) {
      setBannerError(
        `Категория «${category.name}» используется в транзакциях. Сначала измените категорию в этих операциях.`
      );
      return;
    }
    setBannerError('');
    if (user) {
      await cloudDeleteCategory(user.uid, category.id);
    } else {
      setCategories((prev) => prev.filter((c) => c.id !== category.id));
    }
  };

  const handleQuickAddCategory = async (name: string): Promise<Category> => {
    const cat: Category = {
      id: generateSafeId('cat'),
      name,
      color: '#0284c7',
    };
    await handleSaveCategory(cat, true);
    return cat;
  };

  const handleQuickAddPerson = async (name: string, telegram: string): Promise<Person> => {
    const p: Person = {
      id: generateSafeId('person'),
      name,
      telegram,
      phone: '',
      note: '',
    };
    await handleSavePerson(p, true);
    return p;
  };

  const handleSaveTransaction = async (
    tx: DebtTransaction,
    receipt: ReceiptRecord | null,
    isNew: boolean
  ) => {
    if (user) {
      await cloudSaveTransaction(user.uid, tx, isNew, receipt);
    } else {
      setTransactions((prev) =>
        isNew ? [tx, ...prev] : prev.map((item) => (item.id === tx.id ? tx : item))
      );
      if (receipt) {
        setLocalReceipts((prev) => ({ ...prev, [receipt.id]: receipt }));
      }
    }
  };

  const handleSaveBulkTransactions = async (
    txs: DebtTransaction[],
    receipt: ReceiptRecord | null
  ) => {
    if (user) {
      await cloudSaveBulkTransactions(user.uid, txs, receipt);
    } else {
      setTransactions((prev) => [...txs, ...prev]);
      if (receipt) {
        setLocalReceipts((prev) => ({ ...prev, [receipt.id]: receipt }));
      }
    }
  };

  const handleDeleteTransaction = async (tx: DebtTransaction) => {
    if (user) {
      await cloudDeleteTransaction(user.uid, tx.id, tx.receiptId);
    } else {
      setTransactions((prev) => prev.filter((t) => t.id !== tx.id));
      if (tx.receiptId) {
        setLocalReceipts((prev) => {
          const next = { ...prev };
          delete next[tx.receiptId];
          return next;
        });
      }
    }
  };

  const handleViewReceipt = async (receiptId: string) => {
    if (!receiptId) return;
    if (user) {
      const rec = await cloudFetchReceipt(user.uid, receiptId);
      if (rec) setPreviewReceipt(rec);
    } else {
      const rec = localReceipts[receiptId];
      if (rec) setPreviewReceipt(rec);
    }
  };

  const handleEditTxOpen = async (tx: DebtTransaction) => {
    setEditingTx(tx);
    setTxPreset({});
    if (tx.receiptId) {
      if (user) {
        const rec = await cloudFetchReceipt(user.uid, tx.receiptId);
        setEditingReceipt(rec);
      } else {
        setEditingReceipt(localReceipts[tx.receiptId] ?? null);
      }
    } else {
      setEditingReceipt(null);
    }
    setTxModalOpen(true);
  };

  const handleOpenNewTx = (opts?: {
    personId?: string;
    type?: TransactionType;
    amount?: number;
    currency?: CurrencyCode;
    bulk?: boolean;
  }) => {
    setEditingTx(null);
    setEditingReceipt(null);
    setTxPreset(opts || {});
    setTxModalOpen(true);
  };

  const handleAddSchedule = async (sc: RepaymentSchedule) => {
    if (user) {
      await cloudSaveSchedule(user.uid, sc, true);
    } else {
      setSchedules((prev) => [...prev, sc]);
    }
  };

  const handleCompleteSchedule = async (sc: RepaymentSchedule) => {
    const today = new Date().toISOString().slice(0, 10);
    const fallbackCat = categories[0]?.id || 'cat_other';
    const repaymentTx: DebtTransaction = {
      id: generateSafeId('tx'),
      personId: sc.personId,
      categoryId: fallbackCat,
      type: 'returned_to_me',
      amount: sc.amount,
      currency: sc.currency,
      date: today,
      dueDate: '',
      note: sc.note ? `Возврат по графику: ${sc.note}` : 'Возврат по графику',
      receiptId: '',
    };

    if (user) {
      await cloudCompleteScheduleWithTx(user.uid, sc.id, repaymentTx);
    } else {
      setTransactions((prev) => [repaymentTx, ...prev]);
      setSchedules((prev) =>
        prev.map((item) =>
          item.id === sc.id ? { ...item, status: 'completed', linkedTxId: repaymentTx.id } : item
        )
      );
    }
  };

  const handleDeleteSchedule = async (sc: RepaymentSchedule) => {
    if (user) {
      await cloudDeleteSchedule(user.uid, sc.id);
    } else {
      setSchedules((prev) => prev.filter((item) => item.id !== sc.id));
    }
  };

  const handleQuickExcelExport = () => {
    const periodRows = computePeriodSummary(people, transactions, '', '', 'ALL');
    exportLedgerToExcel({
      people,
      categories,
      transactions,
      schedules,
      summaries,
      periodRows,
      periodLabel: 'Всё время',
    });
  };

  const navItems: { id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'overview', label: 'Обзор', icon: LayoutDashboard },
    { id: 'transactions', label: 'История', icon: ReceiptText },
    { id: 'schedules', label: 'Возвраты', icon: CalendarClock },
    { id: 'summary', label: 'Итоги', icon: BarChart3 },
    { id: 'rates', label: 'Курсы', icon: Coins },
    { id: 'people', label: 'Настройки', icon: Settings },
  ];

  const ratesPanelProps: RatesPanelProps = {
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
    onToggleAutoUpdateRates: setAutoUpdateRates,
    onRefreshRates: () => handleRefreshRates(false),
    onChangeRateAnchor: setRateAnchor,
    onChangeRateDirection: setRateDirection,
    onEditFiatPairRate: handleEditFiatPairRate,
    onAddFiatRow: handleAddFiatRow,
    onRemoveFiatRow: handleRemoveFiatRow,
    onResetFiatRows: handleResetFiatRows,
    onUpdateCryptoRate: handleUpdateCryptoRate,
    onAddCryptoItem: handleAddCryptoItem,
    onRemoveCryptoItem: handleRemoveCryptoItem,
    onResetCryptoItems: handleResetCryptoItems,
  };

  const themeButtonLabel =
    themeMode === 'system' ? 'Авто' : themeMode === 'light' ? 'Светлая' : 'Тёмная';

  return (
    <MotionConfig reducedMotion="user">
      <div
        className={`min-h-screen liquid-canvas text-slate-900 dark:text-slate-100 transition-colors ${
          disableFloating ? 'static-interface' : ''
        }`}
        data-bg-style={bgStyle}
        style={{ '--bg-brightness': bgBrightness } as React.CSSProperties}
      >
        {/* Cross-fading themed atmospheric backdrop (Streaks / Waves / Glow) */}
        <div className="liquid-backdrop-stage" aria-hidden="true">
          <div
            className={`liquid-backdrop-layer liquid-backdrop-streaks ${
              bgStyle === 'streaks' ? 'opacity-100' : 'opacity-0'
            }`}
          />
          <div
            className={`liquid-backdrop-layer liquid-backdrop-waves ${
              bgStyle === 'waves' ? 'opacity-100' : 'opacity-0'
            }`}
          />
          <div
            className={`liquid-backdrop-layer liquid-backdrop-glow ${
              bgStyle === 'glow' ? 'opacity-100' : 'opacity-0'
            }`}
          />
        </div>
        <div className="liquid-backdrop-veil" aria-hidden="true" />

        {/* Sticky Liquid Glass Top Bar (with iOS Safe Area insets) */}
        <header className="glass-header">
          <div className="max-w-6xl mx-auto px-3.5 sm:px-6 min-h-[52px] sm:h-16 py-1 sm:py-0 flex items-center justify-between gap-2 sm:gap-6">
            <button
              type="button"
              onClick={() => setActiveTab('overview')}
              className="inline-flex items-center gap-1.5 sm:gap-2 text-base sm:text-lg font-display font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
            >
              <img
                src="./apple-touch-icon.png"
                alt=""
                aria-hidden="true"
                className="w-6 h-6 rounded-[7px] shadow-xs ring-1 ring-black/10 dark:ring-white/20 shrink-0"
              />
              <span>Долгомер</span>
            </button>

            <nav
              aria-label="Основная навигация"
              className="hidden md:flex items-center gap-1 p-1 glass-track rounded-full"
            >
              {navItems.map((item) => {
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`relative px-3.5 py-1.5 text-sm font-medium rounded-full transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'text-slate-900 dark:text-white'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="desktop-nav-pill"
                        transition={PILL_SPRING}
                        className="absolute inset-0 glass-segment-active rounded-full"
                      />
                    )}
                    <span className="relative z-10">{item.label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
              {/* Currency Selector */}
              <div className="flex items-center text-xs">
                <select
                  id="base-currency-select"
                  aria-label="Основная валюта"
                  value={baseCurrency}
                  onChange={(e) => handleBaseCurrencyChange(e.target.value as CurrencyCode)}
                  className="min-h-[34px] sm:min-h-0 px-2.5 py-1 text-xs font-mono-num font-semibold glass-control rounded-full text-slate-900 dark:text-white cursor-pointer"
                >
                  {CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code}
                    </option>
                  ))}
                </select>
              </div>

              {/* Cloud / Firebase Status */}
              {user ? (
                <div className="min-h-[34px] inline-flex items-center gap-1.5 px-2.5 py-1 text-xs glass-control rounded-full text-slate-800 dark:text-slate-100 max-w-[150px] sm:max-w-[220px]">
                  <Cloud className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span className="hidden sm:inline truncate text-[11px]">
                    {user.displayName || user.email}
                  </span>
                  {!hasPdfInView && !syncBusy && (
                    <button
                      type="button"
                      onClick={() => void handleSyncPdfToCloud()}
                      title="Загрузить таблицу в облако"
                      className="text-accent hover:opacity-80 p-0.5"
                    >
                      <RefreshCw className="w-3 h-3" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleSignOut}
                    title="Выйти из аккаунта"
                    className="text-slate-400 hover:text-slate-900 dark:hover:text-white p-0.5"
                  >
                    <LogOut className="w-3 h-3" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  title="Войти через Google для синхронизации с Firebase"
                  className="min-h-[34px] sm:min-h-0 inline-flex items-center gap-1 px-2.5 py-1 text-xs glass-control text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white rounded-full whitespace-nowrap"
                >
                  <CloudOff className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="text-[11px] sm:text-xs">Firebase</span>
                </button>
              )}

              {/* Action Buttons */}
              <button
                type="button"
                onClick={() => handleOpenNewTx({ bulk: true })}
                className="hidden sm:inline-flex min-h-[34px] sm:min-h-0 items-center gap-1 px-3 py-1.5 text-xs font-medium glass-control text-slate-900 dark:text-white rounded-full whitespace-nowrap shrink-0"
              >
                <Users className="w-3.5 h-3.5" />
                <span>Массово</span>
              </button>
              <button
                type="button"
                onClick={() => handleOpenNewTx()}
                className="min-h-[34px] sm:min-h-0 inline-flex items-center gap-1 px-3 sm:px-3.5 py-1 text-xs font-medium glass-accent-btn rounded-full whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Запись</span>
              </button>
            </div>
          </div>
        </header>

        <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-[calc(env(safe-area-inset-top,0px)+68px)] sm:pt-[calc(env(safe-area-inset-top,0px)+88px)] pb-[calc(env(safe-area-inset-bottom,0px)+96px)] sm:pb-12 space-y-5 sm:space-y-6">

          {!isOnline && (
            <div className="p-3 text-xs glass-panel border-amber-400/50 text-amber-800 dark:text-amber-200 rounded-2xl flex items-center gap-2.5">
              <WifiOff className="w-4 h-4 shrink-0" />
              <span>Нет подключения к интернету — изменения сохраняются локально.</span>
            </div>
          )}

          {bannerError && (
            <div
              role="alert"
              className="p-3.5 text-xs glass-panel border-rose-300/60 dark:border-rose-700/60 text-rose-800 dark:text-rose-200 rounded-2xl flex items-center justify-between gap-3"
            >
              <span>{bannerError}</span>
              <button
                type="button"
                onClick={() => setBannerError('')}
                className="underline shrink-0"
              >
                Скрыть
              </button>
            </div>
          )}

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -5 }}
              transition={VIEW_TRANSITION}
            >
              {activeTab === 'overview' && (
                <OverviewView
                  summaries={summaries}
                  transactions={transactions}
                  categories={categories}
                  schedules={schedules}
                  baseCurrency={baseCurrency}
                  rates={rates}
                  onOpenNewTx={handleOpenNewTx}
                  onOpenRemind={(s) => setReminderSummary(s)}
                  onOpenScheduleTab={() => setActiveTab('schedules')}
                  onOpenPeopleTab={() => setActiveTab('people')}
                />
              )}

              {activeTab === 'transactions' && (
                <TransactionsView
                  transactions={transactions}
                  people={people}
                  categories={categories}
                  baseCurrency={baseCurrency}
                  rates={rates}
                  onAddNew={() => handleOpenNewTx()}
                  onAddBulk={() => handleOpenNewTx({ bulk: true })}
                  onEdit={handleEditTxOpen}
                  onDelete={handleDeleteTransaction}
                  onViewReceipt={handleViewReceipt}
                  onExportExcel={handleQuickExcelExport}
                />
              )}

              {activeTab === 'schedules' && (
                <SchedulesView
                  schedules={schedules}
                  people={people}
                  summaries={summaries}
                  onAddSchedule={handleAddSchedule}
                  onCompleteSchedule={handleCompleteSchedule}
                  onDeleteSchedule={handleDeleteSchedule}
                  onOpenRemind={(s) => setReminderSummary(s)}
                />
              )}

              {activeTab === 'summary' && (
                <SummaryAnalyticsView
                  people={people}
                  categories={categories}
                  transactions={transactions}
                  schedules={schedules}
                  summaries={summaries}
                  baseCurrency={baseCurrency}
                  rates={rates}
                />
              )}

              {activeTab === 'rates' && <RatesView {...ratesPanelProps} />}

              {activeTab === 'people' && (
                <PeopleCategoriesView
                  people={people}
                  categories={categories}
                  paletteId={paletteId}
                  customThemes={customThemes}
                  glassOpacity={glassOpacity}
                  themeMode={themeMode}
                  isDark={isDark}
                  disableFloating={disableFloating}
                  onToggleDisableFloating={setDisableFloating}
                  bgStyle={bgStyle}
                  onChangeBgStyle={setBgStyle}
                  bgBrightness={bgBrightness}
                  onChangeBgBrightness={setBgBrightness}
                  onSelectPalette={setPaletteId}
                  onAddCustomTheme={handleAddCustomTheme}
                  onDeleteCustomTheme={handleDeleteCustomTheme}
                  onChangeGlassOpacity={(next) => setGlassOpacity(clampGlassOpacity(next))}
                  onSelectThemeMode={setThemeMode}
                  onExportExcel={handleQuickExcelExport}
                  onAddPersonClick={() => {
                    setEditingPerson(null);
                    setPersonModalOpen(true);
                  }}
                  onEditPersonClick={(p) => {
                    setEditingPerson(p);
                    setPersonModalOpen(true);
                  }}
                  onDeletePerson={handleDeletePerson}
                  onSaveCategory={handleSaveCategory}
                  onDeleteCategory={handleDeleteCategory}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>

        {/* Mobile Floating Liquid Glass Bottom Dock */}
        <nav
          aria-label="Мобильная навигация"
          className="md:hidden fixed bottom-2.5 inset-x-3 z-40 pb-[env(safe-area-inset-bottom)] pointer-events-none"
        >
          <div className="glass-dock pointer-events-auto rounded-[28px] grid grid-cols-6 p-1.5 h-[58px] max-w-md mx-auto">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative flex flex-col items-center justify-center gap-0.5 text-[9.5px] font-medium rounded-[21px] transition-colors ${
                    active
                      ? 'text-accent font-semibold'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="mobile-nav-pill"
                      transition={PILL_SPRING}
                      className="absolute inset-0 glass-segment-active rounded-[21px]"
                    />
                  )}
                  <Icon className="relative z-10 w-[17px] h-[17px]" />
                  <span className="relative z-10 truncate max-w-full px-0.5">{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>

        {/* Modals */}
        <TransactionModal
          isOpen={txModalOpen}
          onClose={() => setTxModalOpen(false)}
          people={people}
          categories={categories}
          initialTx={editingTx}
          initialBulkMode={txPreset.bulk}
          presetPersonId={txPreset.personId}
          presetType={txPreset.type}
          presetAmount={txPreset.amount}
          presetCurrency={txPreset.currency}
          existingReceipt={editingReceipt}
          onSave={handleSaveTransaction}
          onSaveBulk={handleSaveBulkTransactions}
          onQuickAddCategory={handleQuickAddCategory}
          onQuickAddPerson={handleQuickAddPerson}
        />

        <ReminderModal
          summary={reminderSummary}
          schedules={schedules}
          onClose={() => setReminderSummary(null)}
        />

        <ReceiptPreviewModal
          receipt={previewReceipt}
          onClose={() => setPreviewReceipt(null)}
        />

        <QuickPersonModal
          isOpen={personModalOpen}
          onClose={() => setPersonModalOpen(false)}
          initialPerson={editingPerson}
          onSave={handleSavePerson}
        />
      </div>
    </MotionConfig>
  );
}
