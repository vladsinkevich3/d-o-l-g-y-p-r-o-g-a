import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildReminderMessage,
  buildTelegramReminderUrl,
  computeActiveDebtsByPerson,
  computeBulkSplit,
  computeCategoryStats,
  computeDebtDuration,
  computePeriodSummary,
  computePersonBalances,
  computeTotalsByDirection,
  formatDurationRu,
  roundCents,
} from './debtMath';
import {
  applyEditedPairRateValue,
  computeCryptoPriceInFiat,
  computePairRateValue,
  convertCryptoPriceFromFiatToUsd,
  convertCryptoToFiat,
  convertFiatAmount,
  convertFiatToCrypto,
  parseCryptoUsdFromCurrencyApi,
  parseMyfinCryptoHtml,
  parseMyfinNbrbHtml,
  parseNbrbApiRates,
  parseUsdRatesToBaseUsd,
} from './exchangeRates';
import {
  buildCustomThemePalette,
  clampGlassOpacity,
  getAllThemePalettes,
  getGlassSurfaceCssVars,
  getThemeCssVars,
  getThemePalette,
  isValidPaletteId,
  MAX_GLASS_OPACITY,
  MIN_GLASS_OPACITY,
  THEME_PALETTES,
} from './themePalettes';
import { getSeedPeople, getSeedTransactions } from './seedData';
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
  assert.ok(msg.includes('не тороплю'));
  assert.ok(msg.includes('напоминаю'));
  assert.ok(msg.includes('вернёшь'));
  const url = buildTelegramReminderUrl('@alex_gromov', msg)!;
  assert.ok(url.startsWith('https://t.me/alex_gromov?text='));
  assert.equal(roundCents(0.1 + 0.2), 0.3);
});

test('Imported PDF spreadsheet reconciles exact balances for every person', () => {
  const people = getSeedPeople();
  const txs = getSeedTransactions();
  const balances = computePersonBalances(people, txs, 'BYN', undefined, '2026-12-09');
  const byName = new Map(balances.map((b) => [b.person.name, b]));

  assert.equal(byName.get('Коля')!.totalInBase, 108.15);
  assert.equal(byName.get('Дима')!.totalInBase, 2.9);
  assert.equal(byName.get('Максим')!.totalInBase, 12.69);
  assert.equal(byName.get('Илья')!.totalInBase, 16.52);
  assert.equal(byName.get('Женя')!.totalInBase, 1.51);
  assert.equal(byName.get('Володя')!.totalInBase, 8.48);
  assert.equal(byName.get('Мирослав')!.totalInBase, 20.14);
  assert.equal(byName.get('Полина')!.totalInBase, 0);
  assert.equal(byName.get('Лера')!.totalInBase, 8.52);
  assert.equal(byName.get('Даша')!.totalInBase, -0.03);

  // Kolya has owed continuously since 31.05.2026 -> 192 days as of 2026-12-09
  assert.equal(byName.get('Коля')!.debtSinceDate, '2026-05-31');
  assert.equal(byName.get('Коля')!.debtDays, 192);
  assert.equal(byName.get('Полина')!.debtSinceDate, null);
  assert.equal(byName.get('Полина')!.debtDays, 0);
});

test('Debt duration resets when balance hits zero and restarts on next unpaid debt', () => {
  const txs: DebtTransaction[] = [
    {
      id: 't1',
      personId: 'p1',
      categoryId: 'c1',
      type: 'lent',
      amount: 10,
      currency: 'BYN',
      date: '2026-10-01',
      dueDate: '',
      note: '',
      receiptId: '',
    },
    {
      id: 't2',
      personId: 'p1',
      categoryId: 'c1',
      type: 'returned_to_me',
      amount: 10,
      currency: 'BYN',
      date: '2026-10-05',
      dueDate: '',
      note: '',
      receiptId: '',
    },
    {
      id: 't3',
      personId: 'p1',
      categoryId: 'c1',
      type: 'lent',
      amount: 5,
      currency: 'BYN',
      date: '2026-12-01',
      dueDate: '',
      note: '',
      receiptId: '',
    },
  ];
  const res = computeDebtDuration(txs, 'BYN', undefined, '2026-12-09');
  assert.equal(res.debtSinceDate, '2026-12-01');
  assert.equal(res.debtDays, 8);
  assert.equal(formatDurationRu(8), '8 дн.');
  assert.equal(formatDurationRu(192), '6 мес. 12 дн.');
});

