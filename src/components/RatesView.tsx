import React from 'react';
import { RatesPanel, RatesPanelProps } from './RatesPanel';

export function RatesView(props: RatesPanelProps) {
  return (
    <div className="space-y-6 sm:space-y-8">
      <div>
        <h1 className="text-xl font-semibold text-slate-900 dark:text-white">
          Курсы валют и криптовалют
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
          Котировки для пересчёта долгов, настраиваемые таблицы курсов и автообновление
        </p>
      </div>

      <RatesPanel {...props} />
    </div>
  );
}
