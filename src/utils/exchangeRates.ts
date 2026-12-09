import { CURRENCIES, ExchangeRates } from '../types/debt';
import { DEFAULT_EXCHANGE_RATES_TO_USD } from './debtMath';

export type RateAnchorCode = 'BYN' | 'RUB' | 'USD';
export type RateDirectionMode = 'to_ref' | 'from_ref';
export type CryptoQuoteCode = 'RUB' | 'BYN' | 'USD' | 'EUR';

export const CRYPTO_QUOTE_OPTIONS: { code: CryptoQuoteCode; label: string; symbol: string }[] = [
  { code: 'RUB', label: 'Российский рубль (RUB)', symbol: '₽' },
  { code: 'BYN', label: 'Белорусский рубль (BYN)', symbol: 'Br' },
  { code: 'USD', label: 'Доллар США (USD)', symbol: '$' },
  { code: 'EUR', label: 'Евро (EUR)', symbol: '€' },
];

export interface CustomFiatRow {
  id: string;
  code: string;
  name: string;
}

export interface CustomCryptoItem {
  id: string;
  symbol: string;
  name: string;
}

export const KNOWN_FIAT_CATALOG: { code: string; name: string }[] = [
  { code: 'USD', name: 'Доллар США' },
  { code: 'EUR', name: 'Евро' },
  { code: 'BYN', name: 'Белорусский рубль' },
  { code: 'RUB', name: 'Российский рубль' },
  { code: 'PLN', name: 'Польский злотый' },
  { code: 'GBP', name: 'Фунт стерлингов' },
  { code: 'CNY', name: 'Китайский юань' },
  { code: 'TRY', name: 'Турецкая лира' },
  { code: 'KZT', name: 'Казахстанский тенге' },
  { code: 'CHF', name: 'Швейцарский франк' },
  { code: 'AED', name: 'Дирхам ОАЭ' },
  { code: 'GEL', name: 'Грузинский лари' },
  { code: 'CZK', name: 'Чешская крона' },
];

export const EXTENDED_FIAT_DEFAULTS_TO_USD: Record<string, number> = {
  USD: 1,
  BYN: 0.33003,
  EUR: 1.08,
  RUB: 0.0102,
  PLN: 0.25,
  GBP: 1.27,
  CNY: 0.138,
  TRY: 0.0285,
  KZT: 0.00195,
  CHF: 1.13,
  AED: 0.2723,
  GEL: 0.365,
  CZK: 0.042,
};

export const DEFAULT_CUSTOM_FIAT_ROWS: CustomFiatRow[] = [
  { id: 'fiat_usd', code: 'USD', name: 'Доллар США' },
  { id: 'fiat_eur', code: 'EUR', name: 'Евро' },
  { id: 'fiat_rub', code: 'RUB', name: 'Российский рубль' },
  { id: 'fiat_pln', code: 'PLN', name: 'Польский злотый' },
  { id: 'fiat_byn', code: 'BYN', name: 'Белорусский рубль' },
];

export const KNOWN_CRYPTO_CATALOG: { symbol: string; name: string; coingeckoId?: string }[] = [
  { symbol: 'BTC', name: 'Bitcoin', coingeckoId: 'bitcoin' },
  { symbol: 'ETH', name: 'Ethereum', coingeckoId: 'ethereum' },
  { symbol: 'USDT', name: 'Tether', coingeckoId: 'tether' },
  { symbol: 'TON', name: 'Toncoin', coingeckoId: 'the-open-network' },
  { symbol: 'SOL', name: 'Solana', coingeckoId: 'solana' },
  { symbol: 'BNB', name: 'BNB', coingeckoId: 'binancecoin' },
  { symbol: 'XRP', name: 'XRP', coingeckoId: 'ripple' },
  { symbol: 'TRX', name: 'TRON', coingeckoId: 'tron' },
  { symbol: 'DOGE', name: 'Dogecoin', coingeckoId: 'dogecoin' },
  { symbol: 'LTC', name: 'Litecoin', coingeckoId: 'litecoin' },
];

export const DEFAULT_CRYPTO_ITEMS: CustomCryptoItem[] = [
  { id: 'cr_btc', symbol: 'BTC', name: 'Bitcoin' },
  { id: 'cr_eth', symbol: 'ETH', name: 'Ethereum' },
  { id: 'cr_usdt', symbol: 'USDT', name: 'Tether' },
  { id: 'cr_ton', symbol: 'TON', name: 'Toncoin' },
  { id: 'cr_sol', symbol: 'SOL', name: 'Solana' },
];

