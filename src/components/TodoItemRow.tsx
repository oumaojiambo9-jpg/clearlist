import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Check, Pencil, Trash2, X } from 'lucide-react';
import type { SaveResult, TodoItem } from '../types/todo';

interface TodoItemRowProps {
  item: TodoItem;
  saving: boolean;
  onToggle: (itemId: string, done: boolean) => void;
  onEdit: (itemId: string, text: string) => SaveResult;
  onDelete: (itemId: string) => void;
}

export function TodoItemRow({ item, saving, onToggle, onEdit, onDelete }: TodoItemRowProps) {
  const [editing, setEditing] = useState(false);
  const [draftText, setDraftText] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editing) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [editing]);

  const startEdit = () => {
    setDraftText(item.text);
    setEditError(null);
    setEditing(true);
  };

  const cancelEdit = () => setEditing(false);

  const submitEdit = async (e: FormEvent) => {
    e.preventDefault();
    const res = await onEdit(item.id, draftText);
    if (!res.ok) {
      setEditError(res.error);
      return;
    }
    setEditing(false);
  };

  if (editing) {
    return (
      <li className="py-2.5 px-3 rounded-lg bg-slate-50 border border-slate-200">
        <form onSubmit={submitEdit} className="flex flex-wrap sm:flex-nowrap items-center gap-2">
          <input
            ref={inputRef}
            disabled={saving}
            type="text"
            value={draftText}
            onChange={(e) => {
              setDraftText(e.target.value);
              if (editError) setEditError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault();
                cancelEdit();
              }
            }}
            aria-label={`Edit item "${item.text}"`}
            className="min-w-0 flex-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
          />
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              disabled={saving}
              type="submit"
              aria-label={`Save changes to "${item.text}"`}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-600"
            >
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Save</span>
            </button>
            <button
              disabled={saving}
              type="button"
              onClick={cancelEdit}
              aria-label={`Cancel editing "${item.text}"`}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-600"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Cancel</span>
            </button>
          </div>
        </form>
        {editError && (
          <p className="mt-1.5 text-xs text-red-600" role="alert">
            {editError}
          </p>
        )}
      </li>
    );
  }

  return (
    <li
      className={`group flex items-center justify-between gap-3 px-3 py-2.5 min-h-[46px] rounded-lg border transition-colors ${
        item.done
          ? 'bg-slate-50/80 border-slate-200/70'
          : 'bg-white border-slate-200 hover:border-slate-300'
      }`}
    >
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <button
          disabled={saving}
          type="button"
          role="checkbox"
          aria-checked={item.done}
          aria-label={item.done ? `Mark "${item.text}" as not done` : `Mark "${item.text}" as done`}
          onClick={() => onToggle(item.id, !item.done)}
          className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
            item.done
              ? 'bg-blue-600 border-blue-600 text-white'
              : 'bg-white border-slate-300 hover:border-blue-600 text-transparent'
          }`}
        >
          <Check className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
        </button>

        <span
          onDoubleClick={saving ? undefined : startEdit}
          className={`text-sm leading-snug break-words min-w-0 ${
            item.done ? 'line-through text-slate-400' : 'text-slate-900'
          }`}
        >
          {item.text}
        </span>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        <button
          disabled={saving}
          type="button"
          onClick={startEdit}
          aria-label={`Edit "${item.text}"`}
          className="p-2 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors focus-visible:outline-2 focus-visible:outline-blue-600"
        >
          <Pencil className="w-4 h-4" aria-hidden="true" />
        </button>
        <button
          disabled={saving}
          type="button"
          onClick={() => onDelete(item.id)}
          aria-label={`Delete "${item.text}"`}
          className="p-2 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors focus-visible:outline-2 focus-visible:outline-red-600"
        >
          <Trash2 className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </li>
  );
}
