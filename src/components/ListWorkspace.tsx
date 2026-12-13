import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Check, FolderPlus, Pencil, Plus, Trash2, X } from 'lucide-react';
import type { SaveResult, TodoItem, TodoList } from '../types/todo';
import { TodoItemRow } from './TodoItemRow';

interface ListWorkspaceProps {
  saving: boolean;
  activeList: TodoList | null;
  items: { open: TodoItem[]; done: TodoItem[] } | null;
  readFailed: boolean;
  onRetry: () => void;
  onCreateFirstList: (name: string) => SaveResult;
  onRenameList: (listId: string, name: string) => SaveResult;
  onRequestDeleteList: (list: TodoList) => void;
  onAddItem: (text: string) => SaveResult;
  onEditItem: (itemId: string, text: string) => SaveResult;
  onToggleItem: (itemId: string, done: boolean) => void;
  onDeleteItem: (itemId: string) => void;
}

export function ListWorkspace({
  saving,
  activeList,
  items,
  readFailed,
  onRetry,
  onCreateFirstList,
  onRenameList,
  onRequestDeleteList,
  onAddItem,
  onEditItem,
  onToggleItem,
  onDeleteItem,
}: ListWorkspaceProps) {
  const [newItemText, setNewItemText] = useState('');
  const [itemError, setItemError] = useState<string | null>(null);

  const [firstListName, setFirstListName] = useState('');
  const [firstListError, setFirstListError] = useState<string | null>(null);

  const [renaming, setRenaming] = useState(false);
  const [renameDraft, setRenameDraft] = useState('');
  const [renameError, setRenameError] = useState<string | null>(null);
  const renameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (renaming) {
      renameInputRef.current?.focus();
      renameInputRef.current?.select();
    }
  }, [renaming]);

  if (!activeList) {
    const handleFirstListSubmit = async (e: FormEvent) => {
      e.preventDefault();
      const res = await onCreateFirstList(firstListName);
      if (!res.ok) {
        setFirstListError(res.error);
        return;
      }
      setFirstListError(null);
      setFirstListName('');
    };

    return (
      <main className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-md rounded-xl bg-white border border-slate-200 p-6 sm:p-8 text-center">
          <div className="mx-auto w-11 h-11 rounded-lg bg-slate-100 flex items-center justify-center text-slate-600">
            <FolderPlus className="w-5 h-5" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-xl font-semibold text-slate-900">
            Create your first list
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Organize groceries, errands, or daily priorities in separate lists.
          </p>

          <form onSubmit={handleFirstListSubmit} noValidate className="mt-6 text-left">
            <label htmlFor="first-list-name" className="sr-only">
              List name
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                disabled={saving}
                id="first-list-name"
                type="text"
                value={firstListName}
                onChange={(e) => {
                  setFirstListName(e.target.value);
                  if (firstListError) setFirstListError(null);
                }}
                placeholder="e.g. Today or Groceries"
                className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
              <button
                disabled={saving}
                type="submit"
                className="px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
              >
                Create list
              </button>
            </div>
            {firstListError && (
              <p className="mt-1.5 text-xs text-red-600" role="alert">
                {firstListError}
              </p>
            )}
          </form>
        </div>
      </main>
    );
  }

  const openCount = items?.open.length ?? activeList.openCount;

  const renderItem = (item: TodoItem) => (
    <TodoItemRow
      key={item.id}
      item={item}
      saving={saving}
      onToggle={onToggleItem}
      onEdit={onEditItem}
      onDelete={onDeleteItem}
    />
  );

  const handleStartRename = () => {
    setRenameDraft(activeList.name);
    setRenameError(null);
    setRenaming(true);
  };

  const handleRenameSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const res = await onRenameList(activeList.id, renameDraft);
    if (!res.ok) {
      setRenameError(res.error);
      return;
    }
    setRenameError(null);
    setRenaming(false);
  };

  const handleAddItemSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const res = await onAddItem(newItemText);
    if (!res.ok) {
      setItemError(res.error);
      return;
    }
    setItemError(null);
    setNewItemText('');
  };

  return (
    <main className="flex-1 overflow-y-auto px-4 py-6 sm:px-8 sm:py-8 lg:px-12">
      <div className="mx-auto max-w-3xl">
        <div className="pb-5 border-b border-slate-200">
          {renaming ? (
            <form onSubmit={handleRenameSubmit} className="space-y-2">
              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                <input
                  disabled={saving}
                  ref={renameInputRef}
                  type="text"
                  value={renameDraft}
                  onChange={(e) => {
                    setRenameDraft(e.target.value);
                    if (renameError) setRenameError(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      e.preventDefault();
                      setRenaming(false);
                      setRenameError(null);
                    }
                  }}
                  aria-label="List name"
                  className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xl font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    disabled={saving}
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-600"
                  >
                    <Check className="w-4 h-4" aria-hidden="true" />
                    <span>Save name</span>
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => {
                      setRenaming(false);
                      setRenameError(null);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-600"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                    <span>Cancel</span>
                  </button>
                </div>
              </div>
              {renameError && (
                <p className="text-xs text-red-600" role="alert">
                  {renameError}
                </p>
              )}
            </form>
          ) : (
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0">
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 break-words">
                  {activeList.name}
                </h1>
                <p className="mt-1.5 text-sm text-slate-500 tabular-nums">
                  <span>
                    {openCount} {openCount === 1 ? 'open item' : 'open items'}
                  </span>
                  <span aria-hidden="true" className="mx-2">
                    ·
                  </span>
                  <span>{items?.done.length ?? "…"} completed</span>
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleStartRename}
                  aria-label={`Rename list "${activeList.name}"`}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-sm font-medium text-slate-700 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-600"
                >
                  <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Rename</span>
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => onRequestDeleteList(activeList)}
                  aria-label={`Delete list "${activeList.name}"`}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-red-200 bg-white hover:bg-red-50 text-sm font-medium text-red-600 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-red-600"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Delete</span>
                </button>
              </div>
            </div>
          )}
        </div>

        <form onSubmit={handleAddItemSubmit} noValidate className="mt-6">
          <label htmlFor="new-item-input" className="sr-only">
            Add item to {activeList.name}
          </label>
          <div className="flex items-center gap-2.5">
            <input
              disabled={saving || !items}
              id="new-item-input"
              type="text"
              value={newItemText}
              onChange={(e) => {
                setNewItemText(e.target.value);
                if (itemError) setItemError(null);
              }}
              placeholder="Add an item..."
              aria-invalid={Boolean(itemError)}
              className={`min-w-0 flex-1 rounded-lg border px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 ${
                itemError ? 'border-red-400 bg-red-50/30' : 'border-slate-300 bg-white'
              }`}
            />
            <button
              disabled={saving || !items}
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Add item</span>
            </button>
          </div>
          {itemError && (
            <p className="mt-1.5 text-xs text-red-600" role="alert">
              {itemError}
            </p>
          )}
        </form>

        {readFailed && (
          <p role="alert" className="mt-5 text-sm text-red-700">
            Could not load items. <button className="underline" onClick={onRetry}>Retry</button>
          </p>
        )}
        {!items ? (
          !readFailed && <p role="status" className="mt-6 text-sm text-slate-500">Loading items…</p>
        ) : !items.open.length && !items.done.length ? (
          <div className="mt-8 rounded-xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center">
            <p className="text-sm font-medium text-slate-800">
              No items in {activeList.name} yet
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Type a task above and click Add item to get started.
            </p>
          </div>
        ) : (
          <div className="mt-6 space-y-6">
            {items.open.length > 0 ? (
              <section aria-label="Open items">
                <ul className="space-y-2">
                  {items.open.map(renderItem)}
                </ul>
              </section>
            ) : (
              <p className="text-sm text-slate-500 py-2">
                All items in this list are completed.
              </p>
            )}

            {items.done.length > 0 && (
              <section aria-label="Completed items" className="pt-5 border-t border-slate-200">
                <h2 className="text-xs font-semibold text-slate-500 mb-2.5 tabular-nums">
                  Completed ({items.done.length})
                </h2>
                <ul className="space-y-2">
                  {items.done.map(renderItem)}
                </ul>
              </section>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
