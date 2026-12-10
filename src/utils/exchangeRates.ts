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
  BYN: 0.3302946,
  EUR: 1.086834,
  RUB: 0.0121089,
  PLN: 0.2442231,
  GBP: 1.302517,
  CNY: 0.1497027,
  TRY: 0.0285,
  KZT: 0.002131,
  CHF: 1.170003,
  AED: 0.2723,
  GEL: 0.365,
  CZK: 0.0444207,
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
      result[c.code] = storePreciseRate(1 / num);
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
      next[code] = storePreciseRate(1 / num);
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
      next[upper] = storePreciseRate(1 / perUsd);
    }
  }
  return next;
}

function stripTags(raw: string): string {
  return raw.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

function parseLocalizedNumber(raw: string): number {
  const cleaned = raw.replace(/[\s\u00A0]+/g, '').replace(',', '.');
  const match = cleaned.match(/-?\d+(?:\.\d+)?/);
  if (!match) return NaN;
  return Number(match[0]);
}

/**
 * Parses HTML from https://myfin.by/bank/kursy_valjut_nbrb into:
 * `perUnitByn` -> USD-normalized `1 CODE in USD` map.
 * Each row has [Currency name, Rate today, Rate tomorrow, Code, Units].
 */
export function parseMyfinNbrbHtml(
  html: string,
  fallback: Record<string, number> = EXTENDED_FIAT_DEFAULTS_TO_USD
): { extendedFiat: Record<string, number>; matchedCount: number } | null {
  if (!html || typeof html !== 'string') return null;
  const rowMatches = html.match(/<tr[^>]*>[\s\S]*?<\/tr>/gi);
  if (!rowMatches || rowMatches.length === 0) return null;

  const bynPerUnit: Record<string, number> = {};
  for (const rowHtml of rowMatches) {
    const tdMatches = [...rowHtml.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)];
    if (tdMatches.length < 5) continue;
    const rateText = stripTags(tdMatches[1][1]);
    const codeText = stripTags(tdMatches[3][1]).toUpperCase();
    const unitsText = stripTags(tdMatches[4][1]);

    if (!/^[A-Z]{3}$/.test(codeText)) continue;
    const rateVal = parseLocalizedNumber(rateText);
    const unitsVal = parseLocalizedNumber(unitsText);
    if (Number.isFinite(rateVal) && rateVal > 0 && Number.isFinite(unitsVal) && unitsVal > 0) {
      bynPerUnit[codeText] = rateVal / unitsVal;
    }
  }

  const usdToByn = bynPerUnit.USD;
  if (!Number.isFinite(usdToByn) || usdToByn <= 0) return null;

  const next: Record<string, number> = {
    ...fallback,
    USD: 1,
    BYN: storePreciseRate(1 / usdToByn),
  };

  let matchedCount = 1; // USD + BYN
  for (const [code, bynVal] of Object.entries(bynPerUnit)) {
    if (code === 'USD' || code === 'BYN') continue;
    next[code] = storePreciseRate(bynVal / usdToByn);
    matchedCount += 1;
  }

  return matchedCount >= 3 ? { extendedFiat: next, matchedCount } : null;
}

/**
 * Parses HTML from https://myfin.by/crypto-rates into symbol -> USD price map.
 */
