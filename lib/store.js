import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const PLUGIN_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function dataDir() {
  if (process.env.DSH_KNOWLEDGE_DATA_DIR) return process.env.DSH_KNOWLEDGE_DATA_DIR;
  // Installed bundles live inside a disposable profile/node_modules directory. Keep
  // personal knowledge, uploads and spaced-repetition history in a stable user folder
  // so upgrades, reinstalls and uninstalling the plugin never remove them.
  const home = process.env.DSH_HOME || path.join(os.homedir(), '.dsh');
  return path.join(home, 'knowledge-os');
}

export function emptyState() {
  return {
    version: 1,
    documents: [],
    notes: [],
    cards: [],
    tasks: [],
    quizzes: [],
    activity: [],
    searchThreads: [],
    settings: { lastDocId: null },
  };
}

export function normalizeState(value) {
  const base = emptyState();
  if (!value || typeof value !== 'object') return base;
  const state = { ...base, ...value };
  for (const key of ['documents', 'notes', 'cards', 'tasks', 'quizzes', 'activity', 'searchThreads']) {
    if (!Array.isArray(state[key])) state[key] = [];
  }
  state.settings = { ...base.settings, ...(value.settings && typeof value.settings === 'object' ? value.settings : {}) };
  state.version = 1;
  for (const doc of state.documents) {
    if (doc.aiStatus === 'pending') {
      doc.aiStatus = 'idle';
      doc.aiError = undefined;
    }
    if (!Array.isArray(doc.tags)) doc.tags = [];
    if (!Array.isArray(doc.concepts)) doc.concepts = [];
    if (!Array.isArray(doc.blocks)) doc.blocks = [];
    if (typeof doc.content !== 'string') doc.content = '';
  }
  for (const thread of state.searchThreads) {
    if (!Array.isArray(thread.messages)) thread.messages = [];
    for (const message of thread.messages) {
      if (!Array.isArray(message.sources)) message.sources = [];
      if (message.role === 'assistant' && message.status === 'working') {
        message.status = 'stopped';
        if (!message.text) message.text = '上次搜索在页面刷新时中断了，可以重新提问。';
      }
    }
  }
  return state;
}

export class JsonStore {
  constructor(dir = dataDir()) {
    this.dir = dir;
    this.file = path.join(dir, 'state.json');
    this.backup = path.join(dir, 'state.json.bak');
    this.filesDir = path.join(dir, 'files');
    this.assetsDir = path.join(dir, 'assets');
    fs.mkdirSync(this.filesDir, { recursive: true });
    fs.mkdirSync(this.assetsDir, { recursive: true });
    this.state = this.#load();
    this.lastBackupAt = 0;
  }

  filePath(fileStored) {
    const safe = path.basename(String(fileStored || ''));
    return path.join(this.filesDir, safe);
  }

  assetPath(asset) {
    const safe = path.basename(String(asset?.file || ''));
    return path.join(this.assetsDir, safe);
  }

  #load() {
    for (const candidate of [this.file, this.backup]) {
      try {
        if (!fs.existsSync(candidate)) continue;
        const raw = fs.readFileSync(candidate, 'utf8');
        if (!raw.trim()) continue;
        return normalizeState(JSON.parse(raw));
      } catch (error) {
        console.warn(`[knowledge-os] could not load ${candidate}:`, error?.message || error);
      }
    }
    return emptyState();
  }

  save() {
    const tmp = `${this.file}.${process.pid}.${Date.now()}.tmp`;
    const body = JSON.stringify(this.state);
    fs.writeFileSync(tmp, body, 'utf8');
    try {
      if (fs.existsSync(this.file)) {
        const stat = fs.statSync(this.file);
        const backupEvery = 5 * 60 * 1000;
        if (!fs.existsSync(this.backup) || stat.mtimeMs - this.lastBackupAt > backupEvery) {
          try { fs.copyFileSync(this.file, this.backup); this.lastBackupAt = Date.now(); } catch { /* best effort */ }
        }
      }
      fs.renameSync(tmp, this.file);
    } catch (error) {
      try { if (fs.existsSync(tmp)) fs.unlinkSync(tmp); } catch { /* ignore */ }
      throw error;
    }
  }

  /** Apply a synchronous mutation and persist atomically. */
  mutate(fn) {
    // A thrown validator must not leave half-applied changes in memory.
    const snapshot = structuredClone(this.state);
    try {
      const result = fn(this.state);
      this.save();
      return result;
    } catch (error) {
      this.state = snapshot;
      throw error;
    }
  }

  /** Read without exposing the live state object for mutation. */
  read(fn) {
    return fn(this.state);
  }
}

export function id() {
  return crypto.randomUUID();
}

export function isoNow() {
  return new Date().toISOString();
}

export function clip(value, max = 500) {
  const s = typeof value === 'string' ? value.trim() : '';
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}

export function pushActivity(state, type, extra = {}) {
  state.activity.push({ id: id(), type, at: isoNow(), ...extra });
  if (state.activity.length > 500) state.activity.splice(0, state.activity.length - 500);
}