export const DEFAULT_CRYPTO_USD_PRICES: Record<string, number> = {
  BTC: 96500,
  ETH: 3420,
  USDT: 1,
  TON: 5.45,
  SOL: 215,
  BNB: 645,
  XRP: 2.25,
  TRX: 0.25,
  DOGE: 0.38,
  LTC: 112,
};

export function roundRate(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  if (value >= 100) return Math.round((value + Number.EPSILON) * 100) / 100;
  if (value >= 1) return Math.round((value + Number.EPSILON) * 10000) / 10000;
  return Math.round((value + Number.EPSILON) * 100000) / 100000;
}

export function computePairRateValue(
  pairCode: string,
  anchorCode: RateAnchorCode,
  direction: RateDirectionMode,
  fiatRatesToUsd: Record<string, number>
): number {
  const pairUsd = fiatRatesToUsd[pairCode] ?? EXTENDED_FIAT_DEFAULTS_TO_USD[pairCode] ?? 1;
  const anchorUsd = fiatRatesToUsd[anchorCode] ?? EXTENDED_FIAT_DEFAULTS_TO_USD[anchorCode] ?? 1;
  if (pairUsd <= 0 || anchorUsd <= 0) return 0;
  const raw = direction === 'to_ref' ? pairUsd / anchorUsd : anchorUsd / pairUsd;
  return roundRate(raw);
}

function storePreciseRate(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Number(value.toPrecision(7));
}

export function applyEditedPairRateValue(
  pairCode: string,
  anchorCode: RateAnchorCode,
  direction: RateDirectionMode,
  newValue: number,
  fiatRatesToUsd: Record<string, number>
): Record<string, number> {
  if (!Number.isFinite(newValue) || newValue <= 0 || pairCode === anchorCode) {
    return fiatRatesToUsd;
  }
  const next: Record<string, number> = { ...fiatRatesToUsd, USD: 1 };
  const anchorUsd = next[anchorCode] ?? EXTENDED_FIAT_DEFAULTS_TO_USD[anchorCode] ?? 1;

  if (anchorCode === 'USD') {
    next[pairCode] =
      direction === 'to_ref' ? storePreciseRate(newValue) : storePreciseRate(1 / newValue);
    return next;
  }

  if (pairCode === 'USD') {
    next[anchorCode] =
      direction === 'to_ref' ? storePreciseRate(1 / newValue) : storePreciseRate(newValue);
    return next;
  }

  next[pairCode] =
    direction === 'to_ref'
      ? storePreciseRate(newValue * anchorUsd)
      : storePreciseRate(anchorUsd / newValue);
  return next;
}

export function extractCoreExchangeRates(
  allFiatRatesToUsd: Record<string, number>,
  fallback: ExchangeRates = DEFAULT_EXCHANGE_RATES_TO_USD
): ExchangeRates {
  const result: ExchangeRates = { ...fallback, USD: 1 };
  for (const c of CURRENCIES) {
    if (c.code === 'USD') continue;
    const v = allFiatRatesToUsd[c.code];
    if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
      result[c.code] = v;
    }
  }
  return result;
}

/**
 * Live conversion between two fiat currencies:
 * e.g. 100 USD -> 303 BYN (when 1 BYN = 0.33 USD, so 1 USD = 3.03 BYN).
 */
export function convertFiatAmount(
  amount: number,
  fromCode: string,
  toCode: string,
  fiatRatesToUsd: Record<string, number>
): number {
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  const fromUpper = fromCode.trim().toUpperCase();
  const toUpper = toCode.trim().toUpperCase();
  if (fromUpper === toUpper) return roundRate(amount);

  const fromUsd = fiatRatesToUsd[fromUpper] ?? EXTENDED_FIAT_DEFAULTS_TO_USD[fromUpper] ?? 1;
  const toUsd = fiatRatesToUsd[toUpper] ?? EXTENDED_FIAT_DEFAULTS_TO_USD[toUpper] ?? 1;
  if (fromUsd <= 0 || toUsd <= 0) return 0;

  return roundRate(amount * (fromUsd / toUsd));
}

/**
 * Price of 1 unit of cryptocurrency quoted in any fiat currency (RUB, BYN, USD, EUR, etc.)
 */
