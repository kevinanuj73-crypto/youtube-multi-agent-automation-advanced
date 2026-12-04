import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';

const files = {
  jobs: 'jobs.json',
  comments: 'comments.json',
  oauth: 'tokens.json',
  audit: 'audit.json'
};
const defaults = { jobs: [], comments: [], oauth: {}, audit: [] };

async function read(name) {
  await fs.mkdir(config.dataDir, { recursive: true });
  try { return JSON.parse(await fs.readFile(path.join(config.dataDir, files[name]), 'utf8')); }
  catch (e) { if (e.code === 'ENOENT') return structuredClone(defaults[name]); throw e; }
}
async function write(name, data) {
  await fs.mkdir(config.dataDir, { recursive: true });
  const target = path.join(config.dataDir, files[name]);
  const temp = `${target}.${process.pid}.tmp`;
  await fs.writeFile(temp, JSON.stringify(data, null, 2), { mode: 0o600 });
  await fs.rename(temp, target);
}
export const store = {
  get: read,
  set: write,
  async add(name, item) { const rows = await read(name); rows.push(item); await write(name, rows); return item; },
  async update(name, id, patch) {
    const rows = await read(name); const index = rows.findIndex(x => x.id === id);
    if (index < 0) return null;
    rows[index] = { ...rows[index], ...patch, updatedAt: new Date().toISOString() };
    await write(name, rows); return rows[index];
  }
};
