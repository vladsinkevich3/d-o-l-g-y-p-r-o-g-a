import React, { useEffect, useState } from 'react';
import { Check, Copy, ExternalLink, Image as ImageIcon, Plus, Trash2, X } from 'lucide-react';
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
  generateSafeId,
} from '../utils/debtMath';
import { compressReceiptImage } from '../utils/imageCompress';

export function TransactionModal({
  isOpen,
  onClose,
  people,
  categories,
  initialTx,
  presetPersonId,
  presetType,
  presetAmount,
  presetCurrency,
  existingReceipt,
  onSave,
  onQuickAddCategory,
  onQuickAddPerson,
}: {
  isOpen: boolean;
  onClose: () => void;
  people: Person[];
  categories: Category[];
  initialTx: DebtTransaction | null;
  presetPersonId?: string;
  presetType?: TransactionType;
  presetAmount?: number;
  presetCurrency?: CurrencyCode;
  existingReceipt?: ReceiptRecord | null;
  onSave: (tx: DebtTransaction, receipt: ReceiptRecord | null, isNew: boolean) => Promise<void>;
  onQuickAddCategory: (name: string) => Promise<Category>;
  onQuickAddPerson: (name: string, telegram: string) => Promise<Person>;
}) {
  const today = new Date().toISOString().slice(0, 10);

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

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setShowNewCat(false);
    setShowNewPerson(false);
    setNewCatName('');
    setNewPersonName('');
    setNewPersonTg('');

    if (initialTx) {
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
      setPersonId(presetPersonId || people[0]?.id || '');
      setCategoryId(categories[0]?.id || '');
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
  }, [isOpen, initialTx, presetPersonId, presetType, presetAmount, presetCurrency, people, categories, existingReceipt, today]);

  if (!isOpen) return null;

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
    setNewPersonName('');
    setNewPersonTg('');
    setShowNewPerson(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const parsedAmount = Number(amount.replace(',', '.'));
    if (!personId) {
      setError('Выберите или добавьте человека.');
      return;
    }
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

    setSaving(true);
    try {
      const txId = initialTx?.id || generateSafeId('tx');
      const finalReceiptId = receiptDataUrl ? receiptId || generateSafeId('rec') : '';
      const tx: DebtTransaction = {
        id: txId,
        personId,
        categoryId,
        type,
        amount: Math.round((parsedAmount + Number.EPSILON) * 100) / 100,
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tx-modal-title"
    >
      <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 my-8">
        <div className="flex items-center justify-between mb-5">
          <h2 id="tx-modal-title" className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            {initialTx ? 'Редактировать запись' : 'Новая операция'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть окно операции"
            className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            {(['lent', 'returned_to_me', 'i_borrowed', 'i_returned'] as TransactionType[]).map(
              (t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setType(t)}
                  className={`px-2.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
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

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="tx-person" className="text-xs font-medium text-slate-600 dark:text-slate-300">
                Человек
              </label>
              <button
                type="button"
                onClick={() => setShowNewPerson(!showNewPerson)}
                className="text-xs text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white underline underline-offset-2"
              >
                {showNewPerson ? 'Отмена' : '+ Новый контакт'}
              </button>
            </div>
            {showNewPerson ? (
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={newPersonName}
                  onChange={(e) => setNewPersonName(e.target.value)}
                  placeholder="Имя (например, Иван)"
                  className="flex-1 px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                />
                <input
                  type="text"
                  value={newPersonTg}
                  onChange={(e) => setNewPersonTg(e.target.value)}
                  placeholder="@telegram"
                  className="sm:w-36 px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                />
                <button
                  type="button"
                  onClick={handleQuickPerson}
                  className="px-3 py-2 text-xs font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 rounded-lg whitespace-nowrap"
                >
                  Добавить
                </button>
              </div>
            ) : (
              <select
                id="tx-person"
                value={personId}
                onChange={(e) => setPersonId(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              >
                {people.length === 0 && <option value="">Сначала добавьте человека</option>}
                {people.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} {p.telegram ? `(${p.telegram})` : ''}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label htmlFor="tx-amount" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Сумма
              </label>
              <input
                id="tx-amount"
                type="number"
                step="0.01"
                min="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="15.24"
                className="w-full px-3 py-2 text-sm font-mono-num bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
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
                className="w-full px-3 py-2 text-sm font-mono-num bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              >
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code}
                  </option>
                ))}
              </select>
            </div>
          </div>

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
                className="w-full px-3 py-2 text-sm font-mono-num bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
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
                className="w-full px-3 py-2 text-sm font-mono-num bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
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
                  className="flex-1 px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                />
                <button
                  type="button"
                  onClick={handleQuickCat}
                  className="px-3 py-2 text-xs font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 rounded-lg whitespace-nowrap"
                >
                  Создать
                </button>
              </div>
            ) : (
              <select
                id="tx-category"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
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
              placeholder="За что долг или детали перевода"
              className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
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
                  className="p-1.5 text-slate-500 hover:text-rose-600 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <label className="flex items-center justify-center gap-2 px-4 py-2.5 border border-dashed border-slate-300 dark:border-slate-700 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:border-slate-400 dark:hover:border-slate-500 cursor-pointer transition-colors">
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
              className="px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-lg transition-colors"
            >
              Отмена
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 rounded-lg hover:opacity-90 disabled:opacity-50 transition-opacity"
            >
              {saving ? 'Сохранение...' : initialTx ? 'Сохранить изменения' : 'Добавить запись'}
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reminder-modal-title"
    >
      <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 id="reminder-modal-title" className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Напоминание · {summary.person.name}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть окно напоминания"
            className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg"
          >
            <X className="w-4 h-4" />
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
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-sky-600 text-white rounded-lg hover:bg-sky-700 transition-colors whitespace-nowrap"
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
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors whitespace-nowrap"
            >
              <span>WhatsApp</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="receipt-preview-title"
    >
      <div className="max-w-xl w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 id="receipt-preview-title" className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
            Чек · {receipt.fileName}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть просмотр чека"
            className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg"
          >
            <X className="w-4 h-4" />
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="person-modal-title"
    >
      <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 id="person-modal-title" className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            {initialPerson ? 'Редактировать контакт' : 'Новый человек'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть окно контакта"
            className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg"
          >
            <X className="w-4 h-4" />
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
              placeholder="Например, Алексей Громов"
              className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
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
              className="w-full px-3 py-2 text-sm font-mono-num bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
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
              className="w-full px-3 py-2 text-sm font-mono-num bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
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
              placeholder="Коллега, сосед, общие поездки"
              className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
            />
          </div>
          {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}
          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 rounded-lg"
            >
              Отмена
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 rounded-lg hover:opacity-90"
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
