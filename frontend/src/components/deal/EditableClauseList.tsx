'use client';

import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';

interface EditableClauseListProps {
  label: string;
  items: string[];
  placeholder: string;
  mutedItems?: boolean;
  onChange: (nextItems: string[]) => void;
}

export default function EditableClauseList({
  label,
  items,
  placeholder,
  mutedItems = false,
  onChange,
}: EditableClauseListProps) {
  const [draft, setDraft] = useState('');

  const addCurrentDraft = () => {
    const cleaned = draft.trim();
    if (!cleaned) return;
    onChange([...items, cleaned]);
    setDraft('');
  };

  return (
    <div>
      <label className="block text-xs font-medium text-[#4A4843]">{label}</label>
      <div className="mt-2 space-y-1.5">
        {items.map((item, idx) => (
          <div
            key={idx}
            className="flex items-center justify-between gap-2 rounded-lg border border-[#E5E2DA] bg-[#FAF9F6] px-3 py-1.5 text-xs"
          >
            <span className={mutedItems ? 'text-[#5C5952]' : 'text-[#141413]'}>
              {item}
            </span>
            {items.length > 1 && (
              <button
                type="button"
                onClick={() => onChange(items.filter((_, i) => i !== idx))}
                className="text-[#8C887E] hover:text-[#B91C1C]"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-2">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              addCurrentDraft();
            }
          }}
          placeholder={placeholder}
          className="flex-1 rounded-lg border border-[#D2CEC3] bg-white px-3 py-1.5 text-xs outline-none focus:border-[#141413]"
        />
        <button
          type="button"
          onClick={addCurrentDraft}
          className="inline-flex items-center gap-1 rounded-lg border border-[#D2CEC3] bg-[#FAF9F6] px-3 py-1.5 text-xs font-medium text-[#141413] hover:bg-[#EAE7DF]"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Thêm</span>
        </button>
      </div>
    </div>
  );
}