test('computeBulkSplit splits 12 BYN across 4 people (me + 3 selected) into 3 BYN per person', () => {
  const withMe = computeBulkSplit({
    amount: 12,
    selectedCount: 3,
    splitMode: 'divide',
    includeMe: true,
  });
  assert.equal(withMe.divisor, 4);
  assert.equal(withMe.perPerson, 3);
  assert.equal(withMe.totalForOthers, 9);

  const withoutMe = computeBulkSplit({
    amount: 12,
    selectedCount: 3,
    splitMode: 'divide',
    includeMe: false,
  });
  assert.equal(withoutMe.divisor, 3);
  assert.equal(withoutMe.perPerson, 4);
  assert.equal(withoutMe.totalForOthers, 12);

  const eachMode = computeBulkSplit({
    amount: 2.5,
    selectedCount: 3,
    splitMode: 'each',
    includeMe: true,
  });
  assert.equal(eachMode.perPerson, 2.5);
  assert.equal(eachMode.totalForOthers, 7.5);
});

test('parseUsdRatesToBaseUsd inverts USD-quoted rates to 1-unit-in-USD accurately', () => {
  const parsed = parseUsdRatesToBaseUsd({
    USD: 1,
    EUR: 0.9259259,
    BYN: 3.03,
    RUB: 100,
    PLN: 4,
  });
  assert.ok(parsed);
  assert.equal(parsed.USD, 1);
  assert.equal(parsed.RUB, 0.01);
  assert.equal(parsed.PLN, 0.25);
  assert.ok(Math.abs(parsed.BYN - 1 / 3.03) < 0.0001);
});

test('Fiat pair direction toggle and crypto-to-USD parsing work accurately', () => {
  const rates = { USD: 1, BYN: 1 / 3.03, EUR: 1.08, RUB: 0.0102, PLN: 0.25 };
  // 1 USD in BYN = 3.03
  assert.equal(computePairRateValue('USD', 'BYN', 'to_ref', rates), 3.03);
  // 1 BYN in USD ≈ 0.33003
  assert.ok(Math.abs(computePairRateValue('USD', 'BYN', 'from_ref', rates) - 0.33003) < 0.0001);

  // Editing 1 USD -> BYN to 3.15 updates BYN USD value to ~0.31746 while USD remains 1
  const updated = applyEditedPairRateValue('USD', 'BYN', 'to_ref', 3.15, rates);
  assert.equal(updated.USD, 1);
  assert.equal(computePairRateValue('USD', 'BYN', 'to_ref', updated), 3.15);

  // Editing EUR -> BYN to 3.40 updates EUR cleanly against new BYN anchor
  const updatedEur = applyEditedPairRateValue('EUR', 'BYN', 'to_ref', 3.4, updated);
  assert.equal(computePairRateValue('EUR', 'BYN', 'to_ref', updatedEur), 3.4);

  // Crypto parsing: 1 USD = 0.0000105 BTC => 1 BTC ≈ 95238.10 USD
  const crypto = parseCryptoUsdFromCurrencyApi(
    { btc: 0.0000105, eth: 0.00029, usdt: 1, ton: 0.18 },
    ['BTC', 'ETH', 'USDT', 'TON']
  );
  assert.ok(crypto.BTC > 95000);
  assert.equal(crypto.USDT, 1);
  assert.ok(Math.abs(crypto.TON - 1 / 0.18) < 0.01);
});

