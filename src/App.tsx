import { useCallback, useEffect, useRef, useState } from 'react';
import { Menu } from 'lucide-react';
import { Toaster, toast } from 'sonner';
import { AuthScreen } from './components/AuthScreen';
import { ConfirmDialog } from './components/ConfirmDialog';
import { ListWorkspace } from './components/ListWorkspace';
import { Sidebar } from './components/Sidebar';
import { getSession, logout } from './lib/auth';
import { useLists } from './lib/useLists';
import { useItems } from './lib/useItems';
import type { SessionState } from './types/todo';

export default function App() {
  const [session, setSession] = useState<SessionState | null | 'loading' | 'error'>('loading');
  const pending = useRef<AbortController | null>(null);
  const signingOut = useRef(false);
  const channel = useRef<BroadcastChannel | null>(null);

  const update = useCallback((next: SessionState | null) => {
    pending.current?.abort();
    if (!next) {
      toast.dismiss();
      const url = new URL(location.href);
      url.searchParams.delete('list');
      history.replaceState({}, '', url);
    }
    setSession(next);
  }, []);

  const refresh = useCallback(async () => {
    if (signingOut.current) return;
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    try {
      const next = await getSession(controller.signal);
      if (!controller.signal.aborted) update(next);
    } catch {
      if (!controller.signal.aborted) setSession(current => current === 'loading' ? 'error' : current);
    }
  }, [update]);

  useEffect(() => {
    void refresh();
    window.addEventListener('focus', refresh);
    channel.current = new BroadcastChannel('clearlist-auth');
    channel.current.onmessage = () => {
      update(null);
      void refresh();
    };
    return () => {
      pending.current?.abort();
      window.removeEventListener('focus', refresh);
      channel.current?.close();
    };
  }, [refresh, update]);

  useEffect(() => {
    if (!session || typeof session === 'string') return;
    const timer = window.setTimeout(() => update(null), session.expiresAt - Date.now());
    return () => window.clearTimeout(timer);
  }, [session, update]);

  const expire = useCallback(() => update(null), [update]);

  function publish(next: SessionState | null) {
    update(next);
    channel.current?.postMessage('changed');
  }

  async function handleLogOut() {
    if (signingOut.current) return;
    signingOut.current = true;
    pending.current?.abort();
    try {
      await logout();
      publish(null);
    } catch {
      toast.error('Could not log out. Please try again.');
    } finally {
      signingOut.current = false;
    }
  }

  return (
    <>
      <Toaster position="bottom-right" richColors closeButton />
      {session === 'loading' || session === 'error' ? (
        <main className="grid min-h-screen place-content-center gap-4 bg-slate-50">
          {session === 'loading' ? 'Loading workspace…' : (
            <>
              <p role="alert">Could not check your session.</p>
              <button className="text-blue-700" onClick={() => { setSession('loading'); void refresh(); }}>Try again</button>
            </>
          )}
        </main>
      ) : session ? (
        <Workspace key={session.userId} activeSession={session} onExpired={expire} handleLogOut={handleLogOut} />
      ) : (
        <AuthScreen onSuccess={publish} />
      )}
    </>
  );
}

interface WorkspaceProps {
  activeSession: SessionState;
  handleLogOut: () => void;
  onExpired: () => void;
}

