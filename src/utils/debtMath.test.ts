import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildReminderMessage,
  buildTelegramReminderUrl,
  computeCategoryStats,
  computePeriodSummary,
  computePersonBalances,
  computeTotalsByDirection,
  roundCents,
} from './debtMath';
import { Category, DebtTransaction, Person } from '../types/debt';

const samplePeople: Person[] = [
  { id: 'p1', name: 'Алексей Громов', telegram: '@alex_gromov', phone: '', note: '' },
  { id: 'p2', name: 'Мария Соколова', telegram: 'masha_s', phone: '+375291112233', note: '' },
];

const sampleCategories: Category[] = [
  { id: 'c1', name: 'Еда', color: '#d97706' },
  { id: 'c2', name: 'Каршеринг', color: '#0284c7' },
];

test('15.24 BYN debt followed by 20 BYN repayment flips balance to I owe 4.76 BYN', () => {
  const txs: DebtTransaction[] = [
    {
      id: 't1',
      personId: 'p1',
      categoryId: 'c1',
      type: 'lent',
      amount: 15.24,
      currency: 'BYN',
      date: '2026-12-01',
      dueDate: '',
      note: 'Обед',
      receiptId: '',
    },
    {
      id: 't2',
      personId: 'p1',
      categoryId: 'c1',
      type: 'returned_to_me',
      amount: 20,
      currency: 'BYN',
      date: '2026-12-05',
      dueDate: '',
      note: 'Перевёл с запасом',
      receiptId: '',
    },
  ];

  const balances = computePersonBalances(samplePeople, txs, 'BYN');
  const alex = balances.find((b) => b.person.id === 'p1')!;
  assert.equal(alex.byCurrency.length, 1);
  assert.equal(alex.byCurrency[0].currency, 'BYN');
  assert.equal(alex.byCurrency[0].net, -4.76);
  assert.equal(alex.byCurrency[0].absAmount, 4.76);
  assert.equal(alex.byCurrency[0].direction, 'i_owe');
  assert.equal(alex.overallDirection, 'i_owe');
});

test('Multi-currency balances stay separated per currency and compute totals accurately', () => {
  const txs: DebtTransaction[] = [
    {
      id: 't1',
      personId: 'p2',
      categoryId: 'c2',
      type: 'lent',
      amount: 100,
      currency: 'BYN',
      date: '2026-12-02',
      dueDate: '',
      note: '',
      receiptId: '',
    },
    {
      id: 't2',
      personId: 'p2',
      categoryId: 'c2',
      type: 'lent',
      amount: 50,
      currency: 'USD',
      date: '2026-12-03',
      dueDate: '',
      note: '',
      receiptId: '',
    },
  ];

  const balances = computePersonBalances(samplePeople, txs, 'BYN');
  const maria = balances.find((b) => b.person.id === 'p2')!;
  assert.equal(maria.byCurrency.length, 2);
  assert.equal(maria.overallDirection, 'owed_to_me');

  const totals = computeTotalsByDirection(balances, 'BYN');
  assert.equal(totals.owedToMeByCurrency.length, 2);
  assert.ok(totals.totalOwedToMeInBase > 100);
});

test('Period summary isolates taken vs returned inside date bounds while keeping overall net', () => {
  const txs: DebtTransaction[] = [
    {
      id: 't1',
      personId: 'p1',
      categoryId: 'c1',
      type: 'lent',
      amount: 15.24,
      currency: 'BYN',
      date: '2026-11-10',
      dueDate: '',
      note: '',
      receiptId: '',
    },
    {
      id: 't2',
      personId: 'p1',
      categoryId: 'c1',
      type: 'returned_to_me',
      amount: 20,
      currency: 'BYN',
      date: '2026-12-04',
      dueDate: '',
      note: '',
      receiptId: '',
    },
  ];

  const decRows = computePeriodSummary(samplePeople, txs, '2026-12-01', '2026-12-31', 'ALL');
  assert.equal(decRows.length, 1);
  assert.equal(decRows[0].takenByPerson, 0);
  assert.equal(decRows[0].returnedByPerson, 20);
  assert.equal(decRows[0].periodNet, -20);
  assert.equal(decRows[0].currentOverallNet, -4.76);
});

test('Category stats compute percentages summing to 100%', () => {
  const txs: DebtTransaction[] = [
    {
      id: 't1',
      personId: 'p1',
      categoryId: 'c1',
      type: 'lent',
      amount: 25,
      currency: 'BYN',
      date: '2026-12-01',
      dueDate: '',
      note: '',
      receiptId: '',
    },
    {
      id: 't2',
      personId: 'p2',
      categoryId: 'c2',
      type: 'lent',
      amount: 75,
      currency: 'BYN',
      date: '2026-12-02',
      dueDate: '',
      note: '',
      receiptId: '',
    },
  ];

  const stats = computeCategoryStats(txs, sampleCategories, 'BYN');
  assert.equal(stats[0].category.name, 'Каршеринг');
  assert.equal(stats[0].percentage, 75);
  assert.equal(stats[1].percentage, 25);
});

test('Telegram deep link strips @ and URL-encodes reminder message', () => {
  const txs: DebtTransaction[] = [
    {
      id: 't1',
      personId: 'p1',
      categoryId: 'c1',
      type: 'lent',
      amount: 50,
      currency: 'BYN',
      date: '2026-12-01',
      dueDate: '',
      note: '',
      receiptId: '',
    },
  ];
  const balances = computePersonBalances(samplePeople, txs, 'BYN');
  const msg = buildReminderMessage(balances[0]);
  assert.ok(msg.includes('50'));
  const url = buildTelegramReminderUrl('@alex_gromov', msg)!;
  assert.ok(url.startsWith('https://t.me/alex_gromov?text='));
  assert.equal(roundCents(0.1 + 0.2), 0.3);
});