test('Live Currency and Crypto Calculator calculations match user requirements', () => {
  const fiatRates = {
    USD: 1,
    BYN: 1 / 3.03, // 1 USD = 3.03 BYN
    RUB: 0.0102, // 1 USD ≈ 98.04 RUB
    EUR: 1.08, // 1 EUR = 1.08 USD
  };
  const cryptoRates = {
    BTC: 96500,
    ETH: 3420,
    USDT: 1,
    TON: 5.45,
    SOL: 215,
  };

  // 1. User example: 100 USD -> 303 BYN
  const bynResult = convertFiatAmount(100, 'USD', 'BYN', fiatRates);
  assert.equal(bynResult, 303);

  // 2. Reverse: 303 BYN -> 100 USD
  const usdReverse = convertFiatAmount(303, 'BYN', 'USD', fiatRates);
  assert.equal(usdReverse, 100);

  // 3. 100 USD to RUB -> 9803.92 RUB
  const rubResult = convertFiatAmount(100, 'USD', 'RUB', fiatRates);
  assert.ok(Math.abs(rubResult - 9803.92) < 0.02);

  // 4. Crypto prices quoted in RUB (Russian Ruble)
  const btcRub = computeCryptoPriceInFiat('BTC', 'RUB', cryptoRates, fiatRates);
  assert.ok(btcRub > 9000000);
  const usdtRub = computeCryptoPriceInFiat('USDT', 'RUB', cryptoRates, fiatRates);
  assert.ok(Math.abs(usdtRub - 98.04) < 0.02);
  const tonRub = computeCryptoPriceInFiat('TON', 'RUB', cryptoRates, fiatRates);
  assert.ok(Math.abs(tonRub - 534.31) < 0.02);

  // 5. Crypto prices quoted in BYN (Belarusian Ruble)
  const tonByn = computeCryptoPriceInFiat('TON', 'BYN', cryptoRates, fiatRates);
  // 5.45 * 3.03 ≈ 16.51 BYN
  assert.ok(Math.abs(tonByn - 16.51) < 0.02);

  // 6. Crypto to Fiat conversion: 0.05 BTC in RUB
  const cryptoConvRub = convertCryptoToFiat(0.05, 'BTC', 'RUB', cryptoRates, fiatRates);
  assert.ok(Math.abs(cryptoConvRub - 0.05 * btcRub) < 0.1);

  // 7. Fiat to Crypto conversion: 10 000 RUB in USDT
  const usdtFromRub = convertFiatToCrypto(10000, 'RUB', 'USDT', cryptoRates, fiatRates);
  assert.ok(Math.abs(usdtFromRub - 102.0) < 0.1);

  // 8. Editing crypto in quote currency (e.g. USDT set to 100 RUB)
  const editedUsd = convertCryptoPriceFromFiatToUsd(100, 'RUB', fiatRates);
  assert.equal(editedUsd, 1.02);
});

test('THEME_PALETTES provides >=12 themes, custom theme builder, and glass opacity scaling', () => {
  assert.ok(THEME_PALETTES.length >= 12);
  assert.equal(isValidPaletteId('violet'), true);
  assert.equal(isValidPaletteId('frost'), true);
  assert.equal(isValidPaletteId('unknown'), false);
  assert.equal(getThemePalette('unknown').id, 'ocean');

  for (const p of THEME_PALETTES) {
    const lightVars = getThemeCssVars(p.id, false);
    const darkVars = getThemeCssVars(p.id, true);
    assert.ok(lightVars['--app-accent'].startsWith('#'));
    assert.ok(darkVars['--app-accent'].startsWith('#'));
    assert.ok(lightVars['--app-ambient-1'].includes('rgba'));
    assert.ok(darkVars['--app-ambient-1'].includes('rgba'));
  }

  const customTheme = {
    id: 'custom_mint_test' as const,
    name: 'Мята',
    accentHex: '#10B981',
    ambientHex: '#38BDF8',
  };
  const built = buildCustomThemePalette(customTheme);
  assert.equal(built.name, 'Мята');
  assert.equal(built.isCustom, true);
  assert.equal(isValidPaletteId('custom_mint_test', [customTheme]), true);
  assert.equal(getAllThemePalettes([customTheme]).length, THEME_PALETTES.length + 1);

  const customVars = getThemeCssVars('custom_mint_test', false, [customTheme], 0.25);
  assert.ok(customVars['--lg-surface'].startsWith('rgba(255, 255, 255,'));
  assert.ok(customVars['--app-accent-rgb'].includes(','));
  assert.equal(clampGlassOpacity(0.05), MIN_GLASS_OPACITY);
  assert.equal(clampGlassOpacity(0.99), MAX_GLASS_OPACITY);
  assert.ok(getGlassSurfaceCssVars(0.3, true)['--lg-surface'].includes('0.30'));
  assert.equal(isValidPaletteId('ruby'), true);
  assert.ok(getThemePalette('ruby').dark.ambient1.includes('rgba'));
});

