import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Download, Image as ImageIcon, Pencil, Plus, Search, Trash2, Users, X } from 'lucide-react';
import {
  Category,
  CURRENCIES,
  CurrencyCode,
  DebtTransaction,
  ExchangeRates,
  Person,
  TRANSACTION_TYPE_LABELS,
  TransactionType,
} from '../types/debt';
import {
  computeActiveDebtsByPerson,
  formatDateRu,
  formatDurationRu,
  formatMoney,
} from '../utils/debtMath';
import { PILL_SPRING, VIEW_TRANSITION } from '../utils/motionPresets';

export function TransactionsView({
  transactions,
  people,
  categories,
  baseCurrency,
  rates,
  onAddNew,
  onAddBulk,
  onEdit,
  onDelete,
  onViewReceipt,
  onExportExcel,
}: {
  transactions: DebtTransaction[];
  people: Person[];
  categories: Category[];
  baseCurrency: CurrencyCode;
  rates: ExchangeRates;
  onAddNew: () => void;
  onAddBulk: () => void;
  onEdit: (tx: DebtTransaction) => void;
  onDelete: (tx: DebtTransaction) => void;
  onViewReceipt: (receiptId: string) => void;
  onExportExcel?: () => void;
}) {
  const [viewMode, setViewMode] = useState<'all' | 'active'>('all');
  const [search, setSearch] = useState('');
  const [personFilter, setPersonFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [currencyFilter, setCurrencyFilter] = useState<CurrencyCode | 'ALL'>('ALL');
  const [typeFilter, setTypeFilter] = useState<TransactionType | 'ALL'>('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const personMap = useMemo(() => new Map(people.map((p) => [p.id, p])), [people]);
  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions
      .filter((tx) => {
        if (personFilter !== 'ALL' && tx.personId !== personFilter) return false;
        if (categoryFilter !== 'ALL' && tx.categoryId !== categoryFilter) return false;
        if (currencyFilter !== 'ALL' && tx.currency !== currencyFilter) return false;
        if (typeFilter !== 'ALL' && tx.type !== typeFilter) return false;
        if (dateFrom && tx.date < dateFrom) return false;
        if (dateTo && tx.date > dateTo) return false;
        if (q) {
          const pName = personMap.get(tx.personId)?.name.toLowerCase() ?? '';
          const cName = catMap.get(tx.categoryId)?.name.toLowerCase() ?? '';
          const note = tx.note.toLowerCase();
          if (!pName.includes(q) && !cName.includes(q) && !note.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  }, [
    transactions,
    personFilter,
    categoryFilter,
    currencyFilter,
    typeFilter,
    dateFrom,
    dateTo,
    search,
    personMap,
    catMap,
  ]);

  const activeDebtGroups = useMemo(() => {
    const q = search.trim().toLowerCase();
    const baseGroups = computeActiveDebtsByPerson(people, transactions, baseCurrency, rates);
    return baseGroups
      .filter((group) => personFilter === 'ALL' || group.person.id === personFilter)
      .map((group) => {
        const personNameMatches = q ? group.person.name.toLowerCase().includes(q) : true;
        const currencyGroups = group.currencyGroups
          .filter((cg) => {
            if (currencyFilter !== 'ALL' && cg.currency !== currencyFilter) return false;
            if (typeFilter === 'lent' && cg.direction !== 'owed_to_me') return false;
            if (typeFilter === 'i_borrowed' && cg.direction !== 'i_owe') return false;
            if (typeFilter === 'returned_to_me' || typeFilter === 'i_returned') return false;
            return true;
          })
          .map((cg) => {
            const items = cg.items.filter((item) => {
              const tx = item.transaction;
              if (categoryFilter !== 'ALL' && tx.categoryId !== categoryFilter) return false;
              if (dateFrom && tx.date < dateFrom) return false;
              if (dateTo && tx.date > dateTo) return false;
              if (q && !personNameMatches) {
                const cName = catMap.get(tx.categoryId)?.name.toLowerCase() ?? '';
                const note = tx.note.toLowerCase();
                if (!cName.includes(q) && !note.includes(q)) return false;
              }
              return true;
            });
            return { ...cg, items };
          })
          .filter((cg) => cg.items.length > 0);
        return { ...group, currencyGroups };
      })
      .filter((group) => group.currencyGroups.length > 0);
  }, [
    people,
    transactions,
    baseCurrency,
    rates,
    personFilter,
    categoryFilter,
    currencyFilter,
    typeFilter,
    dateFrom,
    dateTo,
    search,
    catMap,
  ]);

  const resetFilters = () => {
    setSearch('');
    setPersonFilter('ALL');
    setCategoryFilter('ALL');
    setCurrencyFilter('ALL');
    setTypeFilter('ALL');
    setDateFrom('');
    setDateTo('');
  };

  const hasActiveFilters =
    search ||
    personFilter !== 'ALL' ||
    categoryFilter !== 'ALL' ||
    currencyFilter !== 'ALL' ||
    typeFilter !== 'ALL' ||
    dateFrom ||
    dateTo;

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-white">
            История транзакций
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Все выдачи и возвраты с фильтрацией по категориям, людям и датам
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          {onExportExcel && (
            <button
              type="button"
              onClick={onExportExcel}
              className="min-h-[44px] sm:min-h-0 inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium glass-control text-slate-800 dark:text-slate-100 rounded-full whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              <span>Excel</span>
            </button>
          )}
          <button
            type="button"
            onClick={onAddBulk}
            className="min-h-[44px] sm:min-h-0 inline-flex items-center gap-2 px-4 py-2 text-sm font-medium glass-control text-slate-900 dark:text-white rounded-full whitespace-nowrap"
          >
            <Users className="w-4 h-4" />
            <span>Массово</span>
          </button>
          <button
            type="button"
            onClick={onAddNew}
            className="min-h-[44px] sm:min-h-0 inline-flex items-center gap-2 px-4 py-2 text-sm font-medium glass-accent-btn rounded-full whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Новая операция</span>
          </button>
        </div>
      </div>

      {/* Mode Switch: All Transactions vs Active Debts by Person */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Режим отображения истории"
          className="inline-flex items-center gap-1 p-1 glass-track rounded-full"
        >
          {(
            [
              { id: 'all', label: 'Все операции' },
              { id: 'active', label: 'Активные долги' },
            ] as const
          ).map((mode) => {
            const active = viewMode === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setViewMode(mode.id)}
                className={`relative min-h-[38px] sm:min-h-[32px] px-4 py-1.5 text-xs font-medium rounded-full transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'text-slate-900 dark:text-white font-semibold'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="history-view-mode-pill"
                    transition={PILL_SPRING}
                    className="absolute inset-0 glass-segment-active rounded-full"
                  />
                )}
                <span className="relative z-10">{mode.label}</span>
              </button>
            );
          })}
        </div>

        {viewMode === 'active' && (
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Последние записи, формирующие текущий долг каждого человека
          </p>
        )}
      </div>

      {/* Category quick filter bar */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setCategoryFilter('ALL')}
          className={`min-h-[38px] sm:min-h-0 px-3.5 py-1.5 text-xs font-medium rounded-full transition-all whitespace-nowrap ${
            categoryFilter === 'ALL'
              ? 'glass-accent-btn'
              : 'glass-control text-slate-700 dark:text-slate-200'
          }`}
        >
          Все категории
        </button>
        {categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setCategoryFilter(cat.id)}
            className={`min-h-[38px] sm:min-h-0 inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-medium rounded-full transition-all whitespace-nowrap ${
              categoryFilter === cat.id
                ? 'glass-accent-btn'
                : 'glass-control text-slate-700 dark:text-slate-200'
            }`}
          >
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: categoryFilter === cat.id ? 'currentColor' : cat.color }}
              aria-hidden="true"
            />
            <span>{cat.name}</span>
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="glass-panel rounded-2xl sm:rounded-3xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
        <div className="lg:col-span-2 relative flex items-center">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            aria-label="Поиск по операциям"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Поиск по имени или комментарию..."
            className="w-full min-h-[42px] sm:min-h-0 pl-9 pr-8 py-2 text-sm glass-input rounded-xl text-slate-900 dark:text-white"
          />
          {search.length > 0 && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => setSearch('')}
              aria-label="Очистить поиск"
              className="absolute right-2 flex items-center justify-center w-6 h-6 rounded-full text-slate-400 hover:text-slate-800 dark:hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <select
          aria-label="Фильтр по человеку"
          value={personFilter}
          onChange={(e) => setPersonFilter(e.target.value)}
          className="min-h-[42px] sm:min-h-0 px-3 py-2 text-sm glass-input rounded-xl text-slate-900 dark:text-white"
        >
          <option value="ALL">Все люди</option>
          {people.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Фильтр по типу"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as TransactionType | 'ALL')}
          className="min-h-[42px] sm:min-h-0 px-3 py-2 text-sm glass-input rounded-xl text-slate-900 dark:text-white"
        >
          <option value="ALL">Все типы</option>
          {(Object.keys(TRANSACTION_TYPE_LABELS) as TransactionType[]).map((t) => (
            <option key={t} value={t}>
              {TRANSACTION_TYPE_LABELS[t]}
            </option>
          ))}
        </select>

        <select
          aria-label="Фильтр по валюте"
          value={currencyFilter}
          onChange={(e) => setCurrencyFilter(e.target.value as CurrencyCode | 'ALL')}
          className="min-h-[42px] sm:min-h-0 px-3 py-2 text-sm font-mono-num glass-input rounded-xl text-slate-900 dark:text-white"
        >
          <option value="ALL">Все валюты</option>
          {CURRENCIES.map((c) => (
            <option key={c.code} value={c.code}>
              {c.code}
            </option>
          ))}
        </select>

        <div className="grid grid-cols-2 gap-2">
          <label className="flex flex-col justify-center px-2.5 py-1 min-h-[44px] sm:min-h-0 glass-input rounded-xl cursor-pointer">
            <span className="text-[10px] leading-none text-slate-500 dark:text-slate-400">
              Дата от
            </span>
            <input
              type="date"
              aria-label="Дата с"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full bg-transparent text-xs font-mono-num text-slate-900 dark:text-white focus:outline-none p-0 mt-0.5"
            />
          </label>
          <label className="flex flex-col justify-center px-2.5 py-1 min-h-[44px] sm:min-h-0 glass-input rounded-xl cursor-pointer">
            <span className="text-[10px] leading-none text-slate-500 dark:text-slate-400">
              Дата до
            </span>
            <input
              type="date"
              aria-label="Дата по"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-full bg-transparent text-xs font-mono-num text-slate-900 dark:text-white focus:outline-none p-0 mt-0.5"
            />
          </label>
        </div>
      </div>

      {hasActiveFilters && (
        <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400 px-1">
          <span>
            {viewMode === 'active'
              ? `Активных должников: ${activeDebtGroups.length}`
              : `Найдено операций: ${filtered.length}`}
          </span>
          <button
            type="button"
            onClick={resetFilters}
            className="underline text-accent hover:opacity-80"
          >
            Сбросить фильтры
          </button>
        </div>
      )}

      <AnimatePresence mode="wait" initial={false}>
        {viewMode === 'active' ? (
          <motion.div
            key="history-active"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={VIEW_TRANSITION}
            className="space-y-4"
          >
            {activeDebtGroups.length === 0 ? (
              <div className="glass-panel rounded-2xl sm:rounded-3xl p-10 text-center space-y-3">
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  {hasActiveFilters
                    ? 'По выбранным фильтрам активных долгов нет.'
                    : 'Сейчас нет активных долгов — все расчёты в нулях.'}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="min-h-[40px] px-4 py-1.5 text-xs font-medium glass-control text-slate-800 dark:text-slate-100 rounded-full"
                    >
                      Сбросить фильтры
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setViewMode('all')}
                    className="min-h-[40px] px-4 py-1.5 text-xs font-medium glass-accent-btn rounded-full"
                  >
                    Показать все операции
                  </button>
                </div>
              </div>
            ) : (
              activeDebtGroups.map((group) => (
                <section
                  key={group.person.id}
                  className="glass-panel rounded-2xl sm:rounded-3xl overflow-hidden"
                >
                  <div className="px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-900/[0.08] dark:border-white/[0.10]">
                    <div className="min-w-0">
                      <h2 className="text-base font-semibold text-slate-900 dark:text-white truncate">
                        {group.person.name}
                      </h2>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                        <span>
                          {group.overallDirection === 'owed_to_me' ? 'Должен мне' : 'Я должен'}
                        </span>
                        {group.debtSinceDate && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-num">
                              срок {formatDurationRu(group.debtDays)} (с {formatDateRu(group.debtSinceDate)})
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 shrink-0">
                      {group.currencyGroups.map((cg) => (
                        <div
                          key={cg.currency}
                          className={`text-base font-bold font-mono-num whitespace-nowrap ${
                            cg.direction === 'owed_to_me'
                              ? 'text-slate-900 dark:text-white'
                              : 'text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          {cg.direction === 'i_owe' ? '−' : ''}
                          {formatMoney(cg.absAmount, cg.currency)}
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="glass-divider">
                    {group.currencyGroups.map((cg) => (
                      <div key={cg.currency}>
                        {group.currencyGroups.length > 1 && (
                          <div className="px-4 sm:px-6 py-2 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                            {cg.direction === 'owed_to_me' ? 'Должен мне' : 'Я должен'} ·{' '}
                            <span className="font-mono-num">{formatMoney(cg.absAmount, cg.currency)}</span>
                          </div>
                        )}
                        <div className="glass-divider">
                          {cg.items.map((item) => {
                            const tx = item.transaction;
                            const category = catMap.get(tx.categoryId);
                            return (
                              <div
                                key={`${cg.currency}-${tx.id}`}
                                className="px-4 sm:px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 glass-row-hover transition-colors"
                              >
                                <div className="min-w-0 space-y-1">
                                  <div className="text-xs text-slate-600 dark:text-slate-300 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                                    <span className="font-mono-num font-medium text-slate-900 dark:text-white">
                                      {formatDateRu(tx.date)}
                                    </span>
                                    <span aria-hidden="true">·</span>
                                    <span className="inline-flex items-center gap-1">
                                      <span
                                        className="w-2 h-2 rounded-xs shrink-0"
                                        style={{ backgroundColor: category?.color ?? '#64748b' }}
                                        aria-hidden="true"
                                      />
                                      <span>{category?.name ?? 'Прочее'}</span>
                                    </span>
                                    <span aria-hidden="true">·</span>
                                    <span className="font-mono-num text-accent">
                                      {formatDurationRu(
                                        Math.max(
                                          0,
                                          Math.floor(
                                            (Date.now() - Date.parse(`${tx.date}T00:00:00Z`)) /
                                              86400000
                                          )
                                        )
                                      )}
                                    </span>
                                  </div>
                                  {tx.note && (
                                    <div className="text-xs text-slate-600 dark:text-slate-400">
                                      {tx.note}
                                    </div>
                                  )}
                                </div>

                                <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                                  <div className="sm:text-right">
                                    <div
                                      className={`text-sm font-semibold font-mono-num ${
                                        cg.direction === 'i_owe'
                                          ? 'text-amber-700 dark:text-amber-400'
                                          : 'text-slate-900 dark:text-white'
                                      }`}
                                    >
                                      {formatMoney(item.remainingAmount, tx.currency)}
                                    </div>
                                    {item.isPartial && (
                                      <div className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400">
                                        остаток из {formatMoney(item.originalAmount, tx.currency)}
                                      </div>
                                    )}
                                  </div>

                                  <div className="flex items-center gap-0.5">
                                    {tx.receiptId && (
                                      <button
                                        type="button"
                                        onClick={() => onViewReceipt(tx.receiptId)}
                                        aria-label="Открыть чек"
                                        className="min-w-[40px] min-h-[40px] flex items-center justify-center text-accent rounded-xl"
                                      >
                                        <ImageIcon className="w-4 h-4" />
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => onEdit(tx)}
                                      aria-label={`Редактировать операцию ${tx.date} ${group.person.name}`}
                                      className="min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white rounded-xl transition-colors"
                                    >
                                      <Pencil className="w-4 h-4" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => onDelete(tx)}
                                      aria-label={`Удалить операцию ${tx.date} ${group.person.name}`}
                                      className="min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 rounded-xl transition-colors"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              ))
            )}
          </motion.div>
        ) : (
          <motion.div
            key="history-all"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={VIEW_TRANSITION}
            className="glass-panel rounded-2xl sm:rounded-3xl overflow-hidden"
          >
        {filtered.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {transactions.length === 0
                ? 'История транзакций пуста.'
                : 'По выбранным фильтрам ничего не найдено.'}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="min-h-[38px] px-4 py-1.5 text-xs font-medium glass-control text-slate-800 dark:text-slate-100 rounded-full"
              >
                Сбросить фильтры
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Mobile card list */}
            <div className="md:hidden glass-divider">
              {filtered.map((tx) => {
                const person = personMap.get(tx.personId);
                const category = catMap.get(tx.categoryId);
                return (
                  <div key={tx.id} className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {person?.name ?? '—'}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                          <span className="font-mono-num">{formatDateRu(tx.date)}</span>
                          <span aria-hidden="true">·</span>
                          <span>{TRANSACTION_TYPE_LABELS[tx.type]}</span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1">
                            <span
                              className="w-2 h-2 rounded-xs shrink-0"
                              style={{ backgroundColor: category?.color ?? '#64748b' }}
                              aria-hidden="true"
                            />
                            <span>{category?.name ?? 'Прочее'}</span>
                          </span>
                        </div>
                      </div>

                      <div
                        className={`text-sm font-semibold font-mono-num shrink-0 ${
                          tx.type === 'returned_to_me'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : tx.type === 'i_borrowed'
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {tx.type === 'returned_to_me' ? '+' : ''}
                        {formatMoney(tx.amount, tx.currency)}
                      </div>
                    </div>

                    <div className="text-xs text-slate-500 dark:text-slate-400 space-y-0.5">
                      {tx.note && <div>{tx.note}</div>}
                      <div className="font-mono-num text-[11px] text-slate-400 dark:text-slate-500 flex items-center gap-2">
                        <span>срок: {formatDurationRu(Math.max(0, Math.floor((Date.now() - Date.parse(`${tx.date}T00:00:00Z`)) / 86400000)))}</span>
                        {tx.dueDate && <span>· по плану {formatDateRu(tx.dueDate)}</span>}
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <div>
                        {tx.receiptId && (
                          <button
                            type="button"
                            onClick={() => onViewReceipt(tx.receiptId)}
                            className="min-h-[36px] inline-flex items-center gap-1 text-xs font-medium text-accent"
                          >
                            <ImageIcon className="w-3.5 h-3.5" />
                            <span>Открыть чек</span>
                          </button>
                        )}
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onEdit(tx)}
                          aria-label={`Редактировать операцию ${tx.date} ${person?.name ?? ''}`}
                          className="min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white rounded-xl"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(tx)}
                          aria-label={`Удалить операцию ${tx.date} ${person?.name ?? ''}`}
                          className="min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 rounded-xl"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-900/[0.06] dark:border-white/[0.08] text-xs font-medium text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-4">Дата</th>
                    <th className="py-3 px-4">Человек</th>
                    <th className="py-3 px-4">Операция</th>
                    <th className="py-3 px-4">Категория</th>
                    <th className="py-3 px-4">Комментарий</th>
                    <th className="py-3 px-4">Чек</th>
                    <th className="py-3 px-4 text-right">Сумма</th>
                    <th className="py-3 px-4 text-right">Действия</th>
                  </tr>
                </thead>
                <tbody className="glass-divider text-sm">
                  {filtered.map((tx) => {
                    const person = personMap.get(tx.personId);
                    const category = catMap.get(tx.categoryId);
                    return (
                      <tr
                        key={tx.id}
                        className="glass-row-hover transition-colors"
                      >
                        <td className="py-3 px-4 font-mono-num text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          <div>{formatDateRu(tx.date)}</div>
                          <div className="text-[11px] text-accent font-medium">
                            {formatDurationRu(Math.max(0, Math.floor((Date.now() - Date.parse(`${tx.date}T00:00:00Z`)) / 86400000)))}
                          </div>
                          {tx.dueDate && (
                            <div className="text-[11px] text-slate-400 dark:text-slate-500">
                              план: {formatDateRu(tx.dueDate)}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 font-medium text-slate-900 dark:text-white whitespace-nowrap">
                          {person?.name ?? '—'}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {TRANSACTION_TYPE_LABELS[tx.type]}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5">
                            <span
                              className="w-2 h-2 rounded-xs shrink-0"
                              style={{ backgroundColor: category?.color ?? '#64748b' }}
                              aria-hidden="true"
                            />
                            <span>{category?.name ?? 'Прочее'}</span>
                          </span>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-500 dark:text-slate-400 max-w-xs truncate">
                          {tx.note || '—'}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          {tx.receiptId ? (
                            <button
                              type="button"
                              onClick={() => onViewReceipt(tx.receiptId)}
                              className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
                            >
                              <ImageIcon className="w-3.5 h-3.5" />
                              <span>Открыть</span>
                            </button>
                          ) : (
                            <span className="text-xs text-slate-400 dark:text-slate-600">—</span>
                          )}
                        </td>
                        <td
                          className={`py-3 px-4 text-right font-mono-num font-semibold whitespace-nowrap ${
                            tx.type === 'returned_to_me'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : tx.type === 'i_borrowed'
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-slate-900 dark:text-white'
                          }`}
                        >
                          {formatMoney(tx.amount, tx.currency)}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onEdit(tx)}
                              aria-label={`Редактировать операцию ${tx.date} ${person?.name ?? ''}`}
                              className="p-1.5 text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-lg transition-colors"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDelete(tx)}
                              aria-label={`Удалить операцию ${tx.date} ${person?.name ?? ''}`}
                              className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-lg transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
