import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import type { TodoItem, TodoList } from '../src/types/todo';

test('list navigation, failed saves and deletion confirmation', async (t) => {
  const dom = new JSDOM('<!doctype html><body></body>', {
    url: 'http://localhost:4003/?list=foreign',
    pretendToBeVisual: true,
  });
  const { window } = dom;
  Object.assign(globalThis, {
    window, document: window.document, location: window.location, history: window.history,
    HTMLElement: window.HTMLElement, getComputedStyle: window.getComputedStyle,
    requestAnimationFrame: window.requestAnimationFrame, cancelAnimationFrame: window.cancelAnimationFrame,
  });
  const { render, fireEvent, waitFor, within, cleanup } = await import('@testing-library/react');
  const { default: App } = await import('../src/App');
  t.after(() => { cleanup(); window.close(); });

  let lists: TodoList[] = [];
  let items: TodoItem[] = [];
  let failRead = false;
  let itemWrites = 0;
  let lateRead: Promise<Response> | undefined;
  let lateWrite: Promise<void> | undefined;
  let deletes = 0;
  let fail = false;
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    if (url === '/api/auth/session') {
      return Response.json({ userId: 'alice', identifier: 'alice', expiresAt: Date.now() + 60000 });
    }
    const match = /^\/api\/lists\/([^/]+)\/items(?:\/([^/]+))?$/.exec(url);
    if (match) {
      const [, listId, id] = match;
      if (!init.method) {
        if (lateRead) {
          const response = lateRead;
          lateRead = undefined;
          return response;
        }
        if (failRead) return new Response(null, { status: 503 });
        return Response.json(items.filter(item => item.listId === listId));
      }
      itemWrites++;
      if (lateWrite) await lateWrite;
      if (fail) return new Response(null, { status: 503 });
      if (init.method === 'DELETE') {
        items = items.filter(item => item.id !== id);
        return new Response(null, { status: 204 });
      }
      const data = JSON.parse(String(init.body));
      const row = id
        ? { ...items.find(item => item.id === id), ...data }
        : { listId, id: crypto.randomUUID(), done: false, createdAt: new Date().toISOString(), ...data };
      items = id ? items.map(item => item.id === id ? row : item) : [...items, row];
      return Response.json(row);
    }
    if (!init.method) return Response.json(lists.map(list => ({
      ...list, openCount: items.filter(item => item.listId === list.id && !item.done).length,
    })));
    if (fail) return new Response(null, { status: 503 });
    const id = url.split('/').at(-1);
    if (init.method === 'DELETE') {
      deletes++;
      lists = lists.filter(list => list.id !== id);
      return new Response(null, { status: 204 });
    }
    const { name } = JSON.parse(String(init.body));
    const row = { id: init.method === 'POST' ? crypto.randomUUID() : id!, name, openCount: 0 };
    lists = init.method === 'POST' ? [...lists, row] : lists.map(list => list.id === id ? row : list);
    return Response.json(row);
  });

  const view = render(<App />);
  const click = (name: string) => fireEvent.click(view.getByRole('button', { name }));
  const fill = (name: string, value: string) =>
    fireEvent.change(view.getByRole('textbox', { name }), { target: { value } });
  await view.findByText('Create your first list');
  await waitFor(() => assert.equal(location.search, ''));
  fill('List name', 'Books');
  failRead = true;
  click('Create list');
  await view.findByRole('heading', { name: 'Books' });
  await view.findByRole('alert');
  failRead = false;
  click('Retry');
  await view.findByText('No items in Books yet');
  fill('Add item to Books', 'Novel');
  fail = true;
  click('Add item');
  await view.findByRole('alert');
  assert.ok(view.getByDisplayValue('Novel'));
  fail = false;
  click('Add item');
  click('Add item');
  await view.findByText('Novel');
  assert.equal(itemWrites, 2);
  click('Edit "Novel"');
  fill('Edit item "Novel"', 'Poetry');
  fail = true;
  click('Save changes to "Novel"');
  await view.findByRole('alert');
  assert.ok(view.getByDisplayValue('Poetry'));
  fail = false;
  click('Save changes to "Novel"');
  await view.findByText('Poetry');
  fireEvent.click(view.getByRole('checkbox', { name: 'Mark "Poetry" as done' }));
  await view.findByText('0 open items');
  fireEvent.click(view.getByRole('checkbox', { name: 'Mark "Poetry" as not done' }));
  await view.findByText('1 open item');
  click('Open lists menu');
  fill('New list', 'Travel');
  click('Create new list');
  await view.findByRole('heading', { name: 'Travel' });
  assert.equal(view.queryByText('Poetry'), null);
  await waitFor(() => assert.equal(location.search, '?list=' + lists[1].id));
  await view.findByText('No items in Travel yet');
  let resolveRead!: (result: Response) => void;
  lateRead = new Promise(resolve => { resolveRead = resolve; });
  fireEvent.click(view.getByRole('button', { name: /^Books/ }));
  await waitFor(() => assert.equal(lateRead, undefined));
  fireEvent.click(view.getByRole('button', { name: /^Travel/ }));
  resolveRead(Response.json(items));
  await view.findByText('No items in Travel yet');
  assert.equal(view.queryByText('Poetry'), null);
  let finishSave!: () => void;
  lateWrite = new Promise(resolve => { finishSave = resolve; });
  fill('Add item to Travel', 'Passport');
  click('Add item');
  fireEvent.click(view.getByRole('button', { name: /^Books/ }));
  await view.findByText('Poetry');
  finishSave();
  lateWrite = undefined;
  await within(view.getByRole('button', { name: /^Travel/ })).findByLabelText('1 open');
  assert.equal(view.queryByText('Passport'), null);
  fireEvent.click(view.getByRole('button', { name: /^Travel/ }));
  await view.findByText('Passport');
  click('Rename list "Travel"');
  fill('List name', 'Trips');
  fail = true;
  click('Save name');
  await view.findByRole('alert');
  assert.equal(view.getByDisplayValue('Trips').tagName, 'INPUT');
  fail = false;
  click('Save name');
  await view.findByRole('heading', { name: 'Trips' });
  click('Delete list "Trips"');
  click('Cancel');
  assert.equal(deletes, 0);
  click('Delete list "Trips"');
  click('Delete list');
  await waitFor(() => assert.equal(location.search, '?list=' + lists[0].id));
  await view.findByText('Poetry');
  click('Delete list "Books"');
  assert.ok(view.getByText('This will permanently delete the list and its 1 item.'));
  click('Cancel');
  click('Delete "Poetry"');
  click('Delete item');
  await view.findByText('No items in Books yet');
  assert.equal(view.queryByText('Poetry'), null);
  click('Delete list "Books"');
  click('Delete list');
  await view.findByText('Create your first list');
  await waitFor(() => assert.equal(location.search, ''));
  assert.equal(deletes, 2);
});
