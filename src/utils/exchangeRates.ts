import { CURRENCIES, ExchangeRates } from '../types/debt';
import { DEFAULT_EXCHANGE_RATES_TO_USD } from './debtMath';

function roundRate(value: number): number {
  return Math.round((value + Number.EPSILON) * 100000) / 100000;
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

export async function fetchLatestExchangeRates(
  fallback: ExchangeRates = DEFAULT_EXCHANGE_RATES_TO_USD
): Promise<{ rates: ExchangeRates; updatedAt: string; source: string }> {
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

  // Primary: open.er-api.com (CORS enabled, supports BYN/USD/EUR/RUB/PLN/UAH)
  try {
    const data = (await tryFetchJson('https://open.er-api.com/v6/latest/USD')) as {
      result?: string;
      rates?: Record<string, unknown>;
    };
    const parsed = parseUsdRatesToBaseUsd(data?.rates, fallback);
    if (parsed) {
      return {
        rates: parsed,
        updatedAt: new Date().toISOString(),
        source: 'open.er-api.com',
      };
    }
  } catch {
    // Fall through to mirror
  }

  // Fallback: fawazahmed0 currency-api via jsDelivr CDN
  const mirrorData = (await tryFetchJson(
    'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json'
  )) as { usd?: Record<string, unknown> };
  const parsedMirror = parseUsdRatesToBaseUsd(mirrorData?.usd, fallback);
  if (!parsedMirror) {
    throw new Error('Не удалось распознать актуальные курсы валют.');
  }

  return {
    rates: parsedMirror,
    updatedAt: new Date().toISOString(),
    source: 'currency-api',
  };
}