export function parseMyfinCryptoHtml(html: string): Record<string, number> {
  const out: Record<string, number> = {};
  if (!html || typeof html !== 'string') return out;

  const chunks = html.split(/products-table__body-item["'\s]/i).slice(1);
  for (const chunk of chunks) {
    const symMatch = chunk.match(/class="crypto__abbr"[^>]*>([^<]+)</i);
    const priceMatch = chunk.match(/--cost"[^>]*>[\s\S]*?class="accent"[^>]*>([^<]+)</i);
    if (!symMatch || !priceMatch) continue;
    const symbol = symMatch[1].trim().toUpperCase();
    const usdPrice = parseLocalizedNumber(priceMatch[1]);
    if (/^[A-Z0-9]{2,10}$/.test(symbol) && Number.isFinite(usdPrice) && usdPrice > 0) {
      out[symbol] = storePreciseRate(usdPrice);
    }
  }
  return out;
}

/**
 * Parses official NBRB JSON (https://api.nbrb.by/exrates/rates?periodicity=0) as seamless Belarus mirror
 * if myfin.by HTML is temporarily unreachable.
 */
export function parseNbrbApiRates(
  rows: unknown,
  fallback: Record<string, number> = EXTENDED_FIAT_DEFAULTS_TO_USD
): Record<string, number> | null {
  if (!Array.isArray(rows)) return null;
  const bynPerUnit: Record<string, number> = {};
  for (const item of rows) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as {
      Cur_Abbreviation?: unknown;
      Cur_Scale?: unknown;
      Cur_OfficialRate?: unknown;
    };
    const code = typeof rec.Cur_Abbreviation === 'string' ? rec.Cur_Abbreviation.toUpperCase() : '';
    const scale = Number(rec.Cur_Scale);
    const rate = Number(rec.Cur_OfficialRate);
    if (/^[A-Z]{3}$/.test(code) && scale > 0 && rate > 0) {
      bynPerUnit[code] = rate / scale;
    }
  }
  const usdToByn = bynPerUnit.USD;
  if (!usdToByn || usdToByn <= 0) return null;

  const next: Record<string, number> = {
    ...fallback,
    USD: 1,
    BYN: storePreciseRate(1 / usdToByn),
  };
  for (const [code, bynVal] of Object.entries(bynPerUnit)) {
    if (code === 'USD' || code === 'BYN') continue;
    next[code] = storePreciseRate(bynVal / usdToByn);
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
    const timer = setTimeout(() => controller.abort(), 7000);
    try {
      const res = await fetch(url, { signal: controller.signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } finally {
      clearTimeout(timer);
    }
  };

  const tryFetchText = async (url: string): Promise<string> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7500);
    try {
      const res = await fetch(url, { signal: controller.signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.text();
    } finally {
      clearTimeout(timer);
    }
  };

  let coreRates: ExchangeRates | null = null;
  let extendedFiat: Record<string, number> = { ...fallbackExtendedFiat, ...fallback, USD: 1 };
  let cryptoRates: Record<string, number> = { ...fallbackCrypto };
  const myfinFetchedCodes = new Set<string>();
  const myfinCryptoMatched = new Set<string>();
  let source = '';

  // 1. Primary source requested by user: https://myfin.by/
  try {
    const [nbrbHtml, cryptoHtml] = await Promise.all([
      tryFetchText('https://myfin.by/bank/kursy_valjut_nbrb'),
      tryFetchText('https://myfin.by/crypto-rates').catch(() => ''),
    ]);

    const parsedMyfinFiat = parseMyfinNbrbHtml(nbrbHtml, extendedFiat);
    if (parsedMyfinFiat) {
      extendedFiat = parsedMyfinFiat.extendedFiat;
      for (const code of Object.keys(parsedMyfinFiat.extendedFiat)) {
        myfinFetchedCodes.add(code);
      }
      coreRates = extractCoreExchangeRates(extendedFiat, fallback);
      source = 'myfin.by';
    }

    if (cryptoHtml) {
      const parsedCrypto = parseMyfinCryptoHtml(cryptoHtml);
      for (const [sym, priceUsd] of Object.entries(parsedCrypto)) {
        cryptoRates[sym] = priceUsd;
        myfinCryptoMatched.add(sym);
      }
    }
  } catch {
    // Continue to Belarus NBRB / open mirrors below
  }

  // 2. Fallback Belarus official NBRB JSON API if myfin.by HTML failed
  if (!coreRates) {
    try {
      const nbrbJson = await tryFetchJson('https://api.nbrb.by/exrates/rates?periodicity=0');
      const parsedNbrb = parseNbrbApiRates(nbrbJson, extendedFiat);
      if (parsedNbrb) {
        extendedFiat = parsedNbrb;
        for (const code of Object.keys(parsedNbrb)) {
          myfinFetchedCodes.add(code);
        }
        coreRates = extractCoreExchangeRates(extendedFiat, fallback);
        source = 'myfin.by / НБРБ';
      }
    } catch {
      // Continue to open mirrors
    }
  }

  // 3. Fill any missing exotic fiat currencies or missing crypto tickers (e.g. TON, USDT, BNB)
  try {
    const missingCrypto = cryptoSymbols.filter((s) => !myfinCryptoMatched.has(s.toUpperCase()));
    if (!coreRates || missingCrypto.length > 0) {
      const mirrorData = (await tryFetchJson(
        'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json'
      )) as { usd?: Record<string, unknown> };

      if (mirrorData?.usd) {
        const parsedExtraFiat = parseExtendedFiatRates(mirrorData.usd, extendedFiat);
        for (const [code, val] of Object.entries(parsedExtraFiat)) {
          if (!myfinFetchedCodes.has(code)) {
            extendedFiat[code] = val;
          }
        }
        if (!coreRates) {
          const parsedMirror = parseUsdRatesToBaseUsd(mirrorData.usd, fallback);
          if (parsedMirror) {
            coreRates = parsedMirror;
            source = 'currency-api';
          }
        }
        for (const sym of missingCrypto) {
          const upper = sym.toUpperCase();
          const rawVal = mirrorData.usd[upper.toLowerCase()] ?? mirrorData.usd[upper];
          const perUsd = Number(rawVal);
          if (Number.isFinite(perUsd) && perUsd > 0) {
            cryptoRates[upper] = storePreciseRate(1 / perUsd);
            myfinCryptoMatched.add(upper);
          }
        }
      }
    }
  } catch {
    // Try open.er-api.com fallback for fiat if jsDelivr failed
    if (!coreRates) {
      try {
        const data = (await tryFetchJson('https://open.er-api.com/v6/latest/USD')) as {
          rates?: Record<string, unknown>;
        };
        const parsed = parseUsdRatesToBaseUsd(data?.rates, fallback);
        if (parsed) {
          coreRates = parsed;
          extendedFiat = parseExtendedFiatRates(data?.rates, extendedFiat);
          source = 'open.er-api.com';
        }
      } catch {
        // Ignore
      }
    }
  }

  // 4. Fill remaining crypto symbols from myfin.by page 2 and tonapi.io (TON), avoiding rate-limited CoinGecko
  const stillMissingCrypto = cryptoSymbols.filter((s) => !myfinCryptoMatched.has(s.toUpperCase()));
  if (stillMissingCrypto.length > 0) {
    try {
      const page2Html = await tryFetchText('https://myfin.by/crypto-rates?page=2');
      const parsedP2 = parseMyfinCryptoHtml(page2Html);
      for (const [sym, priceUsd] of Object.entries(parsedP2)) {
        if (!myfinCryptoMatched.has(sym)) {
          cryptoRates[sym] = priceUsd;
          myfinCryptoMatched.add(sym);
        }
      }
    } catch {
      // Ignore
    }

    if (!myfinCryptoMatched.has('TON') && stillMissingCrypto.some((s) => s.toUpperCase() === 'TON')) {
      try {
        const tonData = (await tryFetchJson(
          'https://tonapi.io/v2/rates?tokens=ton&currencies=usd'
        )) as { rates?: { TON?: { prices?: { USD?: number } } } };
        const tonUsd = Number(tonData?.rates?.TON?.prices?.USD);
        if (Number.isFinite(tonUsd) && tonUsd > 0) {
          cryptoRates.TON = storePreciseRate(tonUsd);
          myfinCryptoMatched.add('TON');
        }
      } catch {
        // Retain fallback TON price
      }
    }
  }

  if (!coreRates) {
    throw new Error('Не удалось загрузить свежие курсы валют с myfin.by.');
  }

  return {
    rates: coreRates,
    extendedFiatRates: extendedFiat,
    cryptoRates,
    updatedAt: new Date().toISOString(),
    source: source || 'myfin.by',
  };
}
