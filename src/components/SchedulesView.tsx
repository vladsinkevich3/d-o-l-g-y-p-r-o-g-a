import React, { useMemo, useState } from 'react';
import { Bell, CheckCircle2, Plus, Trash2, X } from 'lucide-react';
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
        <h1 className="text-xl font-semibold text-slate-900 dark:text-white">
          График возврата долгов
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
          Плановые даты возврата, контроль просрочек и автоматическая запись возврата
        </p>
      </div>

      {/* Add scheduled repayment form */}
      <form
        onSubmit={handleSubmit}
        className="glass-panel rounded-2xl sm:rounded-3xl p-4 sm:p-6 space-y-4"
      >
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
          Запланировать возврат
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label htmlFor="sched-person" className="block text-xs text-slate-600 dark:text-slate-300 mb-1">
              Кто возвращает
            </label>
            <select
              id="sched-person"
              value={personId || people[0]?.id || ''}
              onChange={(e) => setPersonId(e.target.value)}
              className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-sm glass-input rounded-xl text-slate-900 dark:text-white"
            >
              {people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="sched-amount" className="block text-xs text-slate-600 dark:text-slate-300 mb-1">
              Сумма
            </label>
            <div className="relative flex items-center">
              <input
                id="sched-amount"
                type="text"
                inputMode="decimal"
                required
                value={amount}
                onChange={(e) => {
                  const cleaned = e.target.value.replace(/[^\d.,]/g, '');
                  let hasSep = false;
                  let out = '';
                  for (const ch of cleaned) {
                    if (ch === '.' || ch === ',') {
                      if (!hasSep) {
                        out += ch;
                        hasSep = true;
                      }
                    } else {
                      out += ch;
                    }
                  }
                  setAmount(out);
                }}
                placeholder="50.00"
                className="w-full min-h-[44px] sm:min-h-0 pl-3 pr-8 py-2 text-sm font-mono-num glass-input rounded-xl text-slate-900 dark:text-white"
              />
              {amount.length > 0 && (
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => setAmount('')}
                  aria-label="Очистить сумму возврата"
                  className="absolute right-1.5 flex items-center justify-center w-6 h-6 rounded-full text-slate-400 hover:text-slate-800 dark:hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
          <div>
            <label htmlFor="sched-currency" className="block text-xs text-slate-600 dark:text-slate-300 mb-1">
              Валюта
            </label>
            <select
              id="sched-currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-sm font-mono-num glass-input rounded-xl text-slate-900 dark:text-white"
            >
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="sched-date" className="block text-xs text-slate-600 dark:text-slate-300 mb-1">
              Дата возврата
            </label>
            <input
              id="sched-date"
              type="date"
              required
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-sm font-mono-num glass-input rounded-xl text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label htmlFor="sched-note" className="block text-xs text-slate-600 dark:text-slate-300 mb-1">
              Комментарий
            </label>
            <input
              id="sched-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Например, с зарплаты"
              className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-sm glass-input rounded-xl text-slate-900 dark:text-white"
            />
          </div>
        </div>
        {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="min-h-[44px] sm:min-h-0 w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-5 py-2 text-sm font-medium glass-accent-btn rounded-full"
          >
            <Plus className="w-4 h-4" />
            <span>Добавить в график</span>
          </button>
        </div>
      </form>

      {/* Pending list */}
      <section className="glass-panel rounded-2xl sm:rounded-3xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 border-b border-slate-900/[0.06] dark:border-white/[0.08] flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Ожидаемые возвраты ({pending.length})
          </h2>
        </div>

        {pending.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            Все запланированные возвраты закрыты.
          </div>
        ) : (
          <div className="glass-divider">
            {pending.map((sc) => {
              const person = personMap.get(sc.personId);
              const summary = summaryMap.get(sc.personId);
              const overdue = sc.dueDate < today;
              return (
                <div
                  key={sc.id}
                  className="px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 glass-row-hover transition-colors"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-semibold text-slate-900 dark:text-white truncate">
                          {person?.name ?? '—'}
                        </span>
                        <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">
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
                      <span className="sm:hidden text-sm font-semibold font-mono-num text-slate-900 dark:text-white shrink-0">
                        {formatMoney(sc.amount, sc.currency)}
                      </span>
                    </div>
                    {sc.note && (
                      <div className="text-xs text-slate-500 dark:text-slate-400">{sc.note}</div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <span className="hidden sm:inline text-sm font-semibold font-mono-num text-slate-900 dark:text-white mr-2">
                      {formatMoney(sc.amount, sc.currency)}
                    </span>
                    {summary && (
                      <button
                        type="button"
                        onClick={() => onOpenRemind(summary)}
                        className="min-h-[44px] sm:min-h-0 flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 text-xs font-medium glass-control text-slate-800 dark:text-slate-100 rounded-full"
                      >
                        <Bell className="w-3.5 h-3.5" />
                        <span>Напомнить</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onCompleteSchedule(sc)}
                      className="min-h-[44px] sm:min-h-0 flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 text-xs font-medium bg-emerald-700 text-white rounded-full hover:bg-emerald-800 transition-colors"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Отметить возврат</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteSchedule(sc)}
                      aria-label={`Удалить плановый возврат ${person?.name ?? ''}`}
                      className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 flex items-center justify-center p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-xl"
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
        <section className="glass-panel rounded-2xl sm:rounded-3xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-900/[0.06] dark:border-white/[0.08]">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Выполненные возвраты ({completed.length})
            </h2>
          </div>
          <div className="glass-divider">
            {completed.map((sc) => {
              const person = personMap.get(sc.personId);
              return (
                <div
                  key={sc.id}
                  className="px-5 py-3 flex items-center justify-between gap-3 text-sm text-slate-500 dark:text-slate-400"
                >
                  <div className="min-w-0 truncate">
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {person?.name ?? '—'}
                    </span>
                    <span className="mx-2" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-mono-num text-xs">{formatDateRu(sc.dueDate)}</span>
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
