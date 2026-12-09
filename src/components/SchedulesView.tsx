import React, { useMemo, useState } from 'react';
import { Bell, CheckCircle2, Plus, Trash2 } from 'lucide-react';
import {
  CURRENCIES,
  CurrencyCode,
  Person,
  PersonBalanceSummary,
  RepaymentSchedule,
} from '../types/debt';
import { formatDateRu, formatMoney, generateSafeId } from '../utils/debtMath';

export function SchedulesView({
  schedules,
  people,
  summaries,
  onAddSchedule,
  onCompleteSchedule,
  onDeleteSchedule,
  onOpenRemind,
}: {
  schedules: RepaymentSchedule[];
  people: Person[];
  summaries: PersonBalanceSummary[];
  onAddSchedule: (sc: RepaymentSchedule) => Promise<void>;
  onCompleteSchedule: (sc: RepaymentSchedule) => Promise<void>;
  onDeleteSchedule: (sc: RepaymentSchedule) => Promise<void>;
  onOpenRemind: (summary: PersonBalanceSummary) => void;
}) {
  const today = new Date().toISOString().slice(0, 10);
  const nextWeek = (() => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return d.toISOString().slice(0, 10);
  })();

  const [personId, setPersonId] = useState(people[0]?.id || '');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>('BYN');
  const [dueDate, setDueDate] = useState(nextWeek);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const personMap = useMemo(() => new Map(people.map((p) => [p.id, p])), [people]);
  const summaryMap = useMemo(
    () => new Map(summaries.map((s) => [s.person.id, s])),
    [summaries]
  );

  const pending = useMemo(
    () =>
      schedules
        .filter((s) => s.status === 'pending')
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    [schedules]
  );

  const completed = useMemo(
    () =>
      schedules
        .filter((s) => s.status === 'completed')
        .sort((a, b) => b.dueDate.localeCompare(a.dueDate)),
    [schedules]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const targetPerson = personId || people[0]?.id;
    const parsedAmount = Number(amount.replace(',', '.'));
    if (!targetPerson) {
      setError('Сначала добавьте человека.');
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError('Введите сумму больше нуля.');
      return;
    }
    if (!dueDate) {
      setError('Выберите плановую дату возврата.');
      return;
    }
    setSubmitting(true);
    try {
      await onAddSchedule({
        id: generateSafeId('sched'),
        personId: targetPerson,
        amount: Math.round((parsedAmount + Number.EPSILON) * 100) / 100,
        currency,
        dueDate,
        status: 'pending',
        note: note.trim(),
        linkedTxId: '',
      });
      setAmount('');
      setNote('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка добавления срока возврата.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 sm:space-y-8">
      <div>
        <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
          График возврата долгов
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          Плановые даты возврата, контроль просрочек и автоматическая запись возврата
        </p>
      </div>

      {/* Add scheduled repayment form */}
      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-4"
      >
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Запланировать возврат
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label htmlFor="sched-person" className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
              Кто возвращает
            </label>
            <select
              id="sched-person"
              value={personId || people[0]?.id || ''}
              onChange={(e) => setPersonId(e.target.value)}
              className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
            >
              {people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="sched-amount" className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
              Сумма
            </label>
            <input
              id="sched-amount"
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0.01"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="50.00"
              className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-sm font-mono-num bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="sched-currency" className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
              Валюта
            </label>
            <select
              id="sched-currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-sm font-mono-num bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
            >
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="sched-date" className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
              Дата возврата
            </label>
            <input
              id="sched-date"
              type="date"
              required
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-sm font-mono-num bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="sched-note" className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
              Комментарий
            </label>
            <input
              id="sched-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Например, с зарплаты"
              className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>
        {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="min-h-[44px] sm:min-h-0 w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 rounded-lg hover:opacity-90"
          >
            <Plus className="w-4 h-4" />
            <span>Добавить в график</span>
          </button>
        </div>
      </form>

      {/* Pending list */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-4 sm:px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Ожидаемые возвраты ({pending.length})
          </h2>
        </div>

        {pending.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            Все запланированные возвраты закрыты.
          </div>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {pending.map((sc) => {
              const person = personMap.get(sc.personId);
              const summary = summaryMap.get(sc.personId);
              const overdue = sc.dueDate < today;
              return (
                <div
                  key={sc.id}
                  className="px-4 sm:px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {person?.name ?? '—'}
                        </span>
                        <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                          ·
                        </span>
                        <span
                          className={`text-xs font-mono-num ${
                            overdue
                              ? 'text-rose-600 dark:text-rose-400 font-semibold'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {formatDateRu(sc.dueDate)} {overdue ? '(просрочено)' : ''}
                        </span>
                      </div>
                      <span className="sm:hidden text-sm font-semibold font-mono-num text-slate-900 dark:text-slate-100 shrink-0">
                        {formatMoney(sc.amount, sc.currency)}
                      </span>
                    </div>
                    {sc.note && (
                      <div className="text-xs text-slate-500 dark:text-slate-400">{sc.note}</div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <span className="hidden sm:inline text-sm font-semibold font-mono-num text-slate-900 dark:text-slate-100 mr-2">
                      {formatMoney(sc.amount, sc.currency)}
                    </span>
                    {summary && (
                      <button
                        type="button"
                        onClick={() => onOpenRemind(summary)}
                        className="min-h-[44px] sm:min-h-0 flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        <Bell className="w-3.5 h-3.5" />
                        <span>Напомнить</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onCompleteSchedule(sc)}
                      className="min-h-[44px] sm:min-h-0 flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 transition-colors"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Отметить возврат</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteSchedule(sc)}
                      aria-label={`Удалить плановый возврат ${person?.name ?? ''}`}
                      className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 flex items-center justify-center p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-lg"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Completed history */}
      {completed.length > 0 && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Выполненные возвраты ({completed.length})
            </h2>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {completed.map((sc) => {
              const person = personMap.get(sc.personId);
              return (
                <div
                  key={sc.id}
                  className="px-5 py-3 flex items-center justify-between gap-3 text-sm text-slate-500 dark:text-slate-400"
                >
                  <div className="min-w-0 truncate">
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      {person?.name ?? '—'}
                    </span>
                    <span className="mx-2" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-mono-num text-xs">{sc.dueDate}</span>
                    {sc.note && <span className="ml-2 text-xs">· {sc.note}</span>}
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono-num font-medium text-emerald-700 dark:text-emerald-400">
                      {formatMoney(sc.amount, sc.currency)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteSchedule(sc)}
                      aria-label="Удалить выполненный пункт"
                      className="p-1 text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
