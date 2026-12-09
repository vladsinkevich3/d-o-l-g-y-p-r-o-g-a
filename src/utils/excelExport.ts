import * as XLSX from 'xlsx';
import {
  Category,
  DebtTransaction,
  PeriodPersonCurrencyRow,
  Person,
  PersonBalanceSummary,
  RepaymentSchedule,
  TRANSACTION_TYPE_LABELS,
} from '../types/debt';

export function exportLedgerToExcel(params: {
  people: Person[];
  categories: Category[];
  transactions: DebtTransaction[];
  schedules: RepaymentSchedule[];
  summaries: PersonBalanceSummary[];
  periodRows: PeriodPersonCurrencyRow[];
  periodLabel: string;
}): void {
  const { people, categories, transactions, schedules, summaries, periodRows, periodLabel } = params;
  const personMap = new Map(people.map((p) => [p.id, p]));
  const catMap = new Map(categories.map((c) => [c.id, c]));

  const txSheetRows = transactions
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((tx) => {
      const p = personMap.get(tx.personId);
      const c = catMap.get(tx.categoryId);
      return {
        Дата: tx.date,
        Тип: TRANSACTION_TYPE_LABELS[tx.type],
        Человек: p?.name ?? '—',
        Telegram: p?.telegram ?? '',
        Категория: c?.name ?? 'Прочее',
        Сумма: tx.amount,
        Валюта: tx.currency,
        'Срок возврата': tx.dueDate || '—',
        Комментарий: tx.note || '',
        Чек: tx.receiptId ? 'Да' : 'Нет',
      };
    });

  const balanceRows: Record<string, string | number>[] = [];
  for (const s of summaries) {
    if (s.byCurrency.length === 0) {
      balanceRows.push({
        Человек: s.person.name,
        Telegram: s.person.telegram,
        Телефон: s.person.phone,
        Валюта: '—',
        Направление: 'В расчёте',
        Сумма: 0,
        'Должен с': '—',
        'Дней долга': 0,
      });
    } else {
      for (const b of s.byCurrency) {
        balanceRows.push({
          Человек: s.person.name,
          Telegram: s.person.telegram,
          Телефон: s.person.phone,
          Валюта: b.currency,
          Направление: b.direction === 'owed_to_me' ? 'Мне должен' : 'Я должен',
          Сумма: b.absAmount,
          'Должен с': s.debtSinceDate || '—',
          'Дней долга': s.debtDays,
        });
      }
    }
  }

  const scheduleRows = schedules
    .slice()
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .map((sc) => ({
      'Плановая дата': sc.dueDate,
      Человек: personMap.get(sc.personId)?.name ?? '—',
      Сумма: sc.amount,
      Валюта: sc.currency,
      Статус: sc.status === 'completed' ? 'Возвращено' : 'Ожидается',
      Комментарий: sc.note || '',
    }));

  const summaryRows = periodRows.map((r) => ({
    Период: periodLabel,
    Человек: r.person.name,
    Валюта: r.currency,
    'Взял за период': r.takenByPerson,
    'Отдал за период': r.returnedByPerson,
    'Я занял за период': r.iBorrowed,
    'Я вернул за период': r.iReturned,
    'Сальдо за период': r.periodNet,
    'Текущий общий баланс': r.currentOverallNet,
    Статус:
      r.currentOverallNet > 0
        ? 'Мне должен'
        : r.currentOverallNet < 0
          ? 'Я должен'
          : 'В расчёте',
  }));

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(txSheetRows.length ? txSheetRows : [{ Нет: 'Нет записей' }]),
    'Транзакции'
  );
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(balanceRows.length ? balanceRows : [{ Нет: 'Нет данных' }]),
    'Балансы'
  );
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(scheduleRows.length ? scheduleRows : [{ Нет: 'Нет записей' }]),
    'График возвратов'
  );
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(summaryRows.length ? summaryRows : [{ Нет: 'Нет данных за период' }]),
    'Итоги за период'
  );

  const stamp = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `dolgi-balans-${stamp}.xlsx`);
}
