import React, { useState } from 'react';
import { Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { Category, CURRENCIES, CurrencyCode, ExchangeRates, Person } from '../types/debt';
import { generateSafeId } from '../utils/debtMath';

const CATEGORY_COLORS = [
  '#0284c7',
  '#d97706',
  '#7c3aed',
  '#0d9488',
  '#db2777',
  '#475569',
  '#16a34a',
  '#dc2626',
];

export function PeopleCategoriesView({
  people,
  categories,
  rates,
  autoUpdateRates,
  ratesUpdatedAt,
  ratesSource,
  ratesRefreshing,
  ratesError,
  onToggleAutoUpdateRates,
  onRefreshRates,
  onAddPersonClick,
  onEditPersonClick,
  onDeletePerson,
  onSaveCategory,
  onDeleteCategory,
  onUpdateRates,
}: {
  people: Person[];
  categories: Category[];
  rates: ExchangeRates;
  autoUpdateRates: boolean;
  ratesUpdatedAt: string;
  ratesSource: string;
  ratesRefreshing: boolean;
  ratesError: string;
  onToggleAutoUpdateRates: (next: boolean) => void;
  onRefreshRates: () => Promise<void>;
  onAddPersonClick: () => void;
  onEditPersonClick: (p: Person) => void;
  onDeletePerson: (p: Person) => void;
  onSaveCategory: (c: Category, isNew: boolean) => Promise<void>;
  onDeleteCategory: (c: Category) => Promise<void>;
  onUpdateRates: (next: ExchangeRates) => void;
}) {
  const [catName, setCatName] = useState('');
  const [catColor, setCatColor] = useState(CATEGORY_COLORS[0]);
  const [catError, setCatError] = useState('');

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setCatError('');
    if (!catName.trim()) {
      setCatError('Введите название категории.');
      return;
    }
    await onSaveCategory(
      {
        id: generateSafeId('cat'),
        name: catName.trim(),
        color: catColor,
      },
      true
    );
    setCatName('');
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
          Люди, категории и курсы
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          Управляйте списком контактов с Telegram, категориями долгов и курсами пересчёта
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* People Section */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Список людей ({people.length})
            </h2>
            <button
              type="button"
              onClick={onAddPersonClick}
              className="min-h-[40px] sm:min-h-0 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 rounded-lg hover:opacity-90"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Добавить человека</span>
            </button>
          </div>

          {people.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              Контактов пока нет.
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {people.map((person) => (
                <div
                  key={person.id}
                  className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {person.name}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      <span className="font-mono-num">
                        {person.telegram || 'Telegram не указан'}
                      </span>
                      {person.phone ? ` · ${person.phone}` : ''}
                      {person.note ? ` · ${person.note}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onEditPersonClick(person)}
                      aria-label={`Редактировать ${person.name}`}
                      className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 flex items-center justify-center p-1.5 text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 rounded-md"
                    >
                      <Pencil className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeletePerson(person)}
                      aria-label={`Удалить ${person.name}`}
                      className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 flex items-center justify-center p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-md"
                    >
                      <Trash2 className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Categories Section */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-4 sm:px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Категории долгов ({categories.length})
            </h2>
          </div>

          <form
            onSubmit={handleAddCategory}
            className="p-4 border-b border-slate-200 dark:border-slate-800 space-y-3"
          >
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                aria-label="Название новой категории"
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="Новая категория (например, Кофе)"
                className="flex-1 min-h-[44px] sm:min-h-0 px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              />
              <button
                type="submit"
                className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 rounded-lg hover:opacity-90 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Добавить категорию</span>
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate-500 dark:text-slate-400">Цвет:</span>
              {CATEGORY_COLORS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setCatColor(hex)}
                  aria-label={`Выбрать цвет ${hex}`}
                  className={`w-6 h-6 sm:w-5 sm:h-5 rounded-sm transition-transform ${
                    catColor === hex ? 'ring-2 ring-offset-2 ring-slate-900 dark:ring-slate-100 dark:ring-offset-slate-900 scale-110' : ''
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
            {catError && <p className="text-xs text-rose-600 dark:text-rose-400">{catError}</p>}
          </form>

          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {categories.map((cat) => (
              <div key={cat.id} className="px-4 sm:px-5 py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 text-sm font-medium text-slate-900 dark:text-slate-100">
                  <span
                    className="w-3 h-3 rounded-xs shrink-0"
                    style={{ backgroundColor: cat.color }}
                    aria-hidden="true"
                  />
                  <span>{cat.name}</span>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteCategory(cat)}
                  aria-label={`Удалить категорию ${cat.name}`}
                  className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 flex items-center justify-center p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-md"
                >
                  <Trash2 className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Exchange rates for summary conversion */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Курсы пересчёта для сводных графиков (к 1 USD)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {ratesUpdatedAt
                ? `Обновлено: ${new Date(ratesUpdatedAt).toLocaleString('ru-RU')}${ratesSource ? ` · ${ratesSource}` : ''}`
                : 'Взаиморасчёты по каждой валюте ведутся точно, курсы нужны для общего итога.'}
            </p>
            {ratesError && (
              <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">{ratesError}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <label className="min-h-[40px] sm:min-h-0 inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={autoUpdateRates}
                onChange={(e) => onToggleAutoUpdateRates(e.target.checked)}
                className="w-3.5 h-3.5 accent-slate-900 dark:accent-slate-100"
              />
              <span>Автообновление</span>
            </label>
            <button
              type="button"
              disabled={ratesRefreshing}
              onClick={() => void onRefreshRates()}
              className="min-h-[40px] sm:min-h-0 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 rounded-lg hover:opacity-90 disabled:opacity-60 whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${ratesRefreshing ? 'animate-spin' : ''}`} />
              <span>{ratesRefreshing ? 'Обновление...' : 'Обновить курс'}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {CURRENCIES.map((c) => (
            <div key={c.code}>
              <label
                htmlFor={`rate-${c.code}`}
                className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1"
              >
                1 {c.code} в USD
              </label>
              <input
                id={`rate-${c.code}`}
                type="number"
                inputMode="decimal"
                step="0.0001"
                min="0.00001"
                disabled={c.code === 'USD'}
                value={rates[c.code]}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (Number.isFinite(val) && val > 0) {
                    onUpdateRates({ ...rates, [c.code as CurrencyCode]: val });
                  }
                }}
                className="w-full min-h-[40px] sm:min-h-0 px-3 py-1.5 text-sm font-mono-num bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 disabled:opacity-60"
              />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