test('parseMyfinNbrbHtml and parseMyfinCryptoHtml accurately parse myfin.by markup', () => {
  const sampleNbrbHtml = `
    <table>
      <tr class="row head"><th>Валюта</th><th>Курс</th><th>Курс на завтра</th><th>Код</th><th>Единиц</th></tr>
      <tr class="row body odd"><td><a href="/bank/kursy_valjut_nbrb/usd">Доллар США</a></td><td>3.0276</td><td>3.0228</td><td>USD</td><td>1</td></tr>
      <tr class="row body even"><td><a href="/bank/kursy_valjut_nbrb/eur">Евро</a></td><td>3.2905</td><td>3.2848</td><td>EUR</td><td>1</td></tr>
      <tr class="row body odd"><td><a href="/bank/kursy_valjut_nbrb/rub">Российский рубль</a></td><td>3.6661</td><td>3.6688</td><td>RUB</td><td>100</td></tr>
      <tr class="row body even"><td><a href="/bank/kursy_valjut_nbrb/pln">Польский злотый</a></td><td>7.3941</td><td>7.3812</td><td>PLN</td><td>10</td></tr>
    </table>
  `;
  const parsed = parseMyfinNbrbHtml(sampleNbrbHtml);
  assert.ok(parsed);
  assert.equal(parsed.extendedFiat.USD, 1);
  // 100 USD -> 302.76 BYN
  assert.equal(convertFiatAmount(100, 'USD', 'BYN', parsed.extendedFiat), 302.76);
  // 100 RUB = 3.6661 BYN, 1 USD = 3.0276 BYN => 100 RUB ≈ 1.2109 USD
  assert.ok(Math.abs(convertFiatAmount(100, 'RUB', 'USD', parsed.extendedFiat) - 1.2109) < 0.01);
  // 10 PLN = 7.3941 BYN
  assert.ok(Math.abs(convertFiatAmount(10, 'PLN', 'BYN', parsed.extendedFiat) - 7.3941) < 0.01);

  const sampleCryptoHtml = `
    <div class="products-table__body-item" data-key="0">
      <div class="crypto__name">Bitcoin</div><div class="crypto__abbr">BTC</div>
      <div class="products-table__body-item-cell--cost"><span class="accent">48 145.5</span></div>
    </div>
    <div class="products-table__body-item" data-key="1">
      <div class="crypto__name">Ethereum</div><div class="crypto__abbr">ETH</div>
      <div class="products-table__body-item-cell--cost"><span class="accent">1 470.38</span></div>
    </div>
  `;
  const crypto = parseMyfinCryptoHtml(sampleCryptoHtml);
  assert.equal(crypto.BTC, 48145.5);
  assert.equal(crypto.ETH, 1470.38);

  const nbrbApi = parseNbrbApiRates([
    { Cur_Abbreviation: 'USD', Cur_Scale: 1, Cur_OfficialRate: 3.03 },
    { Cur_Abbreviation: 'EUR', Cur_Scale: 1, Cur_OfficialRate: 3.3 },
    { Cur_Abbreviation: 'RUB', Cur_Scale: 100, Cur_OfficialRate: 3.66 },
  ]);
  assert.ok(nbrbApi);
  assert.equal(convertFiatAmount(100, 'USD', 'BYN', nbrbApi), 303);
});

