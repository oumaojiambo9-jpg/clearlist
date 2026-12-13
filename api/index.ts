import type { IncomingMessage, ServerResponse } from 'node:http';
import { createServer } from '../server/server.ts';

const app = createServer(true);

export default async function handler(request: IncomingMessage, response: ServerResponse) {
  await app.ready();
  app.server.emit('request', request, response);
}