export function computeCryptoPriceInFiat(
  symbol: string,
  fiatCode: string,
  cryptoRatesUsd: Record<string, number>,
  fiatRatesToUsd: Record<string, number>
): number {
  const sym = symbol.trim().toUpperCase();
  const priceUsd = cryptoRatesUsd[sym] ?? DEFAULT_CRYPTO_USD_PRICES[sym] ?? 0;
  if (priceUsd <= 0) return 0;

  const fiatUpper = fiatCode.trim().toUpperCase();
  const fiatUsd = fiatRatesToUsd[fiatUpper] ?? EXTENDED_FIAT_DEFAULTS_TO_USD[fiatUpper] ?? 1;
  if (fiatUsd <= 0) return 0;

  return roundRate(priceUsd / fiatUsd);
}

/**
 * Converts a fiat price of crypto back into USD for storage.
 * e.g. 100 RUB for USDT where 1 RUB = 0.0102 USD -> 1.02 USD
 */
export function convertCryptoPriceFromFiatToUsd(
  fiatPrice: number,
  fiatCode: string,
  fiatRatesToUsd: Record<string, number>
): number {
  if (!Number.isFinite(fiatPrice) || fiatPrice <= 0) return 0;
  const fiatUpper = fiatCode.trim().toUpperCase();
  const fiatUsd = fiatRatesToUsd[fiatUpper] ?? EXTENDED_FIAT_DEFAULTS_TO_USD[fiatUpper] ?? 1;
  return roundRate(fiatPrice * fiatUsd);
}

/**
 * Converts a crypto amount into fiat (e.g. 0.05 BTC in RUB).
 */
export function convertCryptoToFiat(
  cryptoAmount: number,
  cryptoSymbol: string,
  fiatCode: string,
  cryptoRatesUsd: Record<string, number>,
  fiatRatesToUsd: Record<string, number>
): number {
  if (!Number.isFinite(cryptoAmount) || cryptoAmount <= 0) return 0;
  const unitPriceFiat = computeCryptoPriceInFiat(cryptoSymbol, fiatCode, cryptoRatesUsd, fiatRatesToUsd);
  return roundRate(cryptoAmount * unitPriceFiat);
}

/**
 * Converts a fiat amount into crypto (e.g. 10 000 RUB in USDT).
 */
export function convertFiatToCrypto(
  fiatAmount: number,
  fiatCode: string,
  cryptoSymbol: string,
  cryptoRatesUsd: Record<string, number>,
  fiatRatesToUsd: Record<string, number>
): number {
  if (!Number.isFinite(fiatAmount) || fiatAmount <= 0) return 0;
  const unitPriceFiat = computeCryptoPriceInFiat(cryptoSymbol, fiatCode, cryptoRatesUsd, fiatRatesToUsd);
  if (unitPriceFiat <= 0) return 0;
  const raw = fiatAmount / unitPriceFiat;
  if (raw >= 100) return roundRate(raw);
  if (raw >= 1) return Math.round((raw + Number.EPSILON) * 10000) / 10000;
  return Math.round((raw + Number.EPSILON) * 1000000) / 1000000;
}

/**
 * Converts a USD-base map (how many units of currency X per 1 USD)
 * into our app's `1 X in USD` ExchangeRates object.
 */
export function parseUsdRatesToBaseUsd(
  rawRates: Record<string, unknown> | null | undefined,
  fallback: ExchangeRates = DEFAULT_EXCHANGE_RATES_TO_USD
): ExchangeRates | null {
  if (!rawRates || typeof rawRates !== 'object') return null;

  const result: ExchangeRates = { ...fallback, USD: 1 };
  let matchedCount = 0;

  for (const c of CURRENCIES) {
    if (c.code === 'USD') continue;
    const rawVal = rawRates[c.code] ?? rawRates[c.code.toLowerCase()];
    const num = Number(rawVal);
    if (Number.isFinite(num) && num > 0) {
      result[c.code] = roundRate(1 / num);
      matchedCount += 1;
    }
  }

  return matchedCount >= 3 ? result : null;
}

export function parseExtendedFiatRates(
  rawRates: Record<string, unknown> | null | undefined,
  fallback: Record<string, number> = EXTENDED_FIAT_DEFAULTS_TO_USD
): Record<string, number> {
  const next: Record<string, number> = { ...fallback, USD: 1 };
  if (!rawRates || typeof rawRates !== 'object') return next;

  for (const [k, v] of Object.entries(rawRates)) {
    const code = k.toUpperCase();
    if (!/^[A-Z]{2,5}$/.test(code) || code === 'USD') continue;
    const num = Number(v);
    if (Number.isFinite(num) && num > 0) {
      next[code] = roundRate(1 / num);
    }
  }
  return next;
}

