import { useCallback, useEffect, useRef, useState } from 'react';
import type { SessionState } from '../types/todo';

export type Change<Create, Update = Create> =
  | { method: 'POST'; body: Create }
  | { method: 'PATCH'; id: string; body: Update }
  | { method: 'DELETE'; id: string };

type Result<T> = { ok: true; row: T | null } | { ok: false; error: string };

export function useCollection<T extends { id: string }>(
  path: string | null,
  session: SessionState,
  onExpired: () => void,
  onMissing?: () => void,
) {
  const [snapshot, setSnapshot] = useState<{ path: string; rows: T[] } | null>(null);
  const [failedPath, setFailedPath] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const reading = useRef<{ path: string; controller: AbortController } | null>(null);
  const writing = useRef<AbortController | null>(null);
  const rows = snapshot?.path === path ? snapshot.rows : null;

  const reload = useCallback(async () => {
    if (!path) return;
    reading.current?.controller.abort();
    const request = new AbortController();
    reading.current = { path, controller: request };
    setFailedPath(null);
    try {
      const response = await fetch(path, { signal: request.signal });
      if (request.signal.aborted) return;
      if (response.status === 401) return onExpired();
      if (response.status === 404) onMissing?.();
      if (!response.ok) throw new Error();
      const rows: T[] = await response.json();
      if (!request.signal.aborted) setSnapshot({ path, rows });
    } catch {
      if (!request.signal.aborted) setFailedPath(path);
    }
  }, [path, onExpired, onMissing]);

  useEffect(() => {
    void reload();
    return () => reading.current?.controller.abort();
  }, [session, reload]);

  useEffect(() => () => writing.current?.abort(), []);

  async function write(change: Change<object>): Promise<Result<T>> {
    if (!path || !rows || writing.current) return { ok: false, error: 'Please wait.' };
    reading.current?.controller.abort();
    const request = new AbortController();
    writing.current = request;
    setSaving(true);
    try {
      const response = await fetch(path + ('id' in change ? '/' + change.id : ''), {
        method: change.method,
        signal: request.signal,
        ...('body' in change && {
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(change.body),
        }),
      });
      request.signal.throwIfAborted();
      if (response.status === 401) {
        onExpired();
        return { ok: false, error: 'Please sign in.' };
      }
      if (response.status === 404) {
        if (reading.current?.path === path) void reload();
        return { ok: false, error: 'This entry is no longer available.' };
      }
      if (!response.ok) throw new Error();
      const row: T | null = change.method === 'DELETE' ? null : await response.json();
      request.signal.throwIfAborted();
      if (reading.current?.path === path) reading.current.controller.abort();
      setSnapshot(current => {
        if (current?.path !== path) return current;
        if (change.method === 'DELETE') {
          return { path, rows: current.rows.filter(item => item.id !== change.id) };
        }
        if (!row) return current;
        const rows = [...current.rows];
        const index = rows.findIndex(item => item.id === row.id);
        if (index < 0) rows.push(row);
        else rows[index] = row;
        return { path, rows };
      });
      return { ok: true, row };
    } catch {
      return { ok: false, error: 'Could not save your change. Please try again.' };
    } finally {
      writing.current = null;
      if (!request.signal.aborted) setSaving(false);
    }
  }

  return { rows, reload, write, saving, failed: !!path && failedPath === path };
}
