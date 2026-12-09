import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';

function sanitizeDecimalDraft(raw: string): string {
  // Replace comma with dot internally or allow single comma/dot cleanly for typing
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
}

export function ClearableDecimalInput({
  id,
  ariaLabel,
  value,
  disabled,
  placeholder = '0.00',
  onCommit,
  className = '',
}: {
  id?: string;
  ariaLabel?: string;
  value: number | null | undefined;
  disabled?: boolean;
  placeholder?: string;
  onCommit: (nextValue: number) => void;
  className?: string;
}) {
  const formatVal = (v: number | null | undefined) =>
    typeof v === 'number' && Number.isFinite(v) && v > 0 ? String(v) : '';

  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState<string>(() => formatVal(value));

  useEffect(() => {
    if (!focused) {
      setDraft(formatVal(value));
    }
  }, [value, focused]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextDraft = sanitizeDecimalDraft(e.target.value);
    setDraft(nextDraft);
    const normalized = nextDraft.replace(',', '.');
    if (normalized === '' || normalized === '.' || normalized.endsWith('.')) {
      return;
    }
    const num = Number(normalized);
    if (Number.isFinite(num) && num > 0) {
      onCommit(num);
    }
  };

  const handleClear = () => {
    setDraft('');
  };

  const handleBlur = () => {
    setFocused(false);
    const normalized = draft.replace(',', '.');
    const num = Number(normalized);
    if (Number.isFinite(num) && num > 0) {
      onCommit(num);
      setDraft(String(num));
    }
    // Note: if the user intentionally cleared the field to '', keep draft as ''
    // until they enter a new value (avoiding forced snap-back while editing).
  };

  return (
    <div className="relative flex items-center">
      <input
        id={id}
        type="text"
        inputMode="decimal"
        aria-label={ariaLabel}
        disabled={disabled}
        value={draft}
        placeholder={placeholder}
        onFocus={() => setFocused(true)}
        onBlur={handleBlur}
        onChange={handleChange}
        className={`w-full pr-8 ${className}`}
      />
      {!disabled && draft.length > 0 && (
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={handleClear}
          aria-label={`Очистить поле ${ariaLabel || ''}`.trim()}
          className="absolute right-1.5 flex items-center justify-center w-6 h-6 rounded-full text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-900/5 dark:hover:bg-white/10 transition-colors"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}
