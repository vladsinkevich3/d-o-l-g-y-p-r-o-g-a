export type CurrencyCode = 'BYN' | 'USD' | 'EUR' | 'RUB' | 'PLN' | 'UAH';

export const CURRENCIES: { code: CurrencyCode; symbol: string; name: string }[] = [
  { code: 'BYN', symbol: 'Br', name: 'Белорусский рубль' },
  { code: 'USD', symbol: '$', name: 'Доллар США' },
  { code: 'EUR', symbol: '€', name: 'Евро' },
  { code: 'RUB', symbol: '₽', name: 'Российский рубль' },
  { code: 'PLN', symbol: 'zł', name: 'Польский злотый' },
  { code: 'UAH', symbol: '₴', name: 'Гривна' },
];

export type TransactionType = 'lent' | 'returned_to_me' | 'i_borrowed' | 'i_returned';

export const TRANSACTION_TYPE_LABELS: Record<TransactionType, string> = {
  lent: 'Дал в долг',
  returned_to_me: 'Вернули мне',
  i_borrowed: 'Я занял',
  i_returned: 'Я вернул',
};

export interface Person {
  id: string;
  name: string;
  telegram: string;
  phone: string;
  note: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Category {
  id: string;
  name: string;
  color: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface DebtTransaction {
  id: string;
  personId: string;
  categoryId: string;
  type: TransactionType;
  amount: number;
  currency: CurrencyCode;
  date: string; // YYYY-MM-DD (editable)
  dueDate: string; // YYYY-MM-DD or ''
  note: string;
  receiptId: string; // '' if none
  createdAt?: string;
  updatedAt?: string;
}

export interface RepaymentSchedule {
  id: string;
  personId: string;
  amount: number;
  currency: CurrencyCode;
  dueDate: string; // YYYY-MM-DD
  status: 'pending' | 'completed';
  note: string;
  linkedTxId: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ReceiptRecord {
  id: string;
  txId: string;
  dataUrl: string;
  fileName: string;
  createdAt?: string;
}

export type ExchangeRates = Record<CurrencyCode, number>; // value of 1 unit in USD

export interface CurrencyBalance {
  currency: CurrencyCode;
  net: number; // > 0 means person owes me; < 0 means I owe person
  direction: 'owed_to_me' | 'i_owe' | 'settled';
  absAmount: number;
}

export interface PersonBalanceSummary {
  person: Person;
  byCurrency: CurrencyBalance[];
  totalInBase: number; // > 0 owed to me, < 0 I owe them
  overallDirection: 'owed_to_me' | 'i_owe' | 'settled';
  transactionCount: number;
  lastActivityDate: string;
  debtSinceDate: string | null;
  debtDays: number;
}

export interface PeriodPersonCurrencyRow {
  person: Person;
  currency: CurrencyCode;
  takenByPerson: number; // lent
  returnedByPerson: number; // returned_to_me
  iBorrowed: number; // i_borrowed
  iReturned: number; // i_returned
  periodNet: number;
  currentOverallNet: number;
}

export interface CategoryStatItem {
  category: Category;
  totalInBase: number;
  count: number;
  percentage: number;
}

export interface PersonStatItem {
  person: Person;
  totalLentInBase: number;
  totalReturnedInBase: number;
  netInBase: number;
}
