import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, ExternalLink, Image as ImageIcon, Plus, Trash2, Users, X } from 'lucide-react';
import {
  Category,
  CURRENCIES,
  CurrencyCode,
  DebtTransaction,
  Person,
  PersonBalanceSummary,
  ReceiptRecord,
  RepaymentSchedule,
  TRANSACTION_TYPE_LABELS,
  TransactionType,
} from '../types/debt';
import {
  buildReminderMessage,
  buildTelegramReminderUrl,
  buildWhatsAppReminderUrl,
  computeBulkSplit,
  formatMoney,
  generateSafeId,
  roundCents,
} from '../utils/debtMath';
import { compressReceiptImage } from '../utils/imageCompress';

export function TransactionModal({
  isOpen,
  onClose,
  people,
  categories,
  initialTx,
  initialBulkMode,
  presetPersonId,
  presetType,
  presetAmount,
  presetCurrency,
  existingReceipt,
  onSave,
  onSaveBulk,
  onQuickAddCategory,
  onQuickAddPerson,
}: {
  isOpen: boolean;
  onClose: () => void;
  people: Person[];
  categories: Category[];
  initialTx: DebtTransaction | null;
  initialBulkMode?: boolean;
  presetPersonId?: string;
  presetType?: TransactionType;
  presetAmount?: number;
  presetCurrency?: CurrencyCode;
  existingReceipt?: ReceiptRecord | null;
  onSave: (tx: DebtTransaction, receipt: ReceiptRecord | null, isNew: boolean) => Promise<void>;
  onSaveBulk: (txs: DebtTransaction[], receipt: ReceiptRecord | null) => Promise<void>;
  onQuickAddCategory: (name: string) => Promise<Category>;
  onQuickAddPerson: (name: string, telegram: string) => Promise<Person>;
}) {
  const today = new Date().toISOString().slice(0, 10);

  const [bulkMode, setBulkMode] = useState(false);
  const [selectedPersonIds, setSelectedPersonIds] = useState<string[]>([]);
  const [splitMode, setSplitMode] = useState<'each' | 'divide'>('each');
  const [includeMe, setIncludeMe] = useState(false);

  const [personId, setPersonId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [type, setType] = useState<TransactionType>('lent');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>('BYN');
  const [date, setDate] = useState(today);
  const [dueDate, setDueDate] = useState('');
  const [note, setNote] = useState('');
  const [receiptDataUrl, setReceiptDataUrl] = useState('');
  const [receiptFileName, setReceiptFileName] = useState('');
  const [receiptId, setReceiptId] = useState('');

  const [showNewCat, setShowNewCat] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [showNewPerson, setShowNewPerson] = useState(false);
  const [newPersonName, setNewPersonName] = useState('');
  const [newPersonTg, setNewPersonTg] = useState('');

  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const defaultBulkCategoryId = useMemo(
    () => categories.find((c) => c.id === 'cat_karsha')?.id || categories[0]?.id || '',
    [categories]
  );

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setShowNewCat(false);
    setShowNewPerson(false);
    setNewCatName('');
    setNewPersonName('');
    setNewPersonTg('');

    if (initialTx) {
      setBulkMode(false);
      setSelectedPersonIds([]);
      setSplitMode('each');
      setIncludeMe(false);
      setPersonId(initialTx.personId);
      setCategoryId(initialTx.categoryId);
      setType(initialTx.type);
      setAmount(String(initialTx.amount));
      setCurrency(initialTx.currency);
      setDate(initialTx.date);
      setDueDate(initialTx.dueDate || '');
      setNote(initialTx.note || '');
      setReceiptId(initialTx.receiptId || '');
      setReceiptDataUrl(existingReceipt?.dataUrl || '');
      setReceiptFileName(existingReceipt?.fileName || '');
    } else {
      const isBulk = Boolean(initialBulkMode);
      setBulkMode(isBulk);
      setSelectedPersonIds(presetPersonId ? [presetPersonId] : []);
      setSplitMode('each');
      setIncludeMe(false);
      setPersonId(presetPersonId || people[0]?.id || '');
      setCategoryId(isBulk ? defaultBulkCategoryId : categories[0]?.id || '');
      setType(presetType || 'lent');
      setAmount(presetAmount ? String(presetAmount) : '');
      setCurrency(presetCurrency || 'BYN');
      setDate(today);
      setDueDate('');
      setNote('');
      setReceiptId('');
      setReceiptDataUrl('');
      setReceiptFileName('');
    }
  }, [
    isOpen,
    initialTx,
    initialBulkMode,
    presetPersonId,
    presetType,
    presetAmount,
    presetCurrency,
    people,
    categories,
    defaultBulkCategoryId,
    existingReceipt,
    today,
  ]);

  const parsedAmountPreview = Number(amount.replace(',', '.'));
  const bulkPerPersonPreview = useMemo(() => {
    if (!bulkMode) return { perPerson: 0, totalForOthers: 0, divisor: 0 };
    return computeBulkSplit({
      amount: parsedAmountPreview,
      selectedCount: selectedPersonIds.length,
      splitMode,
      includeMe,
    });
  }, [bulkMode, parsedAmountPreview, selectedPersonIds.length, splitMode, includeMe]);

  if (!isOpen) return null;

  const toggleBulkMode = (nextBulk: boolean) => {
    setBulkMode(nextBulk);
    setError('');
    if (nextBulk && (!categoryId || categoryId === categories[0]?.id)) {
      setCategoryId(defaultBulkCategoryId);
    }
  };

  const togglePersonCheck = (id: string) => {
    setSelectedPersonIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    try {
      const compressed = await compressReceiptImage(file);
      setReceiptDataUrl(compressed);
      setReceiptFileName(file.name.slice(0, 120));
      if (!receiptId) setReceiptId(generateSafeId('rec'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка загрузки фото чека.');
    }
  };

  const handleQuickCat = async () => {
    if (!newCatName.trim()) return;
    const created = await onQuickAddCategory(newCatName.trim());
    setCategoryId(created.id);
    setNewCatName('');
    setShowNewCat(false);
  };

  const handleQuickPerson = async () => {
    if (!newPersonName.trim()) return;
    const created = await onQuickAddPerson(newPersonName.trim(), newPersonTg.trim());
    setPersonId(created.id);
    if (bulkMode) {
      setSelectedPersonIds((prev) => [...prev, created.id]);
    }
    setNewPersonName('');
    setNewPersonTg('');
    setShowNewPerson(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const parsedAmount = Number(amount.replace(',', '.'));
    if (!categoryId) {
      setError('Выберите категорию.');
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError('Введите корректную сумму больше нуля.');
      return;
    }
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setError('Укажите корректную дату.');
      return;
    }

    if (bulkMode && !initialTx) {
      if (selectedPersonIds.length === 0) {
        setError('Выберите хотя бы одного человека из списка.');
        return;
      }
      const { perPerson: perPersonAmount } = computeBulkSplit({
        amount: parsedAmount,
        selectedCount: selectedPersonIds.length,
        splitMode,
        includeMe,
      });
      if (perPersonAmount < 0.01) {
        setError('Сумма на человека должна быть не менее 0.01.');
        return;
      }

      setSaving(true);
      try {
        const finalReceiptId = receiptDataUrl ? receiptId || generateSafeId('rec') : '';
        const txs: DebtTransaction[] = selectedPersonIds.map((pid, idx) => ({
          id: generateSafeId('tx'),
          personId: pid,
          categoryId,
          type,
          amount: perPersonAmount,
          currency,
          date,
          dueDate: dueDate || '',
          note: note.trim(),
          receiptId: idx === 0 ? finalReceiptId : '',
        }));
        const receipt: ReceiptRecord | null =
          receiptDataUrl && txs.length > 0
            ? {
                id: finalReceiptId,
                txId: txs[0].id,
                dataUrl: receiptDataUrl,
                fileName: receiptFileName || 'receipt.jpg',
              }
            : null;
        await onSaveBulk(txs, receipt);
        onClose();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Не удалось сохранить массовую запись.');
      } finally {
        setSaving(false);
      }
      return;
    }

    if (!personId) {
      setError('Выберите или добавьте человека.');
      return;
    }

    setSaving(true);
    try {
      const txId = initialTx?.id || generateSafeId('tx');
      const finalReceiptId = receiptDataUrl ? receiptId || generateSafeId('rec') : '';
      const tx: DebtTransaction = {
        id: txId,
        personId,
        categoryId,
        type,
        amount: roundCents(parsedAmount),
        currency,
        date,
        dueDate: dueDate || '',
        note: note.trim(),
        receiptId: finalReceiptId,
      };
      const receipt: ReceiptRecord | null = receiptDataUrl
        ? {
            id: finalReceiptId,
            txId,
            dataUrl: receiptDataUrl,
            fileName: receiptFileName || 'receipt.jpg',
          }
        : null;

      await onSave(tx, receipt, !initialTx);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось сохранить запись.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-xs p-0 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tx-modal-title"
    >
      <div className="w-full sm:max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-t-2xl sm:rounded-xl p-5 sm:p-6 max-h-[92dvh] overflow-y-auto pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:pb-6">
        <div className="flex items-center justify-between mb-4">
          <h2 id="tx-modal-title" className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            {initialTx ? 'Редактировать запись' : bulkMode ? 'Массовый долг' : 'Новая операция'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть окно операции"
            className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 flex items-center justify-center p-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg transition-colors"
          >
            <X className="w-5 h-5 sm:w-4 sm:h-4" />
          </button>
        </div>

        {!initialTx && (
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg mb-4">
            <button
              type="button"
              onClick={() => toggleBulkMode(false)}
              className={`min-h-[40px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                !bulkMode
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Одна запись
            </button>
            <button
              type="button"
              onClick={() => toggleBulkMode(true)}
              className={`min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                bulkMode
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Массово (на компанию)</span>
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            {(['lent', 'returned_to_me', 'i_borrowed', 'i_returned'] as TransactionType[]).map(
              (t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setType(t)}
                  className={`min-h-[40px] sm:min-h-0 px-2.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    type === t
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {TRANSACTION_TYPE_LABELS[t]}
                </button>
              )
            )}
          </div>

          {/* People selector: Multi-select in bulk mode, single dropdown in single mode */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="tx-person" className="text-xs font-medium text-slate-600 dark:text-slate-300">
                {bulkMode
                  ? `Участники (${selectedPersonIds.length} выбр.)`
                  : 'Человек'}
              </label>
              <div className="flex items-center gap-3">
                {bulkMode && people.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedPersonIds(
                        selectedPersonIds.length === people.length ? [] : people.map((p) => p.id)
                      )
                    }
                    className="text-xs text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white underline underline-offset-2"
                  >
                    {selectedPersonIds.length === people.length ? 'Снять всех' : 'Выбрать всех'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowNewPerson(!showNewPerson)}
                  className="text-xs text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white underline underline-offset-2"
                >
                  {showNewPerson ? 'Отмена' : '+ Новый контакт'}
                </button>
              </div>
            </div>

            {showNewPerson && (
              <div className="flex flex-col sm:flex-row gap-2 mb-2">
                <input
                  type="text"
                  value={newPersonName}
                  onChange={(e) => setNewPersonName(e.target.value)}
                  placeholder="Имя (например, Иван)"
                  className="flex-1 min-h-[44px] sm:min-h-0 px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                />
                <input
                  type="text"
                  value={newPersonTg}
                  onChange={(e) => setNewPersonTg(e.target.value)}
                  placeholder="@telegram"
                  className="sm:w-36 min-h-[44px] sm:min-h-0 px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                />
                <button
                  type="button"
                  onClick={handleQuickPerson}
                  className="min-h-[44px] sm:min-h-0 px-3 py-2 text-xs font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 rounded-lg whitespace-nowrap"
                >
                  Добавить
                </button>
              </div>
            )}

            {bulkMode ? (
              <div className="grid grid-cols-2 gap-1.5 max-h-44 overflow-y-auto p-1.5 border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-50/70 dark:bg-slate-950/60">
                {people.length === 0 ? (
                  <p className="col-span-2 text-xs text-slate-500 p-2">Сначала добавьте людей.</p>
                ) : (
                  people.map((p) => {
                    const checked = selectedPersonIds.includes(p.id);
                    return (
                      <label
                        key={p.id}
                        className={`flex items-center gap-2.5 min-h-[44px] px-2.5 py-2 rounded-lg border cursor-pointer transition-colors select-none ${
                          checked
                            ? 'bg-white dark:bg-slate-900 border-slate-900 dark:border-slate-200 text-slate-900 dark:text-slate-100'
                            : 'bg-white/60 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => togglePersonCheck(p.id)}
                          className="w-4 h-4 accent-slate-900 dark:accent-slate-100 shrink-0"
                        />
                        <span className="text-sm font-medium truncate">{p.name}</span>
                      </label>
                    );
                  })
                )}
              </div>
            ) : (
              !showNewPerson && (
                <select
                  id="tx-person"
                  value={personId}
                  onChange={(e) => setPersonId(e.target.value)}
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                >
                  {people.length === 0 && <option value="">Сначала добавьте человека</option>}
                  {people.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} {p.telegram ? `(${p.telegram})` : ''}
                    </option>
                  ))}
                </select>
              )
            )}
          </div>

          {bulkMode && (
            <div className="space-y-2.5 p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  Расчёт суммы:
                </span>
                <div className="flex items-center gap-1 p-0.5 bg-slate-200/70 dark:bg-slate-800 rounded-md">
                  <button
                    type="button"
                    onClick={() => setSplitMode('each')}
                    className={`px-2.5 py-1 text-xs font-medium rounded-sm transition-colors ${
                      splitMode === 'each'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    На каждого
                  </button>
                  <button
                    type="button"
                    onClick={() => setSplitMode('divide')}
                    className={`px-2.5 py-1 text-xs font-medium rounded-sm transition-colors ${
                      splitMode === 'divide'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Поровну
                  </button>
                </div>
              </div>

              <label className="flex items-center justify-between gap-3 pt-2 border-t border-slate-200/80 dark:border-slate-800/80 cursor-pointer select-none min-h-[40px]">
                <div className="min-w-0">
                  <div className="text-xs font-medium text-slate-800 dark:text-slate-200">
                    Учитывать меня
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Делить общий чек на вас + выбранных ({selectedPersonIds.length + 1} чел.)
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={includeMe}
                  aria-label="Учитывать меня"
                  onClick={() => {
                    const next = !includeMe;
                    setIncludeMe(next);
                    if (next && splitMode === 'each') {
                      setSplitMode('divide');
                    }
                  }}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                    includeMe ? 'bg-slate-900 dark:bg-slate-100' : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white dark:bg-slate-900 transition-transform ${
                      includeMe ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </label>
            </div>
          )}

          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label htmlFor="tx-amount" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                {bulkMode
                  ? splitMode === 'each'
                    ? 'Сумма на каждого человека'
                    : 'Общая сумма чека'
                  : 'Сумма'}
              </label>
              <input
                id="tx-amount"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder={splitMode === 'divide' ? '12.00' : '2.50'}
                className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-sm font-mono-num bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="tx-currency" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Валюта
              </label>
              <select
                id="tx-currency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-sm font-mono-num bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              >
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {bulkMode && selectedPersonIds.length > 0 && bulkPerPersonPreview.perPerson > 0 && (
            <div className="text-xs font-mono-num text-emerald-700 dark:text-emerald-400 bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900/60 rounded-lg px-3 py-2">
              {splitMode === 'each'
                ? `${selectedPersonIds.length} чел. × ${formatMoney(bulkPerPersonPreview.perPerson, currency)} = ${formatMoney(bulkPerPersonPreview.totalForOthers, currency)}`
                : includeMe
                  ? `По ${formatMoney(bulkPerPersonPreview.perPerson, currency)} каждому (вы + ${selectedPersonIds.length} = ${bulkPerPersonPreview.divisor} чел.) · в долги ${formatMoney(bulkPerPersonPreview.totalForOthers, currency)}`
                  : `По ${formatMoney(bulkPerPersonPreview.perPerson, currency)} каждому (${selectedPersonIds.length} чел.)`}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="tx-date" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Дата операции (можно изменить)
              </label>
              <input
                id="tx-date"
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-sm font-mono-num bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="tx-due-date" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Срок возврата (необязательно)
              </label>
              <input
                id="tx-due-date"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-sm font-mono-num bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="tx-category" className="text-xs font-medium text-slate-600 dark:text-slate-300">
                Категория
              </label>
              <button
                type="button"
                onClick={() => setShowNewCat(!showNewCat)}
                className="text-xs text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white underline underline-offset-2"
              >
                {showNewCat ? 'Отмена' : '+ Новая категория'}
              </button>
            </div>
            {showNewCat ? (
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder="Например, Кофе"
                  className="flex-1 min-h-[44px] sm:min-h-0 px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                />
                <button
                  type="button"
                  onClick={handleQuickCat}
                  className="min-h-[44px] sm:min-h-0 px-3 py-2 text-xs font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 rounded-lg whitespace-nowrap"
                >
                  Создать
                </button>
              </div>
            ) : (
              <select
                id="tx-category"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div>
            <label htmlFor="tx-note" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Комментарий
            </label>
            <input
              id="tx-note"
              type="text"
              maxLength={400}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={bulkMode ? 'Например, поездка до общаги' : 'За что долг или детали перевода'}
              className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <span className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Фото чека (необязательно)
            </span>
            {receiptDataUrl ? (
              <div className="flex items-center justify-between gap-3 p-2.5 border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-950">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={receiptDataUrl}
                    alt="Чек"
                    className="w-10 h-10 object-cover rounded-md border border-slate-200 dark:border-slate-700 shrink-0"
                  />
                  <span className="text-xs text-slate-700 dark:text-slate-300 truncate">
                    {receiptFileName || 'Чек прикреплён'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setReceiptDataUrl('');
                    setReceiptFileName('');
                    setReceiptId('');
                  }}
                  aria-label="Удалить фото чека"
                  className="p-2 text-slate-500 hover:text-rose-600 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <label className="min-h-[44px] flex items-center justify-center gap-2 px-4 py-2.5 border border-dashed border-slate-300 dark:border-slate-700 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:border-slate-400 dark:hover:border-slate-500 cursor-pointer transition-colors">
                <ImageIcon className="w-4 h-4" />
                <span>Загрузить фото чека</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="sr-only"
                />
              </label>
            )}
          </div>

          {error && (
            <p className="text-xs text-rose-600 dark:text-rose-400" role="alert">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] sm:min-h-0 px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-lg transition-colors"
            >
              Отмена
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] sm:min-h-0 px-5 py-2 text-sm font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 rounded-lg hover:opacity-90 disabled:opacity-50 transition-opacity"
            >
              {saving
                ? 'Сохранение...'
                : initialTx
                  ? 'Сохранить изменения'
                  : bulkMode
                    ? `Добавить (${selectedPersonIds.length})`
                    : 'Добавить запись'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function ReminderModal({
  summary,
  schedules,
  onClose,
}: {
  summary: PersonBalanceSummary | null;
  schedules: RepaymentSchedule[];
  onClose: () => void;
}) {
  const [message, setMessage] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!summary) return;
    setMessage(buildReminderMessage(summary, schedules));
    setCopied(false);
  }, [summary, schedules]);

  if (!summary) return null;

  const tgUrl = buildTelegramReminderUrl(summary.person.telegram, message);
  const waUrl = buildWhatsAppReminderUrl(summary.person.phone, message);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reminder-modal-title"
    >
      <div className="w-full sm:max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-t-2xl sm:rounded-xl p-5 sm:p-6 space-y-4 max-h-[90dvh] overflow-y-auto pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:pb-6">
        <div className="flex items-center justify-between">
          <h2 id="reminder-modal-title" className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Напоминание · {summary.person.name}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть окно напоминания"
            className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 flex items-center justify-center p-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg"
          >
            <X className="w-5 h-5 sm:w-4 sm:h-4" />
          </button>
        </div>

        <div className="text-xs text-slate-500 dark:text-slate-400 space-y-1">
          <div>
            Telegram: <span className="font-mono-num text-slate-800 dark:text-slate-200">{summary.person.telegram || 'не указан'}</span>
          </div>
          {summary.person.phone && (
            <div>
              Телефон: <span className="font-mono-num text-slate-800 dark:text-slate-200">{summary.person.phone}</span>
            </div>
          )}
        </div>

        <div>
          <label htmlFor="reminder-text" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
            Текст сообщения
          </label>
          <textarea
            id="reminder-text"
            rows={4}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          {tgUrl && (
            <a
              href={tgUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] sm:min-h-0 inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-sky-600 text-white rounded-lg hover:bg-sky-700 transition-colors whitespace-nowrap"
            >
              <span>Отправить в Telegram</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
          {waUrl && (
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] sm:min-h-0 inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors whitespace-nowrap"
            >
              <span>WhatsApp</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
          <button
            type="button"
            onClick={handleCopy}
            className="min-h-[44px] sm:min-h-0 inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
            <span>{copied ? 'Скопировано' : 'Копировать'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export function ReceiptPreviewModal({
  receipt,
  onClose,
}: {
  receipt: ReceiptRecord | null;
  onClose: () => void;
}) {
  if (!receipt) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/70 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="receipt-preview-title"
    >
      <div className="sm:max-w-xl w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-t-2xl sm:rounded-xl p-5 space-y-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:pb-5">
        <div className="flex items-center justify-between">
          <h2 id="receipt-preview-title" className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
            Чек · {receipt.fileName}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть просмотр чека"
            className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 flex items-center justify-center p-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg"
          >
            <X className="w-5 h-5 sm:w-4 sm:h-4" />
          </button>
        </div>
        <div className="max-h-[70vh] overflow-auto flex justify-center bg-slate-100 dark:bg-slate-950 rounded-lg p-2">
          <img
            src={receipt.dataUrl}
            alt={`Фото чека ${receipt.fileName}`}
            className="max-w-full max-h-[65vh] object-contain rounded-sm"
          />
        </div>
      </div>
    </div>
  );
}

export function QuickPersonModal({
  isOpen,
  onClose,
  initialPerson,
  onSave,
}: {
  isOpen: boolean;
  onClose: () => void;
  initialPerson: Person | null;
  onSave: (person: Person, isNew: boolean) => Promise<void>;
}) {
  const [name, setName] = useState('');
  const [telegram, setTelegram] = useState('');
  const [phone, setPhone] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    if (initialPerson) {
      setName(initialPerson.name);
      setTelegram(initialPerson.telegram);
      setPhone(initialPerson.phone);
      setNote(initialPerson.note);
    } else {
      setName('');
      setTelegram('');
      setPhone('');
      setNote('');
    }
  }, [isOpen, initialPerson]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Введите имя контакта.');
      return;
    }
    setSaving(true);
    try {
      const p: Person = {
        id: initialPerson?.id || generateSafeId('person'),
        name: name.trim(),
        telegram: telegram.trim(),
        phone: phone.trim(),
        note: note.trim(),
      };
      await onSave(p, !initialPerson);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось сохранить контакт.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="person-modal-title"
    >
      <div className="w-full sm:max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-t-2xl sm:rounded-xl p-5 sm:p-6 space-y-4 max-h-[90dvh] overflow-y-auto pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:pb-6">
        <div className="flex items-center justify-between">
          <h2 id="person-modal-title" className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            {initialPerson ? 'Редактировать контакт' : 'Новый человек'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть окно контакта"
            className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 flex items-center justify-center p-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg"
          >
            <X className="w-5 h-5 sm:w-4 sm:h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label htmlFor="person-name" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Имя
            </label>
            <input
              id="person-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Например, Коля"
              className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="person-tg" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Telegram (@username)
            </label>
            <input
              id="person-tg"
              type="text"
              value={telegram}
              onChange={(e) => setTelegram(e.target.value)}
              placeholder="@username"
              className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-sm font-mono-num bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="person-phone" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Телефон (для WhatsApp, необязательно)
            </label>
            <input
              id="person-phone"
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+375291234567"
              className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-sm font-mono-num bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="person-note" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Заметка
            </label>
            <input
              id="person-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Группа, сосед, поездки"
              className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
            />
          </div>
          {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}
          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] sm:min-h-0 px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 rounded-lg"
            >
              Отмена
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] sm:min-h-0 inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 rounded-lg hover:opacity-90"
            >
              <Plus className="w-4 h-4" />
              <span>{initialPerson ? 'Сохранить' : 'Добавить'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
