import { Category, DebtTransaction, Person, RepaymentSchedule } from '../types/debt';

export function getSeedCategories(): Category[] {
  return [
    { id: 'cat_carsharing', name: 'Каршеринг', color: '#0284c7' },
    { id: 'cat_food', name: 'Еда', color: '#d97706' },
    { id: 'cat_entertainment', name: 'Развлечения', color: '#7c3aed' },
    { id: 'cat_taxi', name: 'Такси', color: '#0d9488' },
    { id: 'cat_housing', name: 'Жильё', color: '#475569' },
    { id: 'cat_other', name: 'Прочее', color: '#64748b' },
  ];
}

export function getSeedPeople(): Person[] {
  return [
    {
      id: 'person_maria',
      name: 'Мария Соколова',
      telegram: '@masha_sokol',
      phone: '+375291234567',
      note: 'Совместные поездки и билеты',
    },
    {
      id: 'person_alexey',
      name: 'Алексей Громов',
      telegram: '@alex_gromov',
      phone: '+375297654321',
      note: 'Обеды в офисе — переплатил 4.76 BYN',
    },
    {
      id: 'person_dmitry',
      name: 'Дмитрий Волков',
      telegram: '@d_volkov',
      phone: '',
      note: 'Концерт и каршеринг',
    },
    {
      id: 'person_katya',
      name: 'Екатерина Новикова',
      telegram: '@katya_nov',
      phone: '',
      note: 'Аренда домика на выходные',
    },
  ];
}

function daysOffsetISO(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

export function getSeedTransactions(): DebtTransaction[] {
  return [
    {
      id: 'tx_seed_1',
      personId: 'person_maria',
      categoryId: 'cat_carsharing',
      type: 'lent',
      amount: 120,
      currency: 'BYN',
      date: daysOffsetISO(-9),
      dueDate: daysOffsetISO(3),
      note: 'Поездка на каршеринге за город',
      receiptId: '',
    },
    {
      id: 'tx_seed_2',
      personId: 'person_maria',
      categoryId: 'cat_entertainment',
      type: 'lent',
      amount: 45.5,
      currency: 'BYN',
      date: daysOffsetISO(-6),
      dueDate: '',
      note: 'Билеты в кино и попкорн',
      receiptId: '',
    },
    {
      id: 'tx_seed_3',
      personId: 'person_maria',
      categoryId: 'cat_carsharing',
      type: 'returned_to_me',
      amount: 50,
      currency: 'BYN',
      date: daysOffsetISO(-2),
      dueDate: '',
      note: 'Частичный перевод на карту',
      receiptId: '',
    },
    {
      id: 'tx_seed_4',
      personId: 'person_alexey',
      categoryId: 'cat_food',
      type: 'lent',
      amount: 15.24,
      currency: 'BYN',
      date: daysOffsetISO(-5),
      dueDate: '',
      note: 'Кофе и бизнес-ланч',
      receiptId: '',
    },
    {
      id: 'tx_seed_5',
      personId: 'person_alexey',
      categoryId: 'cat_food',
      type: 'returned_to_me',
      amount: 20,
      currency: 'BYN',
      date: daysOffsetISO(-1),
      dueDate: '',
      note: 'Скинул 20 BYN одной суммой (сдача 4.76 BYN)',
      receiptId: '',
    },
    {
      id: 'tx_seed_6',
      personId: 'person_dmitry',
      categoryId: 'cat_entertainment',
      type: 'lent',
      amount: 85,
      currency: 'USD',
      date: daysOffsetISO(-12),
      dueDate: daysOffsetISO(-2),
      note: 'Билет на фестиваль',
      receiptId: '',
    },
    {
      id: 'tx_seed_7',
      personId: 'person_dmitry',
      categoryId: 'cat_taxi',
      type: 'lent',
      amount: 30,
      currency: 'BYN',
      date: daysOffsetISO(-3),
      dueDate: daysOffsetISO(5),
      note: 'Ночное такси домой',
      receiptId: '',
    },
    {
      id: 'tx_seed_8',
      personId: 'person_katya',
      categoryId: 'cat_housing',
      type: 'lent',
      amount: 64,
      currency: 'EUR',
      date: daysOffsetISO(-18),
      dueDate: '',
      note: 'Бронь домика у озера',
      receiptId: '',
    },
    {
      id: 'tx_seed_9',
      personId: 'person_katya',
      categoryId: 'cat_housing',
      type: 'returned_to_me',
      amount: 64,
      currency: 'EUR',
      date: daysOffsetISO(-14),
      dueDate: '',
      note: 'Полный расчёт по домику',
      receiptId: '',
    },
  ];
}

export function getSeedSchedules(): RepaymentSchedule[] {
  return [
    {
      id: 'sched_seed_1',
      personId: 'person_maria',
      amount: 115.5,
      currency: 'BYN',
      dueDate: daysOffsetISO(3),
      status: 'pending',
      note: 'Остаток за каршеринг и кино',
      linkedTxId: '',
    },
    {
      id: 'sched_seed_2',
      personId: 'person_dmitry',
      amount: 85,
      currency: 'USD',
      dueDate: daysOffsetISO(-2),
      status: 'pending',
      note: 'За билет на фестиваль',
      linkedTxId: '',
    },
    {
      id: 'sched_seed_3',
      personId: 'person_dmitry',
      amount: 30,
      currency: 'BYN',
      dueDate: daysOffsetISO(5),
      status: 'pending',
      note: 'За такси',
      linkedTxId: '',
    },
  ];
}
