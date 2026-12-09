import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, ExternalLink, Image as ImageIcon, Plus, Trash2, Users, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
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
  DEFAULT_ERIP_ACCOUNT_NUMBER,
  DEFAULT_ERIP_PAYMENT_PATH,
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

  const sanitizeAmountDraft = (raw: string): string => {
    const cleaned = raw.replace(/[^\d.,]/g, '');
    let hasSep = false;
    let out = '';
    for (const ch of cleaned) {
      if (ch === '.' || ch === ',') {
        if (!hasSep) {
          out += ch;
          hasSep = true;
        }
      } else {
        out += ch;
      }
    }
    return out;
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="tx-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/45 backdrop-blur-sm p-0 sm:p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="tx-modal-title"
        >
          <motion.div
            key="tx-modal-sheet"
            initial={{ opacity: 0, y: 28, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.97 }}
            transition={{ type: 'spring', damping: 32, stiffness: 380, mass: 0.85 }}
            className="w-full sm:max-w-lg glass-sheet rounded-t-[28px] sm:rounded-3xl p-5 sm:p-6 max-h-[92dvh] overflow-y-auto pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:pb-6"
          >
            <div className="w-10 h-1 rounded-full bg-slate-400/40 mx-auto mb-3 sm:hidden" aria-hidden="true" />
        <div className="flex items-center justify-between mb-4">
          <h2 id="tx-modal-title" className="text-lg font-semibold text-slate-900 dark:text-white">
            {initialTx ? 'Редактировать запись' : bulkMode ? 'Массовый долг' : 'Новая операция'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть окно операции"
            className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 flex items-center justify-center p-2 text-slate-500 hover:text-slate-900 dark:hover:text-white rounded-full transition-colors"
          >
            <X className="w-5 h-5 sm:w-4 sm:h-4" />
          </button>
        </div>

        {!initialTx && (
          <div className="grid grid-cols-2 gap-1 p-1 glass-track rounded-full mb-4">
            <button
              type="button"
              onClick={() => toggleBulkMode(false)}
              className={`min-h-[40px] px-3 py-1.5 text-xs font-medium rounded-full transition-all whitespace-nowrap ${
                !bulkMode
                  ? 'glass-segment-active text-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Одна запись
            </button>
            <button
              type="button"
              onClick={() => toggleBulkMode(true)}
              className={`min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-full transition-all whitespace-nowrap ${
                bulkMode
                  ? 'glass-segment-active text-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Массово (на компанию)</span>
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 glass-track rounded-2xl sm:rounded-full">
            {(['lent', 'returned_to_me', 'i_borrowed', 'i_returned'] as TransactionType[]).map(
              (t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setType(t)}
                  className={`min-h-[40px] sm:min-h-0 px-2.5 py-2 text-xs font-medium rounded-full transition-all whitespace-nowrap ${
                    type === t
                      ? 'glass-segment-active text-slate-900 dark:text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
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
                    className="text-xs text-accent hover:opacity-80 underline underline-offset-2"
                  >
                    {selectedPersonIds.length === people.length ? 'Снять всех' : 'Выбрать всех'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowNewPerson(!showNewPerson)}
                  className="text-xs text-accent hover:opacity-80 underline underline-offset-2"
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
                  className="flex-1 min-h-[44px] sm:min-h-0 px-3 py-2 text-sm glass-input rounded-xl text-slate-900 dark:text-white"
                />
                <input
                  type="text"
                  value={newPersonTg}
                  onChange={(e) => setNewPersonTg(e.target.value)}
                  placeholder="@telegram"
                  className="sm:w-36 min-h-[44px] sm:min-h-0 px-3 py-2 text-sm glass-input rounded-xl text-slate-900 dark:text-white"
                />
                <button
                  type="button"
                  onClick={handleQuickPerson}
                  className="min-h-[44px] sm:min-h-0 px-4 py-2 text-xs font-medium glass-accent-btn rounded-full whitespace-nowrap"
                >
                  Добавить
                </button>
              </div>
            )}

            {bulkMode ? (
              <div className="grid grid-cols-2 gap-1.5 max-h-44 overflow-y-auto p-2 glass-track rounded-2xl">
                {people.length === 0 ? (
                  <p className="col-span-2 text-xs text-slate-500 p-2">Сначала добавьте людей.</p>
                ) : (
                  people.map((p) => {
                    const checked = selectedPersonIds.includes(p.id);
                    return (
                      <label
                        key={p.id}
                        className={`flex items-center gap-2.5 min-h-[44px] px-2.5 py-2 rounded-xl cursor-pointer transition-all select-none ${
                          checked
                            ? 'glass-segment-active border border-accent text-slate-900 dark:text-white'
                            : 'glass-control text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => togglePersonCheck(p.id)}
                          className="w-4 h-4 shrink-0"
                          style={{ accentColor: 'var(--app-accent)' }}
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
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-sm glass-input rounded-xl text-slate-900 dark:text-white"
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
            <div className="space-y-2.5 p-3.5 rounded-2xl glass-track">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                  Расчёт суммы:
                </span>
                <div className="flex items-center gap-1 p-0.5 glass-track rounded-full">
                  <button
                    type="button"
                    onClick={() => setSplitMode('each')}
                    className={`px-3 py-1 text-xs font-medium rounded-full transition-all ${
                      splitMode === 'each'
                        ? 'glass-segment-active text-slate-900 dark:text-white'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    На каждого
                  </button>
                  <button
                    type="button"
                    onClick={() => setSplitMode('divide')}
                    className={`px-3 py-1 text-xs font-medium rounded-full transition-all ${
                      splitMode === 'divide'
                        ? 'glass-segment-active text-slate-900 dark:text-white'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Поровну
                  </button>
                </div>
              </div>

              <label className="flex items-center justify-between gap-3 pt-2 border-t border-slate-900/[0.06] dark:border-white/[0.08] cursor-pointer select-none min-h-[40px]">
                <div className="min-w-0">
                  <div className="text-xs font-medium text-slate-800 dark:text-slate-100">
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
                  className="relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors"
                  style={{
                    backgroundColor: includeMe ? 'var(--app-accent)' : 'rgba(148, 163, 184, 0.45)',
                  }}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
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
              <div className="relative flex items-center">
                <input
                  id="tx-amount"
                  type="text"
                  inputMode="decimal"
                  required
                  value={amount}
                  onChange={(e) => setAmount(sanitizeAmountDraft(e.target.value))}
                  placeholder={splitMode === 'divide' ? '12.00' : '2.50'}
                  className="w-full min-h-[44px] sm:min-h-0 pl-3 pr-8 py-2 text-sm font-mono-num glass-input rounded-xl text-slate-900 dark:text-white"
                />
                {amount.length > 0 && (
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => setAmount('')}
                    aria-label="Очистить сумму"
                    className="absolute right-1.5 flex items-center justify-center w-6 h-6 rounded-full text-slate-400 hover:text-slate-800 dark:hover:text-white"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
            <div>
              <label htmlFor="tx-currency" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Валюта
              </label>
              <select
                id="tx-currency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-sm font-mono-num glass-input rounded-xl text-slate-900 dark:text-white"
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
            <div className="text-xs font-mono-num text-emerald-700 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/25 rounded-2xl px-3.5 py-2.5">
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
                className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-sm font-mono-num glass-input rounded-xl text-slate-900 dark:text-white"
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
                className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-sm font-mono-num glass-input rounded-xl text-slate-900 dark:text-white"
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
                className="text-xs text-accent hover:opacity-80 underline underline-offset-2"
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
                  className="flex-1 min-h-[44px] sm:min-h-0 px-3 py-2 text-sm glass-input rounded-xl text-slate-900 dark:text-white"
                />
                <button
                  type="button"
                  onClick={handleQuickCat}
                  className="min-h-[44px] sm:min-h-0 px-4 py-2 text-xs font-medium glass-accent-btn rounded-full whitespace-nowrap"
                >
                  Создать
                </button>
              </div>
            ) : (
              <select
                id="tx-category"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-sm glass-input rounded-xl text-slate-900 dark:text-white"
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
              className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-sm glass-input rounded-xl text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <span className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Фото чека (необязательно)
            </span>
            {receiptDataUrl ? (
              <div className="flex items-center justify-between gap-3 p-2.5 glass-control rounded-2xl">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={receiptDataUrl}
                    alt="Чек"
                    className="w-10 h-10 object-cover rounded-xl border border-slate-200 dark:border-slate-700 shrink-0"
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
              <label className="min-h-[44px] flex items-center justify-center gap-2 px-4 py-2.5 border border-dashed border-slate-300 dark:border-slate-600 rounded-2xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:border-slate-400 dark:hover:border-slate-400 cursor-pointer transition-colors">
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
              className="min-h-[44px] sm:min-h-0 px-4 py-2 text-sm font-medium glass-control text-slate-700 dark:text-slate-200 rounded-full"
            >
              Отмена
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] sm:min-h-0 px-5 py-2 text-sm font-medium glass-accent-btn rounded-full disabled:opacity-50"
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
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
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
  const [ibanCopied, setIbanCopied] = useState(false);

  useEffect(() => {
    if (!summary) return;
    setMessage(buildReminderMessage(summary, schedules));
    setCopied(false);
    setIbanCopied(false);
  }, [summary, schedules]);

  const tgUrl = summary ? buildTelegramReminderUrl(summary.person.telegram, message) : '';
  const waUrl = summary ? buildWhatsAppReminderUrl(summary.person.phone, message) : '';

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
    <AnimatePresence>
      {summary && (
        <motion.div
          key="reminder-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/45 backdrop-blur-sm p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reminder-modal-title"
        >
          <motion.div
            key="reminder-modal-sheet"
            initial={{ opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.97 }}
            transition={{ type: 'spring', damping: 32, stiffness: 380, mass: 0.85 }}
            className="w-full sm:max-w-md glass-sheet rounded-t-[28px] sm:rounded-3xl p-5 sm:p-6 space-y-4 max-h-[90dvh] overflow-y-auto pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:pb-6"
          >
        <div className="w-10 h-1 rounded-full bg-slate-400/40 mx-auto sm:hidden" aria-hidden="true" />
        <div className="flex items-center justify-between">
          <h2 id="reminder-modal-title" className="text-lg font-semibold text-slate-900 dark:text-white">
            Напоминание · {summary.person.name}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть окно напоминания"
            className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 flex items-center justify-center p-2 text-slate-500 hover:text-slate-900 dark:hover:text-white rounded-full"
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
            rows={6}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="w-full px-3 py-2 text-sm font-sans glass-input rounded-2xl text-slate-900 dark:text-white"
          />
        </div>

        <div className="p-3.5 glass-track rounded-2xl space-y-1.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-slate-900 dark:text-white">
              Путь оплаты в ЕРИП:
            </span>
            <button
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(DEFAULT_ERIP_ACCOUNT_NUMBER);
                  setIbanCopied(true);
                  setTimeout(() => setIbanCopied(false), 2000);
                } catch {}
              }}
              className="px-2.5 py-1 text-[11px] font-medium glass-control rounded-full hover:border-accent text-slate-700 dark:text-slate-200"
            >
              {ibanCopied ? 'Счёт скопирован!' : 'Скопировать счёт'}
            </button>
          </div>
          <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
            {DEFAULT_ERIP_PAYMENT_PATH}
          </p>
          <p className="font-mono-num text-xs font-bold text-accent select-all pt-0.5">
            {DEFAULT_ERIP_ACCOUNT_NUMBER}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          {tgUrl && (
            <a
              href={tgUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] sm:min-h-0 inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-sky-600 text-white rounded-full hover:bg-sky-700 transition-colors whitespace-nowrap"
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
              className="min-h-[44px] sm:min-h-0 inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-emerald-600 text-white rounded-full hover:bg-emerald-700 transition-colors whitespace-nowrap"
            >
              <span>WhatsApp</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
          <button
            type="button"
            onClick={handleCopy}
            className="min-h-[44px] sm:min-h-0 inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium glass-control text-slate-800 dark:text-slate-100 rounded-full whitespace-nowrap"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
            <span>{copied ? 'Скопировано' : 'Копировать'}</span>
          </button>
        </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function ReceiptPreviewModal({
  receipt,
  onClose,
}: {
  receipt: ReceiptRecord | null;
  onClose: () => void;
}) {
  return (
    <AnimatePresence>
      {receipt && (
        <motion.div
          key="receipt-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/65 backdrop-blur-md p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="receipt-preview-title"
        >
          <motion.div
            key="receipt-modal-sheet"
            initial={{ opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.97 }}
            transition={{ type: 'spring', damping: 32, stiffness: 380, mass: 0.85 }}
            className="sm:max-w-xl w-full glass-sheet rounded-t-[28px] sm:rounded-3xl p-5 space-y-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:pb-5"
          >
            <div className="w-10 h-1 rounded-full bg-slate-400/40 mx-auto sm:hidden" aria-hidden="true" />
            <div className="flex items-center justify-between">
              <h2 id="receipt-preview-title" className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                Чек · {receipt.fileName}
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Закрыть просмотр чека"
                className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 flex items-center justify-center p-2 text-slate-500 hover:text-slate-900 dark:hover:text-white rounded-full"
              >
                <X className="w-5 h-5 sm:w-4 sm:h-4" />
              </button>
            </div>
            <div className="max-h-[70vh] overflow-auto flex justify-center glass-track rounded-2xl p-2">
              <img
                src={receipt.dataUrl}
                alt={`Фото чека ${receipt.fileName}`}
                className="max-w-full max-h-[65vh] object-contain rounded-xl"
              />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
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
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="person-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/45 backdrop-blur-sm p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="person-modal-title"
        >
          <motion.div
            key="person-modal-sheet"
            initial={{ opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.97 }}
            transition={{ type: 'spring', damping: 32, stiffness: 380, mass: 0.85 }}
            className="w-full sm:max-w-md glass-sheet rounded-t-[28px] sm:rounded-3xl p-5 sm:p-6 space-y-4 max-h-[90dvh] overflow-y-auto pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:pb-6"
          >
        <div className="w-10 h-1 rounded-full bg-slate-400/40 mx-auto sm:hidden" aria-hidden="true" />
        <div className="flex items-center justify-between">
          <h2 id="person-modal-title" className="text-lg font-semibold text-slate-900 dark:text-white">
            {initialPerson ? 'Редактировать контакт' : 'Новый человек'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть окно контакта"
            className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 flex items-center justify-center p-2 text-slate-500 hover:text-slate-900 dark:hover:text-white rounded-full"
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
              className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-sm glass-input rounded-xl text-slate-900 dark:text-white"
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
              className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-sm font-mono-num glass-input rounded-xl text-slate-900 dark:text-white"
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
              className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-sm font-mono-num glass-input rounded-xl text-slate-900 dark:text-white"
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
              className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-sm glass-input rounded-xl text-slate-900 dark:text-white"
            />
          </div>
          {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}
          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] sm:min-h-0 px-4 py-2 text-sm font-medium glass-control text-slate-700 dark:text-slate-200 rounded-full"
            >
              Отмена
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] sm:min-h-0 inline-flex items-center gap-1.5 px-5 py-2 text-sm font-medium glass-accent-btn rounded-full"
            >
              <Plus className="w-4 h-4" />
              <span>{initialPerson ? 'Сохранить' : 'Добавить'}</span>
            </button>
          </div>
        </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
