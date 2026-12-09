import React, { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  BarChart3,
  CalendarClock,
  Check,
  Cloud,
  CloudOff,
  Download,
  LayoutDashboard,
  LogIn,
  LogOut,
  Monitor,
  Moon,
  Palette,
  Plus,
  ReceiptText,
  Sun,
  Users,
} from 'lucide-react';
import { OverviewView } from './components/OverviewView';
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
  cloudImportLocalState,
  cloudSaveBulkTransactions,
  cloudSaveSchedule,
  cloudSaveTransaction,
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
import { fetchLatestExchangeRates } from './utils/exchangeRates';
import {
  getThemeCssVars,
  getThemePalette,
  isValidPaletteId,
  PaletteId,
  THEME_PALETTES,
} from './utils/themePalettes';
import {
  getSeedCategories,
  getSeedPeople,
  getSeedSchedules,
  getSeedTransactions,
} from './utils/seedData';

export type ThemeMode = 'system' | 'light' | 'dark';
type TabId = 'overview' | 'transactions' | 'schedules' | 'summary' | 'people';

const LS_KEYS = {
  people: 'balans_people_v2',
  categories: 'balans_categories_v2',
  transactions: 'balans_transactions_v2',
  schedules: 'balans_schedules_v2',
  receipts: 'balans_receipts_v2',
  themeMode: 'balans_theme_mode_v2',
  paletteId: 'balans_palette_v2',
  baseCurrency: 'balans_base_currency_v2',
  rates: 'balans_rates_v2',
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
  const [paletteId, setPaletteId] = useState<PaletteId>(() => {
    try {
      const saved = localStorage.getItem(LS_KEYS.paletteId);
      if (isValidPaletteId(saved)) return saved;
      return 'ocean';
    } catch {
      return 'ocean';
    }
  });
  const [paletteMenuOpen, setPaletteMenuOpen] = useState(false);
  const paletteMenuRef = useRef<HTMLDivElement | null>(null);
  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(getSystemDark);

  const isDark = themeMode === 'dark' || (themeMode === 'system' && systemPrefersDark);
  const activePalette = useMemo(() => getThemePalette(paletteId), [paletteId]);

  const [baseCurrency, setBaseCurrency] = useState<CurrencyCode>(() =>
    readStorage<CurrencyCode>(LS_KEYS.baseCurrency, () => 'BYN')
  );
  const [rates, setRates] = useState<ExchangeRates>(() =>
    readStorage<ExchangeRates>(LS_KEYS.rates, () => DEFAULT_EXCHANGE_RATES_TO_USD)
  );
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

  // Apply resolved dark class, palette CSS custom properties & persist user preferences
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    root.dataset.palette = paletteId;
    const cssVars = getThemeCssVars(paletteId, isDark);
    for (const [prop, val] of Object.entries(cssVars)) {
      root.style.setProperty(prop, val);
    }
    try {
      localStorage.setItem(LS_KEYS.themeMode, themeMode);
      localStorage.setItem(LS_KEYS.paletteId, paletteId);
    } catch {
      // ignore
    }
  }, [isDark, themeMode, paletteId]);

  // Close palette popover on outside click / Escape
  useEffect(() => {
    if (!paletteMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (paletteMenuRef.current && !paletteMenuRef.current.contains(e.target as Node)) {
        setPaletteMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPaletteMenuOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [paletteMenuOpen]);

  const cycleThemeMode = () => {
    setThemeMode((prev) => (prev === 'system' ? 'light' : prev === 'light' ? 'dark' : 'system'));
  };

  // Persist local mode data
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

  useEffect(() => {
    try {
      localStorage.setItem(LS_KEYS.baseCurrency, JSON.stringify(baseCurrency));
      localStorage.setItem(LS_KEYS.rates, JSON.stringify(rates));
      localStorage.setItem(LS_KEYS.autoUpdateRates, JSON.stringify(autoUpdateRates));
      localStorage.setItem(LS_KEYS.ratesUpdatedAt, JSON.stringify(ratesUpdatedAt));
      localStorage.setItem(LS_KEYS.ratesSource, JSON.stringify(ratesSource));
    } catch {
      // ignore
    }
  }, [baseCurrency, rates, autoUpdateRates, ratesUpdatedAt, ratesSource]);

  const handleRefreshRates = async (silent = false) => {
    if (ratesRefreshing) return;
    setRatesRefreshing(true);
    if (!silent) setRatesError('');
    try {
      const fresh = await fetchLatestExchangeRates(rates);
      setRates(fresh.rates);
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

  // Auto-refresh exchange rates on load & every 6 hours when enabled
  useEffect(() => {
    if (!autoUpdateRates) return;
    const SIX_HOURS_MS = 6 * 60 * 60 * 1000;
    const lastMs = ratesUpdatedAt ? Date.parse(ratesUpdatedAt) : 0;
    if (!lastMs || Date.now() - lastMs > SIX_HOURS_MS) {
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
  useEffect(() => {
    if (!authReady || !user?.uid) return;
    let active = true;
    let unsubFirestore: (() => void) | null = null;

    const initCloud = async () => {
      setSyncBusy(true);
      setBannerError('');
      try {
        await ensureUserProfile(user.uid, user.displayName || user.email || 'Пользователь', baseCurrency);
        const hasCloud = await checkCloudHasData(user.uid);
        if (!hasCloud && active) {
          const localPeople = readStorage(LS_KEYS.people, getSeedPeople);
          const localCats = readStorage(LS_KEYS.categories, getSeedCategories);
          const localTxs = readStorage(LS_KEYS.transactions, getSeedTransactions);
          const localScheds = readStorage(LS_KEYS.schedules, getSeedSchedules);
          const localRecs = readStorage<Record<string, ReceiptRecord>>(LS_KEYS.receipts, () => ({}));
          await cloudImportLocalState(user.uid, {
            people: localPeople,
            categories: localCats,
            transactions: localTxs,
            schedules: localScheds,
            receipts: localRecs,
          });
        }
        if (!active) return;
        unsubFirestore = subscribeUserCollections(user.uid, {
          onPeople: setPeople,
          onCategories: setCategories,
          onTransactions: setTransactions,
          onSchedules: setSchedules,
          onProfileCurrency: (curr) => setBaseCurrency(curr),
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
    { id: 'people', label: 'Люди', icon: Users },
  ];

  const themeButtonLabel =
    themeMode === 'system' ? 'Авто' : themeMode === 'light' ? 'Светлая' : 'Тёмная';

  return (
    <div className="min-h-screen liquid-canvas text-slate-900 dark:text-slate-100 transition-colors">
      {/* 3-Zone Top Bar Contract (Liquid Glass) */}
      <header className="sticky top-0 z-30 glass-header">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-[52px] sm:h-16 flex items-center justify-between gap-3 sm:gap-8">
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className="text-lg font-display font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
          >
            Баланс
          </button>

          <nav
            aria-label="Основная навигация"
            className="hidden md:flex items-center gap-1 p-1 glass-track rounded-full"
          >
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`px-3.5 py-1.5 text-sm font-medium rounded-full transition-all whitespace-nowrap shrink-0 ${
                  activeTab === item.id
                    ? 'glass-segment-active text-slate-900 dark:text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleOpenNewTx({ bulk: true })}
              className="min-h-[38px] sm:min-h-0 inline-flex items-center gap-1.5 px-3.5 py-1.5 sm:py-2 text-xs sm:text-sm font-medium glass-control text-slate-900 dark:text-white rounded-full whitespace-nowrap shrink-0"
            >
              <Users className="w-4 h-4" />
              <span>Массово</span>
            </button>
            <button
              type="button"
              onClick={() => handleOpenNewTx()}
              className="min-h-[38px] sm:min-h-0 inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-medium glass-accent-btn rounded-full whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Запись</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-4 pb-24 sm:py-8 space-y-6">
        {/* Workspace Utility Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-900/[0.06] dark:border-white/[0.08]">
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-700 dark:text-slate-300">
            <div className="flex items-center gap-2">
              <label htmlFor="base-currency-select" className="text-slate-500 dark:text-slate-400">
                Валюта:
              </label>
              <select
                id="base-currency-select"
                value={baseCurrency}
                onChange={(e) => handleBaseCurrencyChange(e.target.value as CurrencyCode)}
                className="min-h-[36px] sm:min-h-0 px-2.5 py-1 text-xs font-mono-num glass-control rounded-full text-slate-900 dark:text-white"
              >
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code}
                  </option>
                ))}
              </select>
            </div>

            <span className="text-slate-300 dark:text-slate-700 hidden sm:inline" aria-hidden="true">
              ·
            </span>

            {user ? (
              <div className="flex items-center gap-2">
                <Cloud className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span className="truncate max-w-[160px] sm:max-w-[200px]">
                  {syncBusy ? 'Синхронизация...' : `Firebase: ${user.displayName || user.email}`}
                </span>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-900 dark:hover:text-white underline underline-offset-2"
                >
                  <LogOut className="w-3 h-3" />
                  <span>Выйти</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleGoogleSignIn}
                className="min-h-[36px] sm:min-h-0 inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white underline underline-offset-2"
              >
                <CloudOff className="w-3.5 h-3.5 text-slate-400" />
                <span>Локально</span>
                <span aria-hidden="true">·</span>
                <LogIn className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Синхронизировать с Firebase</span>
                <span className="sm:hidden">Firebase</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleQuickExcelExport}
              className="min-h-[36px] sm:min-h-0 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium glass-control text-slate-800 dark:text-slate-100 rounded-full whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Excel</span>
            </button>

            <div className="relative" ref={paletteMenuRef}>
              <button
                type="button"
                onClick={() => setPaletteMenuOpen((open) => !open)}
                aria-expanded={paletteMenuOpen}
                aria-haspopup="true"
                aria-label={`Цветовая гамма: ${activePalette.name}`}
                className="min-h-[36px] sm:min-h-0 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium glass-control text-slate-800 dark:text-slate-100 rounded-full whitespace-nowrap"
              >
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{
                    backgroundColor: isDark ? activePalette.swatchDark : activePalette.swatchLight,
                  }}
                  aria-hidden="true"
                />
                <Palette className="w-3.5 h-3.5 hidden sm:inline" />
                <span>{activePalette.name}</span>
              </button>

              {paletteMenuOpen && (
                <div
                  role="dialog"
                  aria-label="Выбор цветовой гаммы"
                  className="absolute right-0 mt-2 w-64 glass-sheet rounded-2xl p-3 z-50 space-y-2.5"
                >
                  <div className="flex items-center justify-between px-1">
                    <span className="text-xs font-semibold text-slate-900 dark:text-white">
                      Цветовая гамма
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      Liquid Glass
                    </span>
                  </div>
                  <div className="space-y-1">
                    {THEME_PALETTES.map((p) => {
                      const selected = p.id === paletteId;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            setPaletteId(p.id);
                            setPaletteMenuOpen(false);
                          }}
                          className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl text-left transition-colors ${
                            selected
                              ? 'bg-accent-soft text-slate-900 dark:text-white'
                              : 'hover:bg-slate-900/5 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className="w-4 h-4 rounded-full shrink-0 ring-1 ring-black/10 dark:ring-white/20"
                              style={{
                                backgroundColor: isDark ? p.swatchDark : p.swatchLight,
                              }}
                              aria-hidden="true"
                            />
                            <div className="min-w-0">
                              <div className="text-xs font-semibold truncate">{p.name}</div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                {p.description}
                              </div>
                            </div>
                          </div>
                          {selected && <Check className="w-4 h-4 text-accent shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={cycleThemeMode}
              title={
                themeMode === 'system'
                  ? 'Тема меняется автоматически по настройке устройства'
                  : `Текущая тема: ${themeButtonLabel}`
              }
              aria-label={`Тема оформления: ${themeButtonLabel}. Нажмите для переключения`}
              className="min-h-[36px] sm:min-h-0 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium glass-control text-slate-800 dark:text-slate-100 rounded-full whitespace-nowrap"
            >
              {themeMode === 'system' ? (
                <Monitor className="w-3.5 h-3.5" />
              ) : themeMode === 'light' ? (
                <Sun className="w-3.5 h-3.5" />
              ) : (
                <Moon className="w-3.5 h-3.5" />
              )}
              <span>{themeButtonLabel}</span>
            </button>
          </div>
        </div>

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
            onAddNew={() => handleOpenNewTx()}
            onAddBulk={() => handleOpenNewTx({ bulk: true })}
            onEdit={handleEditTxOpen}
            onDelete={handleDeleteTransaction}
            onViewReceipt={handleViewReceipt}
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

        {activeTab === 'people' && (
          <PeopleCategoriesView
            people={people}
            categories={categories}
            rates={rates}
            autoUpdateRates={autoUpdateRates}
            ratesUpdatedAt={ratesUpdatedAt}
            ratesSource={ratesSource}
            ratesRefreshing={ratesRefreshing}
            ratesError={ratesError}
            paletteId={paletteId}
            themeMode={themeMode}
            isDark={isDark}
            onSelectPalette={setPaletteId}
            onSelectThemeMode={setThemeMode}
            onToggleAutoUpdateRates={setAutoUpdateRates}
            onRefreshRates={() => handleRefreshRates(false)}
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
            onUpdateRates={setRates}
          />
        )}
      </main>

      {/* Mobile Floating Liquid Glass Bottom Dock */}
      <nav
        aria-label="Мобильная навигация"
        className="md:hidden fixed bottom-2.5 inset-x-3 z-40 pb-[env(safe-area-inset-bottom)] pointer-events-none"
      >
        <div className="glass-dock pointer-events-auto rounded-[26px] grid grid-cols-5 p-1 h-14 max-w-md mx-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium rounded-[20px] transition-all ${
                  active
                    ? 'glass-segment-active text-accent font-semibold'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <Icon className="w-[18px] h-[18px]" />
                <span className="truncate max-w-full px-1">{item.label}</span>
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
  );
}
