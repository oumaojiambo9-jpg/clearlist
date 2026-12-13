import { useEffect, useState } from 'react';
import { type Change, useCollection } from './useCollection';
import { toast } from 'sonner';
import type { SaveResult, SessionState, TodoList } from '../types/todo';

export function useLists(session: SessionState, onExpired: () => void) {
  const [selectedId, setSelectedId] = useState(() => new URLSearchParams(location.search).get('list'));
  const { rows: lists, failed, reload, write, saving } = useCollection<TodoList>('/api/lists', session, onExpired);

  async function save(change: Change<{ name: string }>): SaveResult {
    if ('body' in change && !change.body.name.trim()) return { ok: false, error: 'Enter a list name.' };
    const result = await write(change);
    if (!result.ok) return result;
    if (change.method === 'DELETE') {
      const { id } = change;
      const index = lists?.findIndex(row => row.id === id) ?? -1;
      if (lists && index >= 0) {
        const next = lists[index + 1] ?? lists[index - 1];
        setSelectedId(current => current === id ? next?.id ?? null : current);
      }
      toast.success('List deleted');
    } else if (change.method === 'POST' && result.row) {
      setSelectedId(result.row.id);
      toast.success('List created');
    } else {
      toast.success('List renamed');
    }
    return { ok: true };
  }

  const activeList = lists?.find(row => row.id === selectedId) ?? lists?.[0] ?? null;
  const activeId = activeList?.id ?? null;
  const loaded = lists !== null;
  useEffect(() => {
    if (!loaded) return;
    setSelectedId(activeId);
    const url = new URL(location.href);
    if (activeId) url.searchParams.set('list', activeId);
    else url.searchParams.delete('list');
    history.replaceState({}, '', url);
  }, [activeId, loaded]);

  return { lists, activeList, setSelectedId, failed, reload, save, saving };
}
