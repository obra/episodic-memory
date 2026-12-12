import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { initDatabase } from '../src/db.js';
import { logRunLine, syncLogPath } from '../src/logging.js';
import { runTopicPhase } from '../src/topic-phase.js';
import { runDigestPhase } from '../src/digest-phase.js';
import { BACKGROUND_WORKER_ENV } from '../src/priority.js';
import { safeRmSync, suppressConsole } from './test-utils.js';

suppressConsole();

const KEYS = [
  'EPISODIC_MEMORY_CONFIG_DIR', 'TEST_DB_PATH', 'EPISODIC_MEMORY_TOPICS', 'EPISODIC_MEMORY_DIGEST',
  'EPISODIC_MEMORY_TOPICS_SINCE', 'FLEET_GPU_RESERVATION', BACKGROUND_WORKER_ENV,
];
const saved: Record<string, string | undefined> = {};

describe('a foreground sync run writes its report lines to the sync log', () => {
  let dir: string;

  beforeEach(() => {
    for (const k of KEYS) saved[k] = process.env[k];
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sync-run-log-'));
    process.env.EPISODIC_MEMORY_CONFIG_DIR = dir;
    process.env.TEST_DB_PATH = path.join(dir, 't.db');
    process.env.FLEET_GPU_RESERVATION = path.join(dir, 'gpu-reserved.json');
    process.env.EPISODIC_MEMORY_TOPICS_SINCE = '2026-10-01T00:00:00.000Z';
    delete process.env[BACKGROUND_WORKER_ENV];
  });

  afterEach(() => {
    vi.restoreAllMocks();
    for (const k of KEYS) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
    safeRmSync(dir);
  });

  const readLog = () => (fs.existsSync(syncLogPath()) ? fs.readFileSync(syncLogPath(), 'utf-8') : '');

  it('logRunLine appends a timestamped info line in the foreground', () => {
    logRunLine('episodic-memory: hello');
    expect(readLog()).toMatch(/^\d{4}-\d\d-\d\dT[\d:.]+Z \[info\] episodic-memory: hello\n$/);
  });

  it('logRunLine writes nothing in the background worker, whose stdio already is the log', () => {
    process.env[BACKGROUND_WORKER_ENV] = '1';
    logRunLine('episodic-memory: hello');
    expect(readLog()).toBe('');
  });

  it('logRunLine never throws when the log cannot be written', () => {
    fs.writeFileSync(path.join(dir, 'logs'), 'a file where the log directory belongs');
    expect(() => logRunLine('x')).not.toThrow();
  });

  it('the topic phase logs its topics line', async () => {
    process.env.EPISODIC_MEMORY_TOPICS = '1';
    const db = initDatabase();
    try {
      await runTopicPhase({ db, model: vi.fn(async () => '') });
    } finally {
      db.close();
    }
    expect(readLog()).toMatch(/\[info\] episodic-memory: topics: \d+ installed, /);
  });

  it('the digest phase logs its digest line', async () => {
    process.env.EPISODIC_MEMORY_DIGEST = '1';
    const db = initDatabase();
    try {
      await runDigestPhase({ db });
    } finally {
      db.close();
    }
    expect(readLog()).toMatch(/\[info\] episodic-memory: digest: \d+ written, /);
  });
});
