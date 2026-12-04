import { randomUUID } from 'node:crypto';
import { store } from './store.js';
export async function audit(action, details = {}) {
  await store.add('audit', { id: randomUUID(), action, details, at: new Date().toISOString() });
}
