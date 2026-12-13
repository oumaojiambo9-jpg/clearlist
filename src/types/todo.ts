export interface SessionState {
  userId: string;
  identifier: string;
  expiresAt: number;
}

export interface TodoList {
  id: string;
  name: string;
  openCount: number;
}

export interface TodoItem {
  id: string;
  listId: string;
  text: string;
  done: boolean;
  createdAt: string;
}

export type SaveResult = Promise<{ ok: true } | { ok: false; error: string }>;
