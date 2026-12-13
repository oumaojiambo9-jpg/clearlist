import { useMemo } from 'react';
import { toast } from 'sonner';
import type { SaveResult, SessionState, TodoItem } from '../types/todo';
import { type Change, useCollection } from './useCollection';

type Mutation = Change<{ text: string }, { text: string } | { done: boolean }>;

export function useItems(listId: string | undefined, session: SessionState, refreshLists: () => void, onExpired: () => void) {
  const path = listId ? '/api/lists/' + listId + '/items' : null;
  const { rows, saving, write, reload, failed } = useCollection<TodoItem>(path, session, onExpired, refreshLists);

  async function save(change: Mutation): SaveResult {
    if ('body' in change && 'text' in change.body && !change.body.text.trim()) {
      return { ok: false, error: 'Enter an item.' };
    }
    const result = await write(change);
    if (!result.ok) return result;
    if (change.method === 'DELETE') toast.success('Item deleted');
    else if ('text' in change.body) toast.success(change.method === 'POST' ? 'Item added' : 'Item updated');
    if (change.method !== 'PATCH' || 'done' in change.body) refreshLists();
    return { ok: true };
  }

  const items = useMemo(() => rows && [...rows].sort((a, b) =>
    a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id)
  ), [rows]);
  return { items, saving, save, reload, failed };
}
