import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Calculator,
  Check,
  Coins,
  Copy,
  Plus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { CurrencyCode } from '../types/debt';
import { generateSafeId } from '../utils/debtMath';
import {
  computeCryptoPriceInFiat,
  computePairRateValue,
  convertCryptoPriceFromFiatToUsd,
  convertCryptoToFiat,
  convertFiatAmount,
  convertFiatToCrypto,
  CRYPTO_QUOTE_OPTIONS,
  CryptoQuoteCode,
  CustomCryptoItem,
  CustomFiatRow,
  EXTENDED_FIAT_DEFAULTS_TO_USD,
  KNOWN_CRYPTO_CATALOG,
  KNOWN_FIAT_CATALOG,
  RateAnchorCode,
  RateDirectionMode,
  roundRate,
} from '../utils/exchangeRates';
import { ClearableDecimalInput } from './ClearableDecimalInput';

export interface RatesPanelProps {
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
  onToggleAutoUpdateRates: (next: boolean) => void;
  onRefreshRates: () => Promise<void>;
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
}

export function RatesPanel({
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
  onToggleAutoUpdateRates,
  onRefreshRates,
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
}: RatesPanelProps) {
  const [showAddFiat, setShowAddFiat] = useState(false);
  const [newFiatCode, setNewFiatCode] = useState('');
  const [newFiatName, setNewFiatName] = useState('');
  const [fiatFormError, setFiatFormError] = useState('');

  const [showAddCrypto, setShowAddCrypto] = useState(false);
  const [newCryptoSymbol, setNewCryptoSymbol] = useState('');
  const [newCryptoName, setNewCryptoName] = useState('');
  const [cryptoFormError, setCryptoFormError] = useState('');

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

  // Live Calculator State
  const [calcTab, setCalcTab] = useState<'fiat' | 'crypto'>('fiat');

  // Fiat calculator: defaulted to 100 USD -> 303 BYN
  const [fiatCalcAmount, setFiatCalcAmount] = useState<number>(100);
  const [fiatFrom, setFiatFrom] = useState<string>('USD');
  const [fiatTo, setFiatTo] = useState<string>('BYN');
  const [fiatCopied, setFiatCopied] = useState<boolean>(false);

  // Crypto quote currency selection (persisted, defaulted to RUB)
  const [cryptoQuote, setCryptoQuote] = useState<CryptoQuoteCode>(() => {
    try {
      const saved = localStorage.getItem('dolgo_crypto_quote') as CryptoQuoteCode;
      if (saved && ['RUB', 'BYN', 'USD', 'EUR'].includes(saved)) return saved;
    } catch {}
    return 'RUB';
  });

  const handleSelectCryptoQuote = (quote: CryptoQuoteCode) => {
    setCryptoQuote(quote);
    try {
      localStorage.setItem('dolgo_crypto_quote', quote);
    } catch {}
  };

  // Crypto calculator
  const [cryptoCalcMode, setCryptoCalcMode] = useState<'crypto_to_fiat' | 'fiat_to_crypto'>(
    'crypto_to_fiat'
  );
  const [cryptoCalcAmount, setCryptoCalcAmount] = useState<number>(1);
  const [cryptoCalcAsset, setCryptoCalcAsset] = useState<string>('BTC');
  const [cryptoCalcFiat, setCryptoCalcFiat] = useState<string>('RUB');
  const [cryptoCopied, setCryptoCopied] = useState<boolean>(false);

  // Available currencies for calculator dropdowns
  const allFiatOptions = useMemo(() => {
    const primary = ['USD', 'BYN', 'RUB', 'EUR', 'PLN'];
    const codes = [...primary];
    for (const r of customFiatRows) {
      if (!codes.includes(r.code)) codes.push(r.code);
    }
    for (const k of KNOWN_FIAT_CATALOG) {
      if (!codes.includes(k.code)) codes.push(k.code);
    }
    return codes;
  }, [customFiatRows]);

  const allCryptoOptions = useMemo(() => {
    const list: string[] = [];
    for (const c of customCryptoItems) {
      if (!list.includes(c.symbol)) list.push(c.symbol);
    }
    for (const k of KNOWN_CRYPTO_CATALOG) {
      if (!list.includes(k.symbol)) list.push(k.symbol);
    }
    return list;
  }, [customCryptoItems]);

  // Conversions
  const convertedFiatResult = useMemo(
    () => convertFiatAmount(fiatCalcAmount, fiatFrom, fiatTo, extendedFiatRates),
    [fiatCalcAmount, fiatFrom, fiatTo, extendedFiatRates]
  );
  const fiatFromInTo = useMemo(
    () => convertFiatAmount(1, fiatFrom, fiatTo, extendedFiatRates),
    [fiatFrom, fiatTo, extendedFiatRates]
  );
  const fiatToInFrom = useMemo(
    () => convertFiatAmount(1, fiatTo, fiatFrom, extendedFiatRates),
    [fiatFrom, fiatTo, extendedFiatRates]
  );

  const convertedCryptoResult = useMemo(() => {
    if (cryptoCalcMode === 'crypto_to_fiat') {
      return convertCryptoToFiat(
        cryptoCalcAmount,
        cryptoCalcAsset,
        cryptoCalcFiat,
        cryptoRates,
        extendedFiatRates
      );
    } else {
      return convertFiatToCrypto(
        cryptoCalcAmount,
        cryptoCalcFiat,
        cryptoCalcAsset,
        cryptoRates,
        extendedFiatRates
      );
    }
  }, [cryptoCalcMode, cryptoCalcAmount, cryptoCalcAsset, cryptoCalcFiat, cryptoRates, extendedFiatRates]);

  const cryptoUnitRateInFiat = useMemo(
    () => computeCryptoPriceInFiat(cryptoCalcAsset, cryptoCalcFiat, cryptoRates, extendedFiatRates),
    [cryptoCalcAsset, cryptoCalcFiat, cryptoRates, extendedFiatRates]
  );

  const handleCopyText = async (text: string, type: 'fiat' | 'crypto') => {
    try {
      await navigator.clipboard.writeText(text);
      if (type === 'fiat') {
        setFiatCopied(true);
        setTimeout(() => setFiatCopied(false), 1800);
      } else {
        setCryptoCopied(true);
        setTimeout(() => setCryptoCopied(false), 1800);
      }
    } catch {}
  };

  const handleSwapFiat = () => {
    setFiatFrom(fiatTo);
    setFiatTo(fiatFrom);
  };

  const handleSwapCryptoMode = () => {
    if (cryptoCalcMode === 'crypto_to_fiat') {
      setCryptoCalcMode('fiat_to_crypto');
      if (cryptoCalcAmount <= 10) setCryptoCalcAmount(1000);
    } else {
      setCryptoCalcMode('crypto_to_fiat');
      if (cryptoCalcAmount >= 50) setCryptoCalcAmount(1);
    }
  };

  return (
    <div className="space-y-6">
      {/* Live Interactive Currency & Crypto Converter */}
      <section className="glass-panel rounded-2xl sm:rounded-3xl p-4 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-accent-soft flex items-center justify-center text-accent shrink-0">
              <Calculator className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Калькулятор конвертации
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Мгновенный пересчёт любых сумм по текущим курсам
              </p>
            </div>
          </div>

          <div className="inline-flex items-center gap-1 p-0.5 glass-track rounded-full self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setCalcTab('fiat')}
              aria-pressed={calcTab === 'fiat'}
              className={`min-h-[34px] sm:min-h-0 px-3.5 py-1 text-xs font-medium rounded-full transition-all ${
                calcTab === 'fiat'
                  ? 'glass-segment-active text-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Валюты
            </button>
            <button
              type="button"
              onClick={() => setCalcTab('crypto')}
              aria-pressed={calcTab === 'crypto'}
              className={`min-h-[34px] sm:min-h-0 px-3.5 py-1 text-xs font-medium rounded-full transition-all ${
                calcTab === 'crypto'
                  ? 'glass-segment-active text-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Криптовалюты
            </button>
          </div>
        </div>

        {/* Fiat Converter View */}
        {calcTab === 'fiat' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
              {/* Amount input */}
              <div className="lg:col-span-4 space-y-1.5">
                <label
                  htmlFor="fiat-calc-amount"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-300"
                >
                  Сумма для пересчёта
                </label>
                <ClearableDecimalInput
                  id="fiat-calc-amount"
                  ariaLabel="Сумма для пересчёта валюты"
                  value={fiatCalcAmount}
                  placeholder="100"
                  onCommit={(v) => setFiatCalcAmount(Math.max(0, v))}
                  className="min-h-[44px] px-3.5 py-2 text-base font-semibold font-mono-num glass-input rounded-xl text-slate-900 dark:text-white"
                />
              </div>

              {/* Source currency */}
              <div className="lg:col-span-3 space-y-1.5">
                <label
                  htmlFor="fiat-calc-from"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-300"
                >
                  Из валюты
                </label>
                <select
                  id="fiat-calc-from"
                  value={fiatFrom}
                  onChange={(e) => setFiatFrom(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 text-sm font-semibold glass-input rounded-xl text-slate-900 dark:text-white cursor-pointer"
                >
                  {allFiatOptions.map((code) => {
                    const match = KNOWN_FIAT_CATALOG.find((k) => k.code === code);
                    return (
                      <option key={code} value={code} className="bg-slate-900 text-white">
                        {code} {match ? `— ${match.name}` : ''}
                      </option>
                    );
                  })}
                </select>
              </div>

              {/* Swap button */}
              <div className="lg:col-span-1 flex justify-center pt-2 lg:pt-5">
                <button
                  type="button"
                  onClick={handleSwapFiat}
                  aria-label="Поменять валюты местами"
                  className="min-h-[40px] min-w-[40px] p-2.5 glass-control hover:border-accent text-slate-700 dark:text-slate-200 rounded-full transition-all"
                >
                  <ArrowLeftRight className="w-4 h-4" />
                </button>
              </div>

              {/* Target currency */}
              <div className="lg:col-span-4 space-y-1.5">
                <label
                  htmlFor="fiat-calc-to"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-300"
                >
                  В валюту
                </label>
                <select
                  id="fiat-calc-to"
                  value={fiatTo}
                  onChange={(e) => setFiatTo(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 text-sm font-semibold glass-input rounded-xl text-slate-900 dark:text-white cursor-pointer"
                >
                  {allFiatOptions.map((code) => {
                    const match = KNOWN_FIAT_CATALOG.find((k) => k.code === code);
                    return (
                      <option key={code} value={code} className="bg-slate-900 text-white">
                        {code} {match ? `— ${match.name}` : ''}
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>

            {/* Quick preset amount buttons */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-slate-500 dark:text-slate-400 mr-1">
                Быстрые суммы:
              </span>
              {[10, 50, 100, 300, 500, 1000, 5000].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setFiatCalcAmount(preset)}
                  className={`min-h-[30px] px-2.5 py-0.5 text-xs font-mono-num rounded-full transition-all ${
                    fiatCalcAmount === preset
                      ? 'glass-segment-active text-slate-900 dark:text-white font-semibold'
                      : 'glass-control text-slate-700 dark:text-slate-300 hover:border-accent'
                  }`}
                >
                  {preset.toLocaleString('ru-RU')}
                </button>
              ))}
            </div>

            {/* Live conversion result card */}
            <div className="p-4 sm:p-5 glass-track rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                  {fiatCalcAmount.toLocaleString('ru-RU')} {fiatFrom} =
                </div>
                <div className="flex items-baseline gap-2 flex-wrap">
                  <span className="text-2xl sm:text-3xl font-bold font-mono-num text-slate-900 dark:text-white">
                    {convertedFiatResult.toLocaleString('ru-RU', { maximumFractionDigits: 2 })}
                  </span>
                  <span className="text-lg font-bold text-accent">{fiatTo}</span>
                </div>
                <div className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400 pt-0.5">
                  Курс: 1 {fiatFrom} ≈ {fiatFromInTo.toLocaleString('ru-RU', { maximumFractionDigits: 4 })}{' '}
                  {fiatTo} · 1 {fiatTo} ≈ {fiatToInFrom.toLocaleString('ru-RU', { maximumFractionDigits: 4 })}{' '}
                  {fiatFrom}
                </div>
              </div>

              <div className="flex items-center gap-2 self-start sm:self-center shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    void handleCopyText(
                      `${fiatCalcAmount} ${fiatFrom} = ${convertedFiatResult} ${fiatTo}`,
                      'fiat'
                    )
                  }
                  className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium glass-control rounded-full text-slate-800 dark:text-slate-200 hover:border-accent transition-all"
                >
                  {fiatCopied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                      <span>Скопировано</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-slate-400" />
                      <span>Скопировать</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Crypto Converter View */}
        {calcTab === 'crypto' && (
          <div className="space-y-4">
            {/* Mode selection */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center gap-1 p-0.5 glass-track rounded-full">
                <button
                  type="button"
                  onClick={() => setCryptoCalcMode('crypto_to_fiat')}
                  aria-pressed={cryptoCalcMode === 'crypto_to_fiat'}
                  className={`min-h-[34px] sm:min-h-0 px-3 py-1 text-xs font-medium rounded-full transition-all ${
                    cryptoCalcMode === 'crypto_to_fiat'
                      ? 'glass-segment-active text-slate-900 dark:text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Криптовалюта → Валюта
                </button>
                <button
                  type="button"
                  onClick={() => setCryptoCalcMode('fiat_to_crypto')}
                  aria-pressed={cryptoCalcMode === 'fiat_to_crypto'}
                  className={`min-h-[34px] sm:min-h-0 px-3 py-1 text-xs font-medium rounded-full transition-all ${
                    cryptoCalcMode === 'fiat_to_crypto'
                      ? 'glass-segment-active text-slate-900 dark:text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Валюта → Криптовалюта
                </button>
              </div>

              <button
                type="button"
                onClick={handleSwapCryptoMode}
                className="min-h-[34px] inline-flex items-center gap-1 px-3 py-1 text-xs font-medium glass-control rounded-full text-slate-700 dark:text-slate-200"
              >
                <ArrowLeftRight className="w-3 h-3" />
                <span>Реверс</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
              {/* Amount input */}
              <div className="sm:col-span-5 space-y-1.5">
                <label
                  htmlFor="crypto-calc-amount"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-300"
                >
                  {cryptoCalcMode === 'crypto_to_fiat'
                    ? `Количество (${cryptoCalcAsset})`
                    : `Сумма в валюте (${cryptoCalcFiat})`}
                </label>
                <ClearableDecimalInput
                  id="crypto-calc-amount"
                  ariaLabel="Количество для криптокалькулятора"
                  value={cryptoCalcAmount}
                  placeholder={cryptoCalcMode === 'crypto_to_fiat' ? '1' : '1000'}
                  onCommit={(v) => setCryptoCalcAmount(Math.max(0, v))}
                  className="min-h-[44px] px-3.5 py-2 text-base font-semibold font-mono-num glass-input rounded-xl text-slate-900 dark:text-white"
                />
              </div>

              {/* Asset selector */}
              <div className="sm:col-span-3 space-y-1.5">
                <label
                  htmlFor="crypto-calc-asset"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-300"
                >
                  Криптомонета
                </label>
                <select
                  id="crypto-calc-asset"
                  value={cryptoCalcAsset}
                  onChange={(e) => setCryptoCalcAsset(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 text-sm font-semibold glass-input rounded-xl text-slate-900 dark:text-white cursor-pointer"
                >
                  {allCryptoOptions.map((sym) => {
                    const match = KNOWN_CRYPTO_CATALOG.find((k) => k.symbol === sym);
                    return (
                      <option key={sym} value={sym} className="bg-slate-900 text-white">
                        {sym} {match ? `(${match.name})` : ''}
                      </option>
                    );
                  })}
                </select>
              </div>

              {/* Fiat selector (RUB, BYN, USD, EUR) */}
              <div className="sm:col-span-4 space-y-1.5">
                <label
                  htmlFor="crypto-calc-fiat"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-300"
                >
                  Валюта расчёта
                </label>
                <select
                  id="crypto-calc-fiat"
                  value={cryptoCalcFiat}
                  onChange={(e) => setCryptoCalcFiat(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 text-sm font-semibold glass-input rounded-xl text-slate-900 dark:text-white cursor-pointer"
                >
                  {CRYPTO_QUOTE_OPTIONS.map((opt) => (
                    <option key={opt.code} value={opt.code} className="bg-slate-900 text-white">
                      {opt.symbol} {opt.label}
                    </option>
                  ))}
                  {allFiatOptions
                    .filter((c) => !CRYPTO_QUOTE_OPTIONS.some((o) => o.code === c))
                    .map((code) => (
                      <option key={code} value={code} className="bg-slate-900 text-white">
                        {code}
                      </option>
                    ))}
                </select>
              </div>
            </div>

            {/* Quick preset amount buttons for crypto */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-slate-500 dark:text-slate-400 mr-1">
                Быстрые суммы:
              </span>
              {(cryptoCalcMode === 'crypto_to_fiat'
                ? [0.01, 0.05, 0.1, 0.5, 1, 5, 10]
                : [100, 500, 1000, 5000, 10000, 50000]
              ).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setCryptoCalcAmount(preset)}
                  className={`min-h-[30px] px-2.5 py-0.5 text-xs font-mono-num rounded-full transition-all ${
                    cryptoCalcAmount === preset
                      ? 'glass-segment-active text-slate-900 dark:text-white font-semibold'
                      : 'glass-control text-slate-700 dark:text-slate-300 hover:border-accent'
                  }`}
                >
                  {preset.toLocaleString('ru-RU')}
                </button>
              ))}
            </div>

            {/* Live conversion result card for crypto */}
            <div className="p-4 sm:p-5 glass-track rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                  {cryptoCalcMode === 'crypto_to_fiat'
                    ? `${cryptoCalcAmount} ${cryptoCalcAsset} =`
                    : `${cryptoCalcAmount.toLocaleString('ru-RU')} ${cryptoCalcFiat} =`}
                </div>
                <div className="flex items-baseline gap-2 flex-wrap">
                  <span className="text-2xl sm:text-3xl font-bold font-mono-num text-slate-900 dark:text-white">
                    {convertedCryptoResult.toLocaleString('ru-RU', {
                      maximumFractionDigits: cryptoCalcMode === 'crypto_to_fiat' ? 2 : 6,
                    })}
                  </span>
                  <span className="text-lg font-bold text-accent">
                    {cryptoCalcMode === 'crypto_to_fiat' ? cryptoCalcFiat : cryptoCalcAsset}
                  </span>
                </div>
                <div className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400 pt-0.5">
                  Курс: 1 {cryptoCalcAsset} ={' '}
                  {cryptoUnitRateInFiat.toLocaleString('ru-RU', { maximumFractionDigits: 2 })}{' '}
                  {cryptoCalcFiat}{' '}
                  {cryptoRates[cryptoCalcAsset]
                    ? `· $${cryptoRates[cryptoCalcAsset].toLocaleString('en-US')}`
                    : ''}
                </div>
              </div>

              <div className="flex items-center gap-2 self-start sm:self-center shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    void handleCopyText(
                      cryptoCalcMode === 'crypto_to_fiat'
                        ? `${cryptoCalcAmount} ${cryptoCalcAsset} = ${convertedCryptoResult} ${cryptoCalcFiat}`
                        : `${cryptoCalcAmount} ${cryptoCalcFiat} = ${convertedCryptoResult} ${cryptoCalcAsset}`,
                      'crypto'
                    )
                  }
                  className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium glass-control rounded-full text-slate-800 dark:text-slate-200 hover:border-accent transition-all"
                >
                  {cryptoCopied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                      <span>Скопировано</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-slate-400" />
                      <span>Скопировать</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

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

              const showHundredHint =
                pairValue > 0 &&
                (pairValue < 0.08 || (row.code === 'RUB' && rateDirection === 'to_ref'));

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

      {/* Customizable Cryptocurrencies Table */}
      <section className="glass-panel rounded-2xl sm:rounded-3xl p-4 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-accent-soft flex items-center justify-center text-accent shrink-0">
              <Coins className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                {cryptoQuote === 'RUB' && 'Криптовалюты к российскому рублю (RUB ₽)'}
                {cryptoQuote === 'BYN' && 'Криптовалюты к белорусскому рублю (BYN Br)'}
                {cryptoQuote === 'USD' && 'Криптовалюты к доллару (USD $)'}
                {cryptoQuote === 'EUR' && 'Криптовалюты к евро (EUR €)'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Котировки монет с возможностью выбора расчётной валюты (рубль, доллар, евро)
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

        {/* Quote currency selector: RUB, BYN, USD, EUR */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-3 glass-track rounded-2xl">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300 px-1">
              Котировка крипты к:
            </span>
            <div className="inline-flex items-center gap-1 p-0.5 glass-track rounded-full">
              {CRYPTO_QUOTE_OPTIONS.map((opt) => {
                const active = cryptoQuote === opt.code;
                return (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => handleSelectCryptoQuote(opt.code)}
                    aria-pressed={active}
                    className={`min-h-[34px] sm:min-h-0 px-3 py-1 text-xs font-medium rounded-full transition-all ${
                      active
                        ? 'glass-segment-active text-slate-900 dark:text-white font-semibold'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {opt.symbol} {opt.code}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            {cryptoQuote === 'RUB' && '1 USD ≈ ' + Math.round(1 / (extendedFiatRates['RUB'] || 0.0102)) + ' ₽'}
            {cryptoQuote === 'BYN' && '1 USD ≈ ' + Math.round((1 / (extendedFiatRates['BYN'] || 0.33)) * 100) / 100 + ' Br'}
            {cryptoQuote === 'USD' && 'Базовая котировка в USD'}
            {cryptoQuote === 'EUR' && '1 EUR ≈ ' + Math.round((extendedFiatRates['EUR'] || 1.08) * 100) / 100 + ' $'}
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
              const priceInQuote = computeCryptoPriceInFiat(
                coin.symbol,
                cryptoQuote,
                cryptoRates,
                extendedFiatRates
              );

              // Secondary hints for other currencies
              const priceInRub =
                cryptoQuote !== 'RUB'
                  ? computeCryptoPriceInFiat(coin.symbol, 'RUB', cryptoRates, extendedFiatRates)
                  : null;
              const priceInByn =
                cryptoQuote !== 'BYN'
                  ? computeCryptoPriceInFiat(coin.symbol, 'BYN', cryptoRates, extendedFiatRates)
                  : null;

              return (
                <div key={coin.id} className="p-3.5 glass-control rounded-2xl space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <label
                        htmlFor={`crypto-rate-${coin.symbol}`}
                        className="block text-xs font-semibold font-mono-num text-slate-900 dark:text-white"
                      >
                        1 {coin.symbol} → {cryptoQuote}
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
                    ariaLabel={`1 ${coin.symbol} в ${cryptoQuote}`}
                    value={priceInQuote}
                    placeholder="0.00"
                    onCommit={(val) => {
                      const nextUsd = convertCryptoPriceFromFiatToUsd(
                        val,
                        cryptoQuote,
                        extendedFiatRates
                      );
                      onUpdateCryptoRate(coin.symbol, nextUsd);
                    }}
                    className="min-h-[40px] sm:min-h-0 px-3 py-1.5 text-sm font-mono-num glass-input rounded-xl text-slate-900 dark:text-white"
                  />

                  <div className="space-y-0.5 text-[11px] font-mono-num text-slate-500 dark:text-slate-400 truncate">
                    {cryptoQuote !== 'USD' && priceUsd > 0 && (
                      <div>≈ ${priceUsd.toLocaleString('en-US', { maximumFractionDigits: 2 })}</div>
                    )}
                    {priceInRub !== null && cryptoQuote !== 'RUB' && priceInRub > 0 && (
                      <div>≈ {priceInRub.toLocaleString('ru-RU', { maximumFractionDigits: 2 })} ₽</div>
                    )}
                    {priceInByn !== null && cryptoQuote === 'RUB' && priceInByn > 0 && (
                      <div>≈ {priceInByn.toLocaleString('ru-RU', { maximumFractionDigits: 2 })} Br</div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
