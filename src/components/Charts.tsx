import React from 'react';
import { CategoryStatItem, CurrencyCode, PersonStatItem } from '../types/debt';
import { formatMoney } from '../utils/debtMath';

export function CategoryDonutChart({
  items,
  baseCurrency,
}: {
  items: CategoryStatItem[];
  baseCurrency: CurrencyCode;
}) {
  if (items.length === 0) {
    return (
      <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
        Нет данных по категориям для построения графика.
      </div>
    );
  }

  const total = items.reduce((sum, x) => sum + x.totalInBase, 0);
  const size = 168;
  const strokeWidth = 24;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  let cumulativeOffset = 0;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
          {items.map((item) => {
            const fraction = total > 0 ? item.totalInBase / total : 0;
            const dashLength = fraction * circumference;
            const dashOffset = -cumulativeOffset;
            cumulativeOffset += dashLength;
            return (
              <circle
                key={item.category.id}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="transparent"
                stroke={item.category.color}
                strokeWidth={strokeWidth}
                strokeDasharray={`${dashLength} ${circumference}`}
                strokeDashoffset={dashOffset}
                className="transition-all duration-300"
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-4">
          <span className="text-xs text-slate-500 dark:text-slate-400">Всего выдано</span>
          <span className="text-sm font-semibold font-mono-num text-slate-900 dark:text-slate-100 mt-0.5">
            {formatMoney(total, baseCurrency)}
          </span>
        </div>
      </div>

      <div className="flex-1 w-full space-y-2.5">
        {items.map((item) => (
          <div key={item.category.id} className="flex items-center justify-between gap-3 text-sm">
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className="w-2.5 h-2.5 rounded-sm shrink-0"
                style={{ backgroundColor: item.category.color }}
                aria-hidden="true"
              />
              <span className="truncate text-slate-800 dark:text-slate-200 font-medium">
                {item.category.name}
              </span>
              <span className="text-xs text-slate-400 dark:text-slate-500 shrink-0">
                {item.count} оп.
              </span>
            </div>
            <div className="flex items-center gap-3 shrink-0 font-mono-num text-xs sm:text-sm">
              <span className="text-slate-500 dark:text-slate-400">
                {item.percentage.toFixed(1)}%
              </span>
              <span className="font-semibold text-slate-900 dark:text-slate-100 min-w-[90px] text-right">
                {formatMoney(item.totalInBase, baseCurrency)}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function PeopleBarChart({
  items,
  baseCurrency,
  overallNetByPersonId,
}: {
  items: PersonStatItem[];
  baseCurrency: CurrencyCode;
  overallNetByPersonId?: Map<string, number>;
}) {
  if (items.length === 0) {
    return (
      <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
        Нет операций по людям для отображения графика.
      </div>
    );
  }

  const maxVal = Math.max(
    1,
    ...items.map((item) => Math.max(item.totalLentInBase, item.totalReturnedInBase))
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-5 text-xs text-slate-500 dark:text-slate-400">
        <div className="flex items-center gap-2">
          <span
            className="w-2.5 h-2.5 rounded-sm"
            style={{ backgroundColor: 'var(--app-chart-primary)' }}
            aria-hidden="true"
          />
          <span>Взял в долг</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-sm bg-emerald-600 dark:bg-emerald-400" aria-hidden="true" />
          <span>Вернул</span>
        </div>
      </div>

      <div className="space-y-3.5">
        {items.map((item) => {
          const lentPct = Math.min(100, (item.totalLentInBase / maxVal) * 100);
          const retPct = Math.min(100, (item.totalReturnedInBase / maxVal) * 100);
          const displayNet =
            overallNetByPersonId?.get(item.person.id) ?? item.netInBase;
          return (
            <div key={item.person.id} className="space-y-1.5">
              <div className="flex items-baseline justify-between gap-2 text-sm">
                <span className="font-medium text-slate-900 dark:text-white truncate">
                  {item.person.name}
                </span>
                <span
                  className={`text-xs font-mono-num shrink-0 ${
                    displayNet > 0
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : displayNet < 0
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {displayNet > 0
                    ? `Мне должен ${formatMoney(displayNet, baseCurrency)}`
                    : displayNet < 0
                      ? `Я должен ${formatMoney(Math.abs(displayNet), baseCurrency)}`
                      : 'В расчёте'}
                </span>
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <div className="flex-1 h-2 glass-track rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${lentPct}%`, backgroundColor: 'var(--app-chart-primary)' }}
                    />
                  </div>
                  <span className="w-24 text-right text-xs font-mono-num text-slate-600 dark:text-slate-300">
                    {formatMoney(item.totalLentInBase, baseCurrency)}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex-1 h-2 glass-track rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-600 dark:bg-emerald-400 rounded-full transition-all duration-300"
                      style={{ width: `${retPct}%` }}
                    />
                  </div>
                  <span className="w-24 text-right text-xs font-mono-num text-emerald-700 dark:text-emerald-400">
                    {formatMoney(item.totalReturnedInBase, baseCurrency)}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