function Workspace({ activeSession, handleLogOut, onExpired }: WorkspaceProps) {
  const { lists, activeList, setSelectedId, failed, reload, save, saving } = useLists(activeSession, onExpired);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const { items, save: saveItem, saving: savingItem, failed: itemReadFailed, reload: reloadItems } =
    useItems(activeList?.id, activeSession, reload, onExpired);
  const [deleteItemId, setDeleteItemId] = useState<string | null>(null);
  const listPendingDelete = activeList?.id === deleteId ? activeList : null;
  const itemPendingDelete = items?.find(item => item.id === deleteItemId);
  const busy = saving || savingItem;

  async function handleCreateList(name: string) {
    const result = await save({ method: 'POST', body: { name } });
    if (result.ok) setMobileMenuOpen(false);
    return result;
  }

  async function handleConfirmDeleteList() {
    if (!listPendingDelete || busy) return;
    const result = await save({ method: 'DELETE', id: listPendingDelete.id });
    if (result.ok) setDeleteId(null);
    else toast.error(result.error);
  }

  async function handleToggleItem(id: string, done: boolean) {
    const result = await saveItem({ method: 'PATCH', id, body: { done } });
    if (!result.ok) toast.error(result.error);
  }

  async function handleDeleteItem() {
    if (!itemPendingDelete || busy) return;
    const result = await saveItem({ method: 'DELETE', id: itemPendingDelete.id });
    if (result.ok) setDeleteItemId(null);
    else toast.error(result.error);
  }

  if (!lists) {
    return (
      <main className="min-h-screen grid place-content-center gap-4 text-center">
        {failed ? (
          <>
            <p role="alert">Could not load your lists.</p>
            <button className="text-blue-700" onClick={reload}>Try again</button>
            <button onClick={handleLogOut}>Log out</button>
          </>
        ) : 'Loading lists…'}
      </main>
    );
  }

  const grouped = items && {
    open: items.filter(item => !item.done),
    done: items.filter(item => item.done),
  };
  const sidebarLists = lists.map(list => list.id === activeList?.id && grouped
    ? { ...list, openCount: grouped.open.length }
    : list);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col md:flex-row">
      <header className="md:hidden sticky top-0 z-30 flex items-center justify-between gap-4 px-4 py-3 bg-white border-b border-slate-200">
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          aria-label="Open lists menu"
          className="p-2 -ml-2 rounded-lg text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-blue-600"
        >
          <Menu className="w-5 h-5" aria-hidden="true" />
        </button>
        <span className="text-base font-bold tracking-tight text-slate-900 truncate">
          {activeList ? activeList.name : 'Clearlist'}
        </span>
        <button
          type="button"
          onClick={handleLogOut}
          className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-600"
        >
          Log out
        </button>
      </header>

      <Sidebar
        userIdentifier={activeSession.identifier}
        lists={sidebarLists}
        activeListId={activeList?.id ?? null}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onSelectList={setSelectedId}
        saving={busy}
        onCreateList={handleCreateList}
        onLogOut={handleLogOut}
      />

      {failed && (
        <div role="alert" className="fixed top-2 inset-x-0 mx-auto w-fit rounded bg-white p-3 shadow">
          Could not refresh lists. <button className="text-blue-700" onClick={reload}>Retry</button>
        </div>
      )}
      <ListWorkspace
        key={activeList?.id}
        saving={busy}
        activeList={activeList}
        items={grouped}
        readFailed={itemReadFailed}
        onRetry={reloadItems}
        onCreateFirstList={handleCreateList}
        onRenameList={(id, name) => save({ method: 'PATCH', id, body: { name } })}
        onRequestDeleteList={(list) => setDeleteId(list.id)}
        onAddItem={text => saveItem({ method: 'POST', body: { text } })}
        onEditItem={(id, text) => saveItem({ method: 'PATCH', id, body: { text } })}
        onToggleItem={handleToggleItem}
        onDeleteItem={setDeleteItemId}
      />

      <ConfirmDialog
        open={Boolean(listPendingDelete)}
        title={listPendingDelete ? `Delete "${listPendingDelete.name}"?` : 'Delete list?'}
        description={items ? `This will permanently delete the list and its ${items.length} ${items.length === 1 ? "item" : "items"}.` : "This will permanently delete the list and all its items."}
        pending={busy}
        confirmLabel="Delete list"
        onConfirm={handleConfirmDeleteList}
        onCancel={() => setDeleteId(null)}
      />

      <ConfirmDialog
        open={Boolean(itemPendingDelete)}
        title={itemPendingDelete ? `Delete "${itemPendingDelete.text}"?` : 'Delete item?'}
        description="This item will be permanently removed from the list."
        confirmLabel="Delete item"
        pending={busy}
        onConfirm={handleDeleteItem}
        onCancel={() => setDeleteItemId(null)}
      />
    </div>
  );
}