export function parseCryptoUsdFromCurrencyApi(
  rawUsdMap: Record<string, unknown> | null | undefined,
  symbols: string[],
  fallback: Record<string, number> = DEFAULT_CRYPTO_USD_PRICES
): Record<string, number> {
  const next: Record<string, number> = { ...fallback };
  if (!rawUsdMap || typeof rawUsdMap !== 'object') return next;

  for (const sym of symbols) {
    const upper = sym.toUpperCase();
    const rawVal = rawUsdMap[upper.toLowerCase()] ?? rawUsdMap[upper];
    const perUsd = Number(rawVal);
    if (Number.isFinite(perUsd) && perUsd > 0) {
      next[upper] = roundRate(1 / perUsd);
    }
  }
  return next;
}

export async function fetchLatestExchangeRates(
  fallback: ExchangeRates = DEFAULT_EXCHANGE_RATES_TO_USD,
  fallbackExtendedFiat: Record<string, number> = EXTENDED_FIAT_DEFAULTS_TO_USD,
  fallbackCrypto: Record<string, number> = DEFAULT_CRYPTO_USD_PRICES,
  cryptoSymbols: string[] = DEFAULT_CRYPTO_ITEMS.map((c) => c.symbol)
): Promise<{
  rates: ExchangeRates;
  extendedFiatRates: Record<string, number>;
  cryptoRates: Record<string, number>;
  updatedAt: string;
  source: string;
}> {
  const tryFetchJson = async (url: string): Promise<unknown> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6500);
    try {
      const res = await fetch(url, { signal: controller.signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } finally {
      clearTimeout(timer);
    }
  };

  let coreRates: ExchangeRates | null = null;
  let extendedFiat: Record<string, number> = { ...fallbackExtendedFiat, ...fallback, USD: 1 };
  let cryptoRates: Record<string, number> = { ...fallbackCrypto };
  let source = '';

  // Primary fiat: open.er-api.com (CORS enabled)
  try {
    const data = (await tryFetchJson('https://open.er-api.com/v6/latest/USD')) as {
      result?: string;
      rates?: Record<string, unknown>;
    };
    const parsed = parseUsdRatesToBaseUsd(data?.rates, fallback);
    if (parsed) {
      coreRates = parsed;
      extendedFiat = parseExtendedFiatRates(data?.rates, extendedFiat);
      source = 'open.er-api.com';
    }
  } catch {
    // Continue to mirror
  }

  // jsDelivr currency-api returns both all fiat currencies AND cryptocurrencies vs USD
  try {
    const mirrorData = (await tryFetchJson(
      'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json'
    )) as { usd?: Record<string, unknown> };

    if (mirrorData?.usd) {
      if (!coreRates) {
        const parsedMirror = parseUsdRatesToBaseUsd(mirrorData.usd, fallback);
        if (parsedMirror) {
          coreRates = parsedMirror;
          extendedFiat = parseExtendedFiatRates(mirrorData.usd, extendedFiat);
          source = 'currency-api';
        }
      }
      cryptoRates = parseCryptoUsdFromCurrencyApi(mirrorData.usd, cryptoSymbols, cryptoRates);
      if (source && !source.includes('crypto')) {
        source = `${source} + crypto`;
      }
    }
  } catch {
    // Try CoinGecko simple price fallback for known coins if jsDelivr failed
    try {
      const ids = KNOWN_CRYPTO_CATALOG.filter((k) =>
        cryptoSymbols.some((s) => s.toUpperCase() === k.symbol) && k.coingeckoId
      )
        .map((k) => k.coingeckoId!)
        .join(',');
      if (ids) {
        const cgData = (await tryFetchJson(
          `https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(ids)}&vs_currencies=usd`
        )) as Record<string, { usd?: number }>;
        for (const k of KNOWN_CRYPTO_CATALOG) {
          if (k.coingeckoId && cgData?.[k.coingeckoId]?.usd) {
            cryptoRates[k.symbol] = roundRate(Number(cgData[k.coingeckoId].usd));
          }
        }
      }
    } catch {
      // Retain existing crypto fallback prices
    }
  }

  if (!coreRates) {
    throw new Error('Не удалось загрузить свежие курсы валют.');
  }

  return {
    rates: coreRates,
    extendedFiatRates: extendedFiat,
    cryptoRates,
    updatedAt: new Date().toISOString(),
    source: source || 'open.er-api.com',
  };
}
