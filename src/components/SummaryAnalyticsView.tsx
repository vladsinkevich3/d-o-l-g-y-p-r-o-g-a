import React, { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import {
  Category,
  CURRENCIES,
  CurrencyCode,
  DebtTransaction,
  ExchangeRates,
  Person,
  PersonBalanceSummary,
  RepaymentSchedule,
} from '../types/debt';
import {
  computeCategoryStats,
  computePeopleStats,
  computePeriodSummary,
  formatDateRu,
  formatDurationRu,
  formatMoney,
} from '../utils/debtMath';
import { exportLedgerToExcel } from '../utils/excelExport';
import { CategoryDonutChart, PeopleBarChart } from './Charts';

type PeriodPreset = '7d' | 'month' | 'prev_month' | 'year' | 'all' | 'custom';

function getPresetRange(preset: PeriodPreset): { start: string; end: string; label: string } {
  const now = new Date();
  const today = now.toISOString().slice(0, 10);

  if (preset === '7d') {
    const d = new Date(now);
    d.setDate(d.getDate() - 7);
    return { start: d.toISOString().slice(0, 10), end: today, label: 'Последние 7 дней' };
  }
  if (preset === 'month') {
    const start = `${today.slice(0, 7)}-01`;
    return { start, end: today, label: 'Этот месяц' };
  }
  if (preset === 'prev_month') {
    const firstThis = new Date(now.getFullYear(), now.getMonth(), 1);
    const lastPrev = new Date(firstThis.getTime() - 86400000);
    const firstPrev = new Date(lastPrev.getFullYear(), lastPrev.getMonth(), 1);
    return {
      start: firstPrev.toISOString().slice(0, 10),
      end: lastPrev.toISOString().slice(0, 10),
      label: 'Прошлый месяц',
    };
  }
  if (preset === 'year') {
    return { start: `${now.getFullYear()}-01-01`, end: today, label: 'Этот год' };
  }
  return { start: '', end: '', label: 'Всё время' };
}

export function SummaryAnalyticsView({
  people,
  categories,
  transactions,
  schedules,
  summaries,
  baseCurrency,
  rates,
}: {
  people: Person[];
  categories: Category[];
  transactions: DebtTransaction[];
  schedules: RepaymentSchedule[];
  summaries: PersonBalanceSummary[];
  baseCurrency: CurrencyCode;
  rates: ExchangeRates;
}) {
  const [preset, setPreset] = useState<PeriodPreset>('month');
  const initialRange = getPresetRange('month');
  const [startDate, setStartDate] = useState(initialRange.start);
  const [endDate, setEndDate] = useState(initialRange.end);
  const [currencyFilter, setCurrencyFilter] = useState<CurrencyCode | 'ALL'>('ALL');

  const handlePresetChange = (next: PeriodPreset) => {
    setPreset(next);
    if (next !== 'custom') {
      const r = getPresetRange(next);
      setStartDate(r.start);
      setEndDate(r.end);
    }
  };

  const periodLabel = useMemo(() => {
    if (preset !== 'custom') return getPresetRange(preset).label;
    return `${startDate || 'начало'} — ${endDate || 'сегодня'}`;
  }, [preset, startDate, endDate]);

  const periodRows = useMemo(
    () => computePeriodSummary(people, transactions, startDate, endDate, currencyFilter),
    [people, transactions, startDate, endDate, currencyFilter]
  );

  const filteredTransactionsForCharts = useMemo(
    () =>
      transactions.filter((tx) => {
        if (currencyFilter !== 'ALL' && tx.currency !== currencyFilter) return false;
        if (startDate && tx.date < startDate) return false;
        if (endDate && tx.date > endDate) return false;
        return true;
      }),
    [transactions, currencyFilter, startDate, endDate]
  );

  const categoryStats = useMemo(
    () =>
      computeCategoryStats(
        filteredTransactionsForCharts,
        categories,
        currencyFilter === 'ALL' ? baseCurrency : currencyFilter,
        rates
      ),
    [filteredTransactionsForCharts, categories, currencyFilter, baseCurrency, rates]
  );

  const peopleStats = useMemo(
    () =>
      computePeopleStats(
        people,
        filteredTransactionsForCharts,
        currencyFilter === 'ALL' ? baseCurrency : currencyFilter,
        rates
      ),
    [people, filteredTransactionsForCharts, currencyFilter, baseCurrency, rates]
  );

  const activeChartCurrency = currencyFilter === 'ALL' ? baseCurrency : currencyFilter;

  const handleExport = () => {
    exportLedgerToExcel({
      people,
      categories,
      transactions,
      schedules,
      summaries,
      periodRows,
      periodLabel,
    });
  };

  const overallNetByPersonId = useMemo(() => {
    const m = new Map<string, number>();
    for (const s of summaries) {
      m.set(s.person.id, s.totalInBase);
    }
    return m;
  }, [summaries]);

  const summaryMap = useMemo(
    () => new Map(summaries.map((s) => [s.person.id, s])),
    [summaries]
  );

  return (
    <div className="space-y-6 sm:space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
            Итоги за период и статистика
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Кто сколько взял и отдал за выбранный период, графики по категориям и людям
          </p>
        </div>

        <button
          type="button"
          onClick={handleExport}
          className="min-h-[44px] sm:min-h-0 inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 rounded-lg hover:opacity-90 self-start sm:self-auto whitespace-nowrap"
        >
          <Download className="w-4 h-4" />
          <span>Экспорт в Excel (.xlsx)</span>
        </button>
      </div>

      {/* Period & Currency Filter Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg self-start">
          {(
            [
              { id: '7d', label: '7 дней' },
              { id: 'month', label: 'Этот месяц' },
              { id: 'prev_month', label: 'Прошлый месяц' },
              { id: 'year', label: 'Год' },
              { id: 'all', label: 'Всё время' },
              { id: 'custom', label: 'Свой период' },
            ] as const
          ).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => handlePresetChange(p.id)}
              className={`min-h-[38px] sm:min-h-0 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                preset === p.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="date"
            aria-label="Начало периода"
            value={startDate}
            onChange={(e) => {
              setPreset('custom');
              setStartDate(e.target.value);
            }}
            className="min-h-[40px] sm:min-h-0 px-3 py-1.5 text-xs font-mono-num bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
          />
          <span className="text-xs text-slate-400">—</span>
          <input
            type="date"
            aria-label="Конец периода"
            value={endDate}
            onChange={(e) => {
              setPreset('custom');
              setEndDate(e.target.value);
            }}
            className="min-h-[40px] sm:min-h-0 px-3 py-1.5 text-xs font-mono-num bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
          />
          <select
            aria-label="Валюта отчёта"
            value={currencyFilter}
            onChange={(e) => setCurrencyFilter(e.target.value as CurrencyCode | 'ALL')}
            className="min-h-[40px] sm:min-h-0 px-3 py-1.5 text-xs font-mono-num bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
          >
            <option value="ALL">Все валюты</option>
            {CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.code}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Period Summary List (Mobile Cards) + Table (Desktop) */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-4 sm:px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Итоги расчётов · {periodLabel}
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {periodRows.length} строк
          </span>
        </div>

        {periodRows.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
            За выбранный период транзакций не найдено.
          </div>
        ) : (
          <>
            {/* Mobile Cards */}
            <div className="md:hidden divide-y divide-slate-200 dark:divide-slate-800">
              {periodRows.map((row) => {
                const personSummary = summaryMap.get(row.person.id);
                const durationLabel =
                  personSummary?.debtSinceDate && row.currentOverallNet !== 0
                    ? `${formatDurationRu(personSummary.debtDays)} · с ${formatDateRu(personSummary.debtSinceDate)}`
                    : '';

                return (
                  <div key={`${row.person.id}_${row.currency}`} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {row.person.name}
                        </div>
                        {durationLabel && (
                          <div className="text-xs font-mono-num text-slate-500 dark:text-slate-400 mt-0.5">
                            Срок: {durationLabel}
                          </div>
                        )}
                      </div>
                      <div
                        className={`text-sm font-semibold font-mono-num text-right ${
                          row.currentOverallNet > 0
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : row.currentOverallNet < 0
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {row.currentOverallNet > 0
                          ? `Мне должен ${formatMoney(row.currentOverallNet, row.currency)}`
                          : row.currentOverallNet < 0
                            ? `Я должен ${formatMoney(Math.abs(row.currentOverallNet), row.currency)}`
                            : 'В расчёте'}
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 pt-1 text-xs">
                      <div>
                        <div className="text-slate-400 dark:text-slate-500">Взял</div>
                        <div className="font-mono-num font-medium text-slate-900 dark:text-slate-100 mt-0.5">
                          {formatMoney(row.takenByPerson, row.currency)}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-400 dark:text-slate-500">Отдал</div>
                        <div className="font-mono-num font-medium text-emerald-700 dark:text-emerald-400 mt-0.5">
                          {formatMoney(row.returnedByPerson, row.currency)}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-slate-400 dark:text-slate-500">За период</div>
                        <div className="font-mono-num font-medium text-slate-700 dark:text-slate-300 mt-0.5">
                          {row.periodNet > 0
                            ? `+${formatMoney(row.periodNet, row.currency)}`
                            : row.periodNet < 0
                              ? `−${formatMoney(Math.abs(row.periodNet), row.currency)}`
                              : formatMoney(0, row.currency)}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-4">Человек</th>
                    <th className="py-3 px-4">Время долга</th>
                    <th className="py-3 px-4">Валюта</th>
                    <th className="py-3 px-4 text-right">Взял у меня</th>
                    <th className="py-3 px-4 text-right">Отдал мне</th>
                    <th className="py-3 px-4 text-right">За период</th>
                    <th className="py-3 px-4 text-right">Текущий общий баланс</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                  {periodRows.map((row) => {
                    const personSummary = summaryMap.get(row.person.id);
                    return (
                      <tr
                        key={`${row.person.id}_${row.currency}`}
                        className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                      >
                        <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                          {row.person.name}
                        </td>
                        <td className="py-3 px-4 font-mono-num text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          {personSummary?.debtSinceDate && row.currentOverallNet !== 0
                            ? `${formatDurationRu(personSummary.debtDays)} · с ${formatDateRu(personSummary.debtSinceDate)}`
                            : '—'}
                        </td>
                        <td className="py-3 px-4 font-mono-num text-xs text-slate-500 dark:text-slate-400">
                          {row.currency}
                        </td>
                        <td className="py-3 px-4 text-right font-mono-num text-slate-900 dark:text-slate-100 whitespace-nowrap">
                          {formatMoney(row.takenByPerson, row.currency)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono-num text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                          {formatMoney(row.returnedByPerson, row.currency)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono-num text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {row.periodNet > 0
                            ? `+${formatMoney(row.periodNet, row.currency)}`
                            : row.periodNet < 0
                              ? `−${formatMoney(Math.abs(row.periodNet), row.currency)}`
                              : formatMoney(0, row.currency)}
                        </td>
                        <td
                          className={`py-3 px-4 text-right font-mono-num font-semibold whitespace-nowrap ${
                            row.currentOverallNet > 0
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : row.currentOverallNet < 0
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {row.currentOverallNet > 0
                            ? `Мне должен ${formatMoney(row.currentOverallNet, row.currency)}`
                            : row.currentOverallNet < 0
                              ? `Я должен ${formatMoney(Math.abs(row.currentOverallNet), row.currency)}`
                              : 'В расчёте'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {/* Charts 2-column grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col">
          <div className="mb-5">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Статистика по категориям
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Доли выданных в долг средств ({activeChartCurrency})
            </p>
          </div>
          <CategoryDonutChart items={categoryStats} baseCurrency={activeChartCurrency} />
        </section>

        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col">
          <div className="mb-5">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Статистика по людям
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Сравнение выданных и возвращённых сумм ({activeChartCurrency})
            </p>
          </div>
          <PeopleBarChart
            items={peopleStats}
            baseCurrency={activeChartCurrency}
            overallNetByPersonId={overallNetByPersonId}
          />
        </section>
      </div>
    </div>
  );
}