test('computeActiveDebtsByPerson matches newest debts covering net balance and flags partial entries', () => {
  const txs: DebtTransaction[] = [
    // Person p1: lent 50 (old), lent 10, lent 25, returned 45 => owes 40 BYN
    // LIFO walk: takes 25 (full), then 10 (full), then 5 of 50 (partial remainder 5 out of 50)
    { id: 't1', personId: 'p1', categoryId: 'c1', type: 'lent', amount: 50, currency: 'BYN', date: '2026-10-01', dueDate: '', note: 'Старый долг', receiptId: '' },
    { id: 't2', personId: 'p1', categoryId: 'c1', type: 'lent', amount: 10, currency: 'BYN', date: '2026-11-10', dueDate: '', note: 'Обед', receiptId: '' },
    { id: 't3', personId: 'p1', categoryId: 'c2', type: 'lent', amount: 25, currency: 'BYN', date: '2026-12-01', dueDate: '', note: 'Такси', receiptId: '' },
    { id: 't4', personId: 'p1', categoryId: 'c1', type: 'returned_to_me', amount: 45, currency: 'BYN', date: '2026-12-05', dueDate: '', note: 'Часть', receiptId: '' },
    // Person p2: settled in BYN, owes 30 USD
    { id: 't5', personId: 'p2', categoryId: 'c1', type: 'lent', amount: 20, currency: 'BYN', date: '2026-11-01', dueDate: '', note: '', receiptId: '' },
    { id: 't6', personId: 'p2', categoryId: 'c1', type: 'returned_to_me', amount: 20, currency: 'BYN', date: '2026-11-02', dueDate: '', note: '', receiptId: '' },
    { id: 't7', personId: 'p2', categoryId: 'c2', type: 'lent', amount: 30, currency: 'USD', date: '2026-12-02', dueDate: '', note: 'Подписка', receiptId: '' },
  ];

  const groups = computeActiveDebtsByPerson(samplePeople, txs, 'BYN', undefined, '2026-12-10');
  assert.equal(groups.length, 2);

  const alex = groups.find((g) => g.person.id === 'p1')!;
  assert.equal(alex.currencyGroups.length, 1);
  assert.equal(alex.currencyGroups[0].absAmount, 40);
  assert.equal(alex.currencyGroups[0].direction, 'owed_to_me');
  assert.equal(alex.currencyGroups[0].items.length, 3);
  assert.equal(alex.currencyGroups[0].items[0].transaction.id, 't3');
  assert.equal(alex.currencyGroups[0].items[0].isPartial, false);
  assert.equal(alex.currencyGroups[0].items[1].transaction.id, 't2');
  assert.equal(alex.currencyGroups[0].items[1].isPartial, false);
  assert.equal(alex.currencyGroups[0].items[2].transaction.id, 't1');
  assert.equal(alex.currencyGroups[0].items[2].remainingAmount, 5);
  assert.equal(alex.currencyGroups[0].items[2].originalAmount, 50);
  assert.equal(alex.currencyGroups[0].items[2].isPartial, true);

  const maria = groups.find((g) => g.person.id === 'p2')!;
  assert.equal(maria.currencyGroups.length, 1);
  assert.equal(maria.currencyGroups[0].currency, 'USD');
  assert.equal(maria.currencyGroups[0].absAmount, 30);
});

test('computeActiveDebtsByPerson handles overpayment flip cleanly', () => {
  const txs: DebtTransaction[] = [
    { id: 't1', personId: 'p1', categoryId: 'c1', type: 'lent', amount: 15.24, currency: 'BYN', date: '2026-12-01', dueDate: '', note: '', receiptId: '' },
    { id: 't2', personId: 'p1', categoryId: 'c1', type: 'returned_to_me', amount: 20, currency: 'BYN', date: '2026-12-05', dueDate: '', note: 'Переплата', receiptId: '' },
  ];
  const groups = computeActiveDebtsByPerson(samplePeople, txs, 'BYN', undefined, '2026-12-10');
  assert.equal(groups.length, 1);
  assert.equal(groups[0].currencyGroups[0].direction, 'i_owe');
  assert.equal(groups[0].currencyGroups[0].absAmount, 4.76);
  assert.equal(groups[0].currencyGroups[0].items.length, 1);
  assert.equal(groups[0].currencyGroups[0].items[0].transaction.id, 't2');
  assert.equal(groups[0].currencyGroups[0].items[0].remainingAmount, 4.76);
  assert.equal(groups[0].currencyGroups[0].items[0].isPartial, true);
});



