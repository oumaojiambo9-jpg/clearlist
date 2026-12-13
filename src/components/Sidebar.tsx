import { useState, type FormEvent } from 'react';
import { CheckSquare, LogOut, Plus, X } from 'lucide-react';
import type { SaveResult, TodoList } from '../types/todo';

interface SidebarProps {
  saving: boolean;
  userIdentifier: string;
  lists: TodoList[];
  activeListId: string | null;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onSelectList: (listId: string) => void;
  onCreateList: (name: string) => SaveResult;
  onLogOut: () => void;
}

export function Sidebar({
  saving,
  userIdentifier,
  lists,
  activeListId,
  mobileOpen,
  onCloseMobile,
  onSelectList,
  onCreateList,
  onLogOut,
}: SidebarProps) {
  const [newListName, setNewListName] = useState('');
  const [createError, setCreateError] = useState<string | null>(null);

  const handleCreateSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const res = await onCreateList(newListName);
    if (!res.ok) {
      setCreateError(res.error);
      return;
    }
    setCreateError(null);
    setNewListName('');
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200 w-72">
      <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
        <div className="flex items-center gap-2.5 min-w-0">
          <CheckSquare className="w-5 h-5 text-blue-600 shrink-0" aria-hidden="true" />
          <span className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
            Clearlist
          </span>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close lists menu"
          className="md:hidden p-2 -mr-2 text-slate-500 hover:text-slate-900 rounded-lg focus-visible:outline-2 focus-visible:outline-blue-600"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="px-4 pt-4 pb-3 border-b border-slate-100">
        <form onSubmit={handleCreateSubmit} noValidate>
          <label htmlFor="new-list-input" className="block text-xs font-medium text-slate-500 mb-2">
            New list
          </label>
          <div className="flex items-center gap-2">
            <input
              disabled={saving}
              id="new-list-input"
              type="text"
              value={newListName}
              onChange={(e) => {
                setNewListName(e.target.value);
                if (createError) setCreateError(null);
              }}
              placeholder="List name..."
              aria-invalid={Boolean(createError)}
              className={`min-w-0 flex-1 rounded-lg border px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 ${
                createError ? 'border-red-400 bg-red-50/30' : 'border-slate-300 bg-white'
              }`}
            />
            <button
              disabled={saving}
              type="submit"
              aria-label="Create new list"
              className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Add</span>
            </button>
          </div>
          {createError && (
            <p className="mt-1.5 text-xs text-red-600" role="alert">
              {createError}
            </p>
          )}
        </form>
      </div>

      <nav aria-label="Your lists" className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
        <div className="px-2 pb-1.5 text-xs font-medium text-slate-500">
          Your lists ({lists.length})
        </div>

        {lists.length === 0 ? (
          <p className="px-2 py-3 text-sm text-slate-500">
            No lists yet. Create one above to get started.
          </p>
        ) : (
          lists.map(list => {
            const isActive = list.id === activeListId;
            return (
              <button
                key={list.id}
                type="button"
                onClick={() => {
                  onSelectList(list.id);
                  onCloseMobile();
                }}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full min-h-[42px] flex items-center justify-between gap-3 px-3 py-2 rounded-lg text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-blue-600 ${
                  isActive
                    ? 'bg-slate-100 text-slate-900 font-semibold'
                    : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900 font-medium'
                }`}
              >
                <span className="truncate">{list.name}</span>
                <span
                  className="font-mono text-xs tabular-nums text-slate-500 shrink-0"
                  aria-label={`${list.openCount} open`}
                >
                  {list.openCount}
                </span>
              </button>
            );
          })
        )}
      </nav>

      <div className="px-4 py-3.5 border-t border-slate-200 flex items-center justify-between gap-3 bg-slate-50/70">
        <div className="min-w-0">
          <div className="text-xs text-slate-500">Signed in as</div>
          <div className="text-sm font-medium text-slate-900 truncate" title={userIdentifier}>
            {userIdentifier}
          </div>
        </div>
        <button
          type="button"
          onClick={onLogOut}
          aria-label="Log out"
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-medium text-slate-700 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-600"
        >
          <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Log out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div
      className={mobileOpen ? 'fixed inset-0 z-40 flex bg-slate-900/40 md:static md:bg-transparent' : 'hidden md:flex'}
      onClick={onCloseMobile}
    >
      <aside className="h-full" onClick={event => event.stopPropagation()}>
        {sidebarContent}
      </aside>
    </div>
  );
}
