import {
  Category,
  CategoryStatItem,
  CURRENCIES,
  CurrencyBalance,
  CurrencyCode,
  DebtTransaction,
  ExchangeRates,
  PeriodPersonCurrencyRow,
  Person,
  PersonBalanceSummary,
  PersonStatItem,
  RepaymentSchedule,
  TransactionType,
} from '../types/debt';

export const DEFAULT_EXCHANGE_RATES_TO_USD: ExchangeRates = {
  USD: 1,
  EUR: 1.08,
  BYN: 0.33003,
  RUB: 0.0102,
  PLN: 0.25,
};

export function roundCents(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function computeBulkSplit(params: {
  amount: number;
  selectedCount: number;
  splitMode: 'each' | 'divide';
  includeMe: boolean;
}): { perPerson: number; totalForOthers: number; divisor: number } {
  const { amount, selectedCount, splitMode, includeMe } = params;
  if (!Number.isFinite(amount) || amount <= 0 || selectedCount <= 0) {
    return { perPerson: 0, totalForOthers: 0, divisor: 0 };
  }
  if (splitMode === 'each') {
    const perPerson = roundCents(amount);
    return {
      perPerson,
      totalForOthers: roundCents(perPerson * selectedCount),
      divisor: selectedCount,
    };
  }
  const divisor = includeMe ? selectedCount + 1 : selectedCount;
  const perPerson = roundCents(amount / divisor);
  return {
    perPerson,
    totalForOthers: roundCents(perPerson * selectedCount),
    divisor,
  };
}

export function convertCurrency(
  amount: number,
  from: CurrencyCode,
  to: CurrencyCode,
  rates: ExchangeRates = DEFAULT_EXCHANGE_RATES_TO_USD
): number {
  if (from === to) return roundCents(amount);
  const fromRate = rates[from] || 1;
  const toRate = rates[to] || 1;
  const usdValue = amount * fromRate;
  return roundCents(usdValue / toRate);
}

export function getTransactionSignedDelta(type: TransactionType, amount: number): number {
  const safeAmount = Math.abs(roundCents(amount));
  switch (type) {
    case 'lent':
    case 'i_returned':
      return safeAmount;
    case 'returned_to_me':
    case 'i_borrowed':
      return -safeAmount;
  }
}

export function getDirection(net: number): 'owed_to_me' | 'i_owe' | 'settled' {
  const rounded = roundCents(net);
  if (rounded > 0) return 'owed_to_me';
  if (rounded < 0) return 'i_owe';
  return 'settled';
}

export function formatMoney(amount: number, currency: CurrencyCode): string {
  const rounded = roundCents(amount);
  const formatted = rounded.toLocaleString('ru-RU', {
    minimumFractionDigits: Number.isInteger(rounded) ? 0 : 2,
    maximumFractionDigits: 2,
  });
  const sym = CURRENCIES.find((c) => c.code === currency)?.code ?? currency;
  return `${formatted} ${sym}`;
}

export function formatMoneyFixed2(amount: number, currency: CurrencyCode): string {
  const rounded = roundCents(amount);
  const formatted = rounded.toLocaleString('ru-RU', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${formatted} ${currency}`;
}

export function computeDebtDuration(
  personTxs: DebtTransaction[],
  baseCurrency: CurrencyCode,
  rates: ExchangeRates = DEFAULT_EXCHANGE_RATES_TO_USD,
  referenceDateISO: string = new Date().toISOString().slice(0, 10)
): { debtSinceDate: string | null; debtDays: number } {
  if (personTxs.length === 0) return { debtSinceDate: null, debtDays: 0 };

  // Sort chronologically; on same date, process debts before repayments so same-day settlements clear cleanly
  const sorted = personTxs.slice().sort((a, b) => {
    const cmp = a.date.localeCompare(b.date);
    if (cmp !== 0) return cmp;
    const order = (t: DebtTransaction['type']) =>
      t === 'lent' || t === 'i_borrowed' ? 0 : 1;
    return order(a.type) - order(b.type);
  });

  let runningBase = 0;
  let owedToMeSince: string | null = null;
  let iOweSince: string | null = null;

  for (const tx of sorted) {
    const delta = convertCurrency(
      getTransactionSignedDelta(tx.type, tx.amount),
      tx.currency,
      baseCurrency,
      rates
    );
    const prev = runningBase;
    runningBase = roundCents(runningBase + delta);

    if (runningBase > 0) {
      if (prev <= 0 || !owedToMeSince) {
        owedToMeSince = tx.date;
      }
      iOweSince = null;
    } else if (runningBase < 0) {
      if (prev >= 0 || !iOweSince) {
        iOweSince = tx.date;
      }
      owedToMeSince = null;
    } else {
      owedToMeSince = null;
      iOweSince = null;
    }
  }

  const sinceDate = runningBase > 0 ? owedToMeSince : runningBase < 0 ? iOweSince : null;
  if (!sinceDate) return { debtSinceDate: null, debtDays: 0 };

  const startMs = Date.parse(`${sinceDate}T00:00:00Z`);
  const refMs = Date.parse(`${referenceDateISO}T00:00:00Z`);
  if (!Number.isFinite(startMs) || !Number.isFinite(refMs)) {
    return { debtSinceDate: sinceDate, debtDays: 0 };
  }
  const diffDays = Math.max(0, Math.floor((refMs - startMs) / 86400000));
  return { debtSinceDate: sinceDate, debtDays: diffDays };
}

export function formatDurationRu(days: number): string {
  if (days <= 0) return 'сегодня';
  if (days < 30) return `${days} дн.`;
  const months = Math.floor(days / 30);
  const rem = days % 30;
  if (rem === 0) return `${months} мес.`;
  return `${months} мес. ${rem} дн.`;
}

export function formatDateRu(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}.${parts[1]}.${parts[0]}`;
}

export function computePersonBalances(
  people: Person[],
  transactions: DebtTransaction[],
  baseCurrency: CurrencyCode,
  rates: ExchangeRates = DEFAULT_EXCHANGE_RATES_TO_USD,
  referenceDateISO: string = new Date().toISOString().slice(0, 10)
): PersonBalanceSummary[] {
  return people.map((person) => {
    const personTxs = transactions.filter((t) => t.personId === person.id);
    const currencyMap = new Map<CurrencyCode, number>();

    let lastActivityDate = '';
    for (const tx of personTxs) {
      const prev = currencyMap.get(tx.currency) ?? 0;
      const next = roundCents(prev + getTransactionSignedDelta(tx.type, tx.amount));
      currencyMap.set(tx.currency, next);
      if (!lastActivityDate || tx.date > lastActivityDate) {
        lastActivityDate = tx.date;
      }
    }

    const byCurrency: CurrencyBalance[] = [];
    let totalInBase = 0;

    for (const [currency, net] of currencyMap.entries()) {
      const roundedNet = roundCents(net);
      if (roundedNet !== 0) {
        byCurrency.push({
          currency,
          net: roundedNet,
          direction: getDirection(roundedNet),
          absAmount: Math.abs(roundedNet),
        });
        totalInBase = roundCents(
          totalInBase + convertCurrency(roundedNet, currency, baseCurrency, rates)
        );
      }
    }

    byCurrency.sort((a, b) => b.absAmount - a.absAmount);

    const { debtSinceDate, debtDays } = computeDebtDuration(
      personTxs,
      baseCurrency,
      rates,
      referenceDateISO
    );

    return {
      person,
      byCurrency,
      totalInBase,
      overallDirection: getDirection(totalInBase),
      transactionCount: personTxs.length,
      lastActivityDate,
      debtSinceDate,
      debtDays,
    };
  });
}

export interface ActiveDebtItem {
  transaction: DebtTransaction;
  remainingAmount: number;
  originalAmount: number;
  isPartial: boolean;
}

export interface ActiveDebtCurrencyGroup {
  currency: CurrencyCode;
  net: number;
  absAmount: number;
  direction: 'owed_to_me' | 'i_owe';
  items: ActiveDebtItem[];
  unmatchedAmount: number;
}

export interface ActiveDebtPersonGroup {
  person: Person;
  currencyGroups: ActiveDebtCurrencyGroup[];
  totalInBase: number;
  overallDirection: 'owed_to_me' | 'i_owe' | 'settled';
  debtSinceDate: string | null;
  debtDays: number;
}

/**
 * Matches each person's current net balance per currency against their most recent
 * transactions of the corresponding debt direction (LIFO), flagging the oldest
 * contributing entry as partial if only part of it remains unpaid.
 */
export function computeActiveDebtsByPerson(
  people: Person[],
  transactions: DebtTransaction[],
  baseCurrency: CurrencyCode,
  rates: ExchangeRates = DEFAULT_EXCHANGE_RATES_TO_USD,
  referenceDateISO: string = new Date().toISOString().slice(0, 10)
): ActiveDebtPersonGroup[] {
  const results: ActiveDebtPersonGroup[] = [];

  for (const person of people) {
    const personTxs = transactions.filter((t) => t.personId === person.id);
    if (personTxs.length === 0) continue;

    const currencyMap = new Map<CurrencyCode, number>();
    for (const tx of personTxs) {
      const prev = currencyMap.get(tx.currency) ?? 0;
      currencyMap.set(tx.currency, roundCents(prev + getTransactionSignedDelta(tx.type, tx.amount)));
    }

    const currencyGroups: ActiveDebtCurrencyGroup[] = [];
    let totalInBase = 0;

    for (const [currency, rawNet] of currencyMap.entries()) {
      const net = roundCents(rawNet);
      if (net === 0) continue;

      const direction: 'owed_to_me' | 'i_owe' = net > 0 ? 'owed_to_me' : 'i_owe';
      const primaryType: TransactionType = direction === 'owed_to_me' ? 'lent' : 'i_borrowed';
      const fallbackType: TransactionType = direction === 'owed_to_me' ? 'i_returned' : 'returned_to_me';
      let remainingToCover = Math.abs(net);

      const sortNewestFirst = (a: DebtTransaction, b: DebtTransaction) =>
        b.date.localeCompare(a.date) || b.id.localeCompare(a.id);

      const primaryCandidates = personTxs
        .filter((tx) => tx.currency === currency && tx.type === primaryType)
        .sort(sortNewestFirst);

      const items: ActiveDebtItem[] = [];

      const consume = (list: DebtTransaction[]) => {
        for (const tx of list) {
          if (remainingToCover <= 0) break;
          const orig = Math.abs(roundCents(tx.amount));
          if (orig <= 0) continue;
          const applied = roundCents(Math.min(orig, remainingToCover));
          items.push({
            transaction: tx,
            remainingAmount: applied,
            originalAmount: orig,
            isPartial: applied < orig,
          });
          remainingToCover = roundCents(remainingToCover - applied);
        }
      };

      consume(primaryCandidates);
      if (remainingToCover > 0) {
        const fallbackCandidates = personTxs
          .filter((tx) => tx.currency === currency && tx.type === fallbackType)
          .sort(sortNewestFirst);
        consume(fallbackCandidates);
      }

      totalInBase = roundCents(
        totalInBase + convertCurrency(net, currency, baseCurrency, rates)
      );

      currencyGroups.push({
        currency,
        net,
        absAmount: Math.abs(net),
        direction,
        items,
        unmatchedAmount: remainingToCover > 0 ? remainingToCover : 0,
      });
    }

    if (currencyGroups.length === 0) continue;

    currencyGroups.sort((a, b) => b.absAmount - a.absAmount);
    const { debtSinceDate, debtDays } = computeDebtDuration(
      personTxs,
      baseCurrency,
      rates,
      referenceDateISO
    );

    results.push({
      person,
      currencyGroups,
      totalInBase,
      overallDirection: getDirection(totalInBase),
      debtSinceDate,
      debtDays,
    });
  }

  results.sort((a, b) => Math.abs(b.totalInBase) - Math.abs(a.totalInBase));
  return results;
}

export function computeTotalsByDirection(
  summaries: PersonBalanceSummary[],
  baseCurrency: CurrencyCode,
  rates: ExchangeRates = DEFAULT_EXCHANGE_RATES_TO_USD
): {
  owedToMeByCurrency: { currency: CurrencyCode; amount: number }[];
  iOweByCurrency: { currency: CurrencyCode; amount: number }[];
  totalOwedToMeInBase: number;
  totalIOweInBase: number;
  netBalanceInBase: number;
} {
  const owedMap = new Map<CurrencyCode, number>();
  const iOweMap = new Map<CurrencyCode, number>();

  for (const s of summaries) {
    for (const bal of s.byCurrency) {
      if (bal.net > 0) {
        owedMap.set(bal.currency, roundCents((owedMap.get(bal.currency) ?? 0) + bal.net));
      } else if (bal.net < 0) {
        iOweMap.set(bal.currency, roundCents((iOweMap.get(bal.currency) ?? 0) + bal.absAmount));
      }
    }
  }

  const owedToMeByCurrency = Array.from(owedMap.entries())
    .map(([currency, amount]) => ({ currency, amount }))
    .filter((x) => x.amount > 0);
  const iOweByCurrency = Array.from(iOweMap.entries())
    .map(([currency, amount]) => ({ currency, amount }))
    .filter((x) => x.amount > 0);

  const totalOwedToMeInBase = roundCents(
    owedToMeByCurrency.reduce(
      (sum, item) => sum + convertCurrency(item.amount, item.currency, baseCurrency, rates),
      0
    )
  );

  const totalIOweInBase = roundCents(
    iOweByCurrency.reduce(
      (sum, item) => sum + convertCurrency(item.amount, item.currency, baseCurrency, rates),
      0
    )
  );

  return {
    owedToMeByCurrency,
    iOweByCurrency,
    totalOwedToMeInBase,
    totalIOweInBase,
    netBalanceInBase: roundCents(totalOwedToMeInBase - totalIOweInBase),
  };
}

export function computePeriodSummary(
  people: Person[],
  transactions: DebtTransaction[],
  startDate: string,
  endDate: string,
  currencyFilter: CurrencyCode | 'ALL'
): PeriodPersonCurrencyRow[] {
  const allTimeMap = new Map<string, number>();
  for (const tx of transactions) {
    if (currencyFilter !== 'ALL' && tx.currency !== currencyFilter) continue;
    const key = `${tx.personId}__${tx.currency}`;
    allTimeMap.set(
      key,
      roundCents((allTimeMap.get(key) ?? 0) + getTransactionSignedDelta(tx.type, tx.amount))
    );
  }

  const periodMap = new Map<
    string,
    {
      personId: string;
      currency: CurrencyCode;
      takenByPerson: number;
      returnedByPerson: number;
      iBorrowed: number;
      iReturned: number;
      periodNet: number;
    }
  >();

  for (const tx of transactions) {
    if (currencyFilter !== 'ALL' && tx.currency !== currencyFilter) continue;
    if (startDate && tx.date < startDate) continue;
    if (endDate && tx.date > endDate) continue;

    const key = `${tx.personId}__${tx.currency}`;
    const existing = periodMap.get(key) ?? {
      personId: tx.personId,
      currency: tx.currency,
      takenByPerson: 0,
      returnedByPerson: 0,
      iBorrowed: 0,
      iReturned: 0,
      periodNet: 0,
    };

    if (tx.type === 'lent') {
      existing.takenByPerson = roundCents(existing.takenByPerson + tx.amount);
    } else if (tx.type === 'returned_to_me') {
      existing.returnedByPerson = roundCents(existing.returnedByPerson + tx.amount);
    } else if (tx.type === 'i_borrowed') {
      existing.iBorrowed = roundCents(existing.iBorrowed + tx.amount);
    } else if (tx.type === 'i_returned') {
      existing.iReturned = roundCents(existing.iReturned + tx.amount);
    }

    existing.periodNet = roundCents(
      existing.periodNet + getTransactionSignedDelta(tx.type, tx.amount)
    );
    periodMap.set(key, existing);
  }

  const personById = new Map(people.map((p) => [p.id, p]));
  const rows: PeriodPersonCurrencyRow[] = [];

  for (const [key, item] of periodMap.entries()) {
    const person = personById.get(item.personId);
    if (!person) continue;
    rows.push({
      person,
      currency: item.currency,
      takenByPerson: item.takenByPerson,
      returnedByPerson: item.returnedByPerson,
      iBorrowed: item.iBorrowed,
      iReturned: item.iReturned,
      periodNet: item.periodNet,
      currentOverallNet: allTimeMap.get(key) ?? 0,
    });
  }

  rows.sort((a, b) => Math.abs(b.takenByPerson) - Math.abs(a.takenByPerson));
  return rows;
}

export function computeCategoryStats(
  transactions: DebtTransaction[],
  categories: Category[],
  baseCurrency: CurrencyCode,
  rates: ExchangeRates = DEFAULT_EXCHANGE_RATES_TO_USD,
  typeFilter: 'lent' | 'all_debts' = 'lent'
): CategoryStatItem[] {
  const relevant = transactions.filter((t) =>
    typeFilter === 'lent' ? t.type === 'lent' : t.type === 'lent' || t.type === 'i_borrowed'
  );

  const totals = new Map<string, { total: number; count: number }>();
  let grandTotal = 0;

  for (const tx of relevant) {
    const inBase = convertCurrency(tx.amount, tx.currency, baseCurrency, rates);
    const prev = totals.get(tx.categoryId) ?? { total: 0, count: 0 };
    totals.set(tx.categoryId, {
      total: roundCents(prev.total + inBase),
      count: prev.count + 1,
    });
    grandTotal = roundCents(grandTotal + inBase);
  }

  return categories
    .map((category) => {
      const stat = totals.get(category.id) ?? { total: 0, count: 0 };
      return {
        category,
        totalInBase: stat.total,
        count: stat.count,
        percentage: grandTotal > 0 ? roundCents((stat.total / grandTotal) * 100) : 0,
      };
    })
    .filter((item) => item.count > 0)
    .sort((a, b) => b.totalInBase - a.totalInBase);
}

export function computePeopleStats(
  people: Person[],
  transactions: DebtTransaction[],
  baseCurrency: CurrencyCode,
  rates: ExchangeRates = DEFAULT_EXCHANGE_RATES_TO_USD
): PersonStatItem[] {
  return people
    .map((person) => {
      const txs = transactions.filter((t) => t.personId === person.id);
      let totalLentInBase = 0;
      let totalReturnedInBase = 0;
      let netInBase = 0;

      for (const tx of txs) {
        const inBase = convertCurrency(tx.amount, tx.currency, baseCurrency, rates);
        if (tx.type === 'lent') totalLentInBase = roundCents(totalLentInBase + inBase);
        if (tx.type === 'returned_to_me') totalReturnedInBase = roundCents(totalReturnedInBase + inBase);
        netInBase = roundCents(
          netInBase +
            convertCurrency(getTransactionSignedDelta(tx.type, tx.amount), tx.currency, baseCurrency, rates)
        );
      }

      return {
        person,
        totalLentInBase,
        totalReturnedInBase,
        netInBase,
      };
    })
    .filter((s) => s.totalLentInBase > 0 || s.totalReturnedInBase > 0 || s.netInBase !== 0)
    .sort((a, b) => Math.abs(b.netInBase) - Math.abs(a.netInBase));
}

export function normalizeTelegramHandle(raw: string): string {
  return raw.trim().replace(/^https?:\/\/t\.me\//i, '').replace(/^@+/, '');
}

export function buildTelegramReminderUrl(telegram: string, message: string): string | null {
  const handle = normalizeTelegramHandle(telegram);
  const encoded = encodeURIComponent(message);
  if (handle) {
    return `https://t.me/${handle}?text=${encoded}`;
  }
  return `https://t.me/share/url?url=${encodeURIComponent(' ')}&text=${encoded}`;
}

export function buildWhatsAppReminderUrl(phone: string, message: string): string | null {
  const digits = phone.replace(/[^\d]/g, '');
  if (!digits) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export const DEFAULT_ERIP_PAYMENT_PATH =
  'ЕРИП → Банковские и финансовые услуги → Банки и НКФО → Альфа банк → Пополнение счета';
export const DEFAULT_ERIP_ACCOUNT_NUMBER = 'BY80ALFA301430YPH30010270000';

export function buildReminderMessage(
  summary: PersonBalanceSummary,
  pendingSchedules: RepaymentSchedule[] = []
): string {
  const firstName = summary.person.name.split(' ')[0] || summary.person.name;
  if (summary.byCurrency.length === 0) {
    return `Привет, ${firstName}! По нашим расчётам сейчас всё в нулях.`;
  }

  const owedToMe = summary.byCurrency.filter((b) => b.net > 0);
  const iOwe = summary.byCurrency.filter((b) => b.net < 0);

  const parts: string[] = [];
  if (owedToMe.length > 0) {
    const list = owedToMe.map((b) => formatMoney(b.absAmount, b.currency)).join(', ');
    parts.push(`По нашим записям долг составляет ${list}`);
  }
  if (iOwe.length > 0) {
    const list = iOwe.map((b) => formatMoney(b.absAmount, b.currency)).join(', ');
    parts.push(`С моей стороны я должен ${list}`);
  }

  const nextSchedule = pendingSchedules
    .filter((s) => s.personId === summary.person.id && s.status === 'pending')
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];

  const scheduleLine = nextSchedule
    ? ` Плановый срок возврата — ${nextSchedule.dueDate}.`
    : '';

  if (owedToMe.length > 0) {
    return (
      `Привет, ${firstName}! ${parts.join('. ')}.${scheduleLine} Я не тороплю, а просто напоминаю и жду, когда ты вернёшь.\n\n` +
      `Путь оплаты (ЕРИП):\n` +
      `${DEFAULT_ERIP_PAYMENT_PATH}\n` +
      `Счёт: ${DEFAULT_ERIP_ACCOUNT_NUMBER}`
    );
  }

  return `Привет, ${firstName}! ${parts.join('. ')}.${scheduleLine} Напиши, пожалуйста, когда будет удобно закрыть.`;
}

export function generateSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}
