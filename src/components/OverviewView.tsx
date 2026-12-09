import React, { useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Bell, CalendarClock, Plus } from 'lucide-react';
import {
  Category,
  CurrencyCode,
  DebtTransaction,
  ExchangeRates,
  PersonBalanceSummary,
  RepaymentSchedule,
  TRANSACTION_TYPE_LABELS,
  TransactionType,
} from '../types/debt';
import { computeTotalsByDirection, formatMoney } from '../utils/debtMath';

export function OverviewView({
  summaries,
  transactions,
  categories,
  schedules,
  baseCurrency,
  rates,
  onOpenNewTx,
  onOpenRemind,
  onOpenScheduleTab,
  onOpenPeopleTab,
}: {
  summaries: PersonBalanceSummary[];
  transactions: DebtTransaction[];
  categories: Category[];
  schedules: RepaymentSchedule[];
  baseCurrency: CurrencyCode;
  rates: ExchangeRates;
  onOpenNewTx: (opts?: {
    personId?: string;
    type?: TransactionType;
    amount?: number;
    currency?: CurrencyCode;
  }) => void;
  onOpenRemind: (summary: PersonBalanceSummary) => void;
  onOpenScheduleTab: () => void;
  onOpenPeopleTab: () => void;
}) {
  const [balanceFilter, setBalanceFilter] = useState<'all' | 'owed_to_me' | 'i_owe'>('all');

  const totals = useMemo(
    () => computeTotalsByDirection(summaries, baseCurrency, rates),
    [summaries, baseCurrency, rates]
  );

  const today = new Date().toISOString().slice(0, 10);
  const pendingSchedules = useMemo(
    () =>
      schedules
        .filter((s) => s.status === 'pending')
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    [schedules]
  );

  const filteredSummaries = useMemo(() => {
    const list = summaries.filter((s) => {
      if (balanceFilter === 'owed_to_me') return s.byCurrency.some((b) => b.net > 0);
      if (balanceFilter === 'i_owe') return s.byCurrency.some((b) => b.net < 0);
      return true;
    });
    return list.sort((a, b) => Math.abs(b.totalInBase) - Math.abs(a.totalInBase));
  }, [summaries, balanceFilter]);

  const personMap = useMemo(
    () => new Map(summaries.map((s) => [s.person.id, s.person])),
    [summaries]
  );
  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const recentTxs = useMemo(
    () => transactions.slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6),
    [transactions]
  );

  return (
    <div className="space-y-8">
      {/* 4-column KPI strip */}
      <section aria-label="Сводка баланса" className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Мне должны
          </div>
          <div className="mt-1.5 sm:mt-2 text-lg sm:text-2xl font-semibold font-mono-num text-emerald-700 dark:text-emerald-400">
            {formatMoney(totals.totalOwedToMeInBase, baseCurrency)}
          </div>
          <div className="mt-1.5 sm:mt-2 text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 font-mono-num truncate">
            {totals.owedToMeByCurrency.length > 0
              ? totals.owedToMeByCurrency
                  .map((c) => formatMoney(c.amount, c.currency))
                  .join(' · ')
              : 'Нет активных долгов'}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Я должен
          </div>
          <div className="mt-1.5 sm:mt-2 text-lg sm:text-2xl font-semibold font-mono-num text-amber-700 dark:text-amber-400">
            {formatMoney(totals.totalIOweInBase, baseCurrency)}
          </div>
          <div className="mt-1.5 sm:mt-2 text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 font-mono-num truncate">
            {totals.iOweByCurrency.length > 0
              ? totals.iOweByCurrency.map((c) => formatMoney(c.amount, c.currency)).join(' · ')
              : 'Вы никому не должны'}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Чистое сальдо
          </div>
          <div className="mt-1.5 sm:mt-2 text-lg sm:text-2xl font-semibold font-mono-num text-slate-900 dark:text-slate-100">
            {totals.netBalanceInBase >= 0 ? '+' : '−'}
            {formatMoney(Math.abs(totals.netBalanceInBase), baseCurrency)}
          </div>
          <div className="mt-1.5 sm:mt-2 text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
            В пересчёте на {baseCurrency}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            По графику возвратов
          </div>
          <div className="mt-1.5 sm:mt-2 text-lg sm:text-2xl font-semibold font-mono-num text-slate-900 dark:text-slate-100">
            {pendingSchedules.length}
          </div>
          <div className="mt-1.5 sm:mt-2 text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
            {pendingSchedules.filter((s) => s.dueDate < today).length > 0
              ? `Просрочено: ${pendingSchedules.filter((s) => s.dueDate < today).length}`
              : 'Ожидаемых платежей'}
          </div>
        </div>
      </section>

      {/* People Balances Section */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Баланс по людям
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Мультивалютный учёт и быстрые напоминания в Telegram
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg self-start sm:self-auto">
            {(
              [
                { id: 'all', label: 'Все' },
                { id: 'owed_to_me', label: 'Должны мне' },
                { id: 'i_owe', label: 'Должен я' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setBalanceFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  balanceFilter === tab.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {filteredSummaries.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {summaries.length === 0
                ? 'Список людей пока пуст. Добавьте первого человека, чтобы вести учёт долгов.'
                : 'Нет контактов в выбранной категории баланса.'}
            </p>
            {summaries.length === 0 && (
              <button
                type="button"
                onClick={onOpenPeopleTab}
                className="px-4 py-2 text-xs font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 rounded-lg"
              >
                Добавить человека
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {filteredSummaries.map((s) => {
              const firstOwed = s.byCurrency.find((b) => b.net > 0);
              const firstIOwe = s.byCurrency.find((b) => b.net < 0);
              return (
                <div
                  key={s.person.id}
                  className="px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 text-sm">
                      <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {s.person.name}
                      </span>
                      {s.person.telegram && (
                        <>
                          <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-xs font-mono-num text-slate-500 dark:text-slate-400 truncate">
                            {s.person.telegram}
                          </span>
                        </>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {s.transactionCount} оп.
                      {s.lastActivityDate ? ` · последняя ${s.lastActivityDate}` : ''}
                      {s.person.note ? ` · ${s.person.note}` : ''}
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center gap-4 shrink-0">
                    <div className="text-left sm:text-right space-y-0.5">
                      {s.byCurrency.length === 0 ? (
                        <span className="text-sm font-medium text-slate-500 dark:text-slate-400">
                          В расчёте
                        </span>
                      ) : (
                        s.byCurrency.map((bal) => (
                          <div
                            key={bal.currency}
                            className={`text-sm font-semibold font-mono-num ${
                              bal.direction === 'owed_to_me'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-amber-700 dark:text-amber-400'
                            }`}
                          >
                            {bal.direction === 'owed_to_me'
                              ? `Мне должен ${formatMoney(bal.absAmount, bal.currency)}`
                              : `Я должен ${formatMoney(bal.absAmount, bal.currency)}`}
                          </div>
                        ))
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenRemind(s)}
                        aria-label={`Напомнить ${s.person.name}`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                      >
                        <Bell className="w-3.5 h-3.5" />
                        <span>Напомнить</span>
                      </button>

                      {firstOwed ? (
                        <button
                          type="button"
                          onClick={() =>
                            onOpenNewTx({
                              personId: s.person.id,
                              type: 'returned_to_me',
                              amount: firstOwed.absAmount,
                              currency: firstOwed.currency,
                            })
                          }
                          aria-label={`Записать возврат от ${s.person.name}`}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 rounded-lg hover:opacity-90 transition-opacity whitespace-nowrap"
                        >
                          <ArrowDownLeft className="w-3.5 h-3.5" />
                          <span>Возврат</span>
                        </button>
                      ) : firstIOwe ? (
                        <button
                          type="button"
                          onClick={() =>
                            onOpenNewTx({
                              personId: s.person.id,
                              type: 'i_returned',
                              amount: firstIOwe.absAmount,
                              currency: firstIOwe.currency,
                            })
                          }
                          aria-label={`Вернуть долг ${s.person.name}`}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-amber-600 text-white rounded-lg hover:bg-amber-700 transition-colors whitespace-nowrap"
                        >
                          <ArrowUpRight className="w-3.5 h-3.5" />
                          <span>Отдать</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            onOpenNewTx({
                              personId: s.person.id,
                              type: 'lent',
                            })
                          }
                          aria-label={`Дать в долг ${s.person.name}`}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Дать в долг</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Bottom 2-column split: Recent transactions & Upcoming repayment schedule */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Последние операции
            </h2>
            <button
              type="button"
              onClick={() => onOpenNewTx()}
              className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
            >
              + Добавить
            </button>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-slate-800 flex-1">
            {recentTxs.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                Операций пока нет.
              </div>
            ) : (
              recentTxs.map((tx) => {
                const person = personMap.get(tx.personId);
                const cat = categoryMap.get(tx.categoryId);
                return (
                  <div key={tx.id} className="px-5 py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {person?.name ?? '—'}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {tx.date} · {TRANSACTION_TYPE_LABELS[tx.type]} · {cat?.name ?? 'Прочее'}
                      </div>
                    </div>
                    <div
                      className={`text-sm font-semibold font-mono-num shrink-0 ${
                        tx.type === 'lent' || tx.type === 'i_returned'
                          ? 'text-slate-900 dark:text-slate-100'
                          : 'text-emerald-700 dark:text-emerald-400'
                      }`}
                    >
                      {tx.type === 'returned_to_me' ? '+' : ''}
                      {formatMoney(tx.amount, tx.currency)}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Ближайшие возвраты по графику
            </h2>
            <button
              type="button"
              onClick={onOpenScheduleTab}
              className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
            >
              Весь график
            </button>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-slate-800 flex-1">
            {pendingSchedules.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                Нет запланированных возвратов.
              </div>
            ) : (
              pendingSchedules.slice(0, 5).map((sc) => {
                const person = personMap.get(sc.personId);
                const overdue = sc.dueDate < today;
                return (
                  <div key={sc.id} className="px-5 py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        <CalendarClock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate">{person?.name ?? '—'}</span>
                      </div>
                      <div
                        className={`text-xs mt-0.5 ${
                          overdue
                            ? 'text-rose-600 dark:text-rose-400 font-medium'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        Срок: {sc.dueDate} {overdue ? '· Просрочено' : ''}
                        {sc.note ? ` · ${sc.note}` : ''}
                      </div>
                    </div>
                    <div className="text-sm font-semibold font-mono-num text-slate-900 dark:text-slate-100 shrink-0">
                      {formatMoney(sc.amount, sc.currency)}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
