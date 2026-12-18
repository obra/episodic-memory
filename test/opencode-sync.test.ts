import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import Database from 'better-sqlite3';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import {
  exportOpencodeSessions,
  getOpencodeTranscriptFilePath,
} from '../src/opencode-sync.js';
import { parseConversation } from '../src/parser.js';

describe('opencode sync export', () => {
  let testDir: string;
  let dbPath: string;
  let transcriptDir: string;
  const originalDbPath = process.env.EPISODIC_MEMORY_OPENCODE_DB_PATH;
  const originalTranscriptDir = process.env.EPISODIC_MEMORY_OPENCODE_TRANSCRIPT_DIR;

  beforeEach(() => {
    testDir = mkdtempSync(join(tmpdir(), 'episodic-memory-opencode-sync-'));
    dbPath = join(testDir, 'opencode.db');
    transcriptDir = join(testDir, 'opencode-transcripts');
    process.env.EPISODIC_MEMORY_OPENCODE_DB_PATH = dbPath;
    process.env.EPISODIC_MEMORY_OPENCODE_TRANSCRIPT_DIR = transcriptDir;

    const db = new Database(dbPath);
    db.exec(`
      CREATE TABLE project (
        id TEXT PRIMARY KEY,
        worktree TEXT NOT NULL,
        name TEXT,
        time_created INTEGER NOT NULL,
        time_updated INTEGER NOT NULL,
        sandboxes TEXT NOT NULL
      );
      CREATE TABLE session (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL,
        slug TEXT NOT NULL,
        directory TEXT NOT NULL,
        title TEXT NOT NULL,
        version TEXT NOT NULL,
        time_created INTEGER NOT NULL,
        time_updated INTEGER NOT NULL,
        agent TEXT,
        model TEXT
      );
      CREATE TABLE message (
        id TEXT PRIMARY KEY,
        session_id TEXT NOT NULL,
        time_created INTEGER NOT NULL,
        time_updated INTEGER NOT NULL,
        data TEXT NOT NULL
      );
      CREATE TABLE part (
        id TEXT PRIMARY KEY,
        message_id TEXT NOT NULL,
        session_id TEXT NOT NULL,
        time_created INTEGER NOT NULL,
        time_updated INTEGER NOT NULL,
        data TEXT NOT NULL
      );
    `);

    db.prepare(`
      INSERT INTO project (id, worktree, name, time_created, time_updated, sandboxes)
      VALUES ('proj_1', '/work/example-project', 'Example Project', 1700000000000, 1700000000000, '[]')
    `).run();
    db.prepare(`
      INSERT INTO session (id, project_id, slug, directory, title, version, time_created, time_updated, agent, model)
      VALUES ('ses_test123', 'proj_1', 'test-session', '/work/example-project', 'Test Session', '1.17.8', 1700000000000, 1700000004000, 'build', ?)
    `).run(JSON.stringify({ id: 'claude-sonnet-4-5', providerID: 'anthropic', variant: 'default' }));
    db.prepare(`
      INSERT INTO message (id, session_id, time_created, time_updated, data)
      VALUES (?, 'ses_test123', ?, ?, ?)
    `).run('msg_user', 1700000001000, 1700000001000, JSON.stringify({
      role: 'user',
      time: { created: 1700000001000 },
      agent: 'build',
    }));
    db.prepare(`
      INSERT INTO message (id, session_id, time_created, time_updated, data)
      VALUES (?, 'ses_test123', ?, ?, ?)
    `).run('msg_assistant', 1700000002000, 1700000003000, JSON.stringify({
      role: 'assistant',
      time: { created: 1700000002000, completed: 1700000003000 },
      modelID: 'claude-sonnet-4-5',
      providerID: 'anthropic',
      agent: 'build',
      path: { cwd: '/work/example-project', root: '/work/example-project' },
    }));
    db.prepare(`
      INSERT INTO part (id, message_id, session_id, time_created, time_updated, data)
      VALUES (?, ?, 'ses_test123', ?, ?, ?)
    `).run('prt_user_text', 'msg_user', 1700000001000, 1700000001000, JSON.stringify({
      type: 'text',
      text: 'Remember the opencode export contract.',
    }));
    db.prepare(`
      INSERT INTO part (id, message_id, session_id, time_created, time_updated, data)
      VALUES (?, ?, 'ses_test123', ?, ?, ?)
    `).run('prt_assistant_text', 'msg_assistant', 1700000003000, 1700000003000, JSON.stringify({
      type: 'text',
      text: 'The opencode export contract is JSONL.',
    }));
    db.close();
  });

  afterEach(() => {
    if (originalDbPath === undefined) delete process.env.EPISODIC_MEMORY_OPENCODE_DB_PATH;
    else process.env.EPISODIC_MEMORY_OPENCODE_DB_PATH = originalDbPath;
    if (originalTranscriptDir === undefined) delete process.env.EPISODIC_MEMORY_OPENCODE_TRANSCRIPT_DIR;
    else process.env.EPISODIC_MEMORY_OPENCODE_TRANSCRIPT_DIR = originalTranscriptDir;
    rmSync(testDir, { recursive: true, force: true });
  });

  it('exports opencode sessions to generated JSONL transcript files', () => {
    const result = exportOpencodeSessions();

    expect(result.exported).toBe(1);
    expect(result.skipped).toBe(0);
    expect(result.errors).toEqual([]);

    const transcriptPath = getOpencodeTranscriptFilePath(transcriptDir, {
      sessionId: 'ses_test123',
      directory: '/work/example-project',
    });
    expect(existsSync(transcriptPath)).toBe(true);

    const lines = readFileSync(transcriptPath, 'utf-8').trim().split('\n').map(line => JSON.parse(line));
    expect(lines[0]).toMatchObject({
      type: 'opencode_session',
      session: {
        id: 'ses_test123',
        directory: '/work/example-project',
        version: '1.17.8',
        agent: 'build',
      },
    });
    expect(lines[1]).toMatchObject({
      type: 'opencode_message',
      message: { id: 'msg_user', role: 'user' },
      parts: [{ id: 'prt_user_text', type: 'text' }],
    });
    expect(lines[2]).toMatchObject({
      type: 'opencode_message',
      message: { id: 'msg_assistant', role: 'assistant' },
      parts: [{ id: 'prt_assistant_text', type: 'text' }],
    });
  });

  it('skips sessions whose transcript mtime is current', () => {
    const first = exportOpencodeSessions();
    expect(first.exported).toBe(1);

    const second = exportOpencodeSessions();
    expect(second.exported).toBe(0);
    expect(second.skipped).toBe(1);
  });

  it('does not re-export unchanged sessions whatever the millisecond of their update time', () => {
    const db = new Database(dbPath);
    const insert = db.prepare(`
      INSERT INTO session SELECT ?, project_id, slug, directory, title, version, time_created, ?, agent, model
      FROM session WHERE id = 'ses_test123'
    `);
    for (let ms = 1; ms <= 50; ms++) insert.run(`ses_ms${ms}`, 1700000004000 + ms);
    db.close();

    expect(exportOpencodeSessions().exported).toBe(51);
    expect(exportOpencodeSessions().exported).toBe(0);
  });

  it('returns no work when the opencode database is missing', () => {
    rmSync(dbPath, { force: true });
    mkdirSync(transcriptDir, { recursive: true });

    const result = exportOpencodeSessions();

    expect(result.exported).toBe(0);
    expect(result.skipped).toBe(0);
    expect(result.errors).toEqual([]);
    expect(statSync(transcriptDir).isDirectory()).toBe(true);
  });

  describe('opencode v2 tables', () => {
    beforeEach(() => {
      const db = new Database(dbPath);
      // v2 copies every v1 session into session_v2 and stops writing the v1 tables.
      db.exec(`
        CREATE TABLE session_v2 (
          id TEXT PRIMARY KEY, project_id TEXT NOT NULL, slug TEXT NOT NULL, directory TEXT NOT NULL,
          title TEXT, version TEXT NOT NULL, time_created INTEGER NOT NULL, time_updated INTEGER NOT NULL,
          agent TEXT, model TEXT
        );
        CREATE TABLE session_message (
          id TEXT PRIMARY KEY, session_id TEXT NOT NULL, type TEXT NOT NULL, seq INTEGER NOT NULL,
          time_created INTEGER NOT NULL, time_updated INTEGER NOT NULL, data TEXT NOT NULL
        );
        CREATE TABLE session_part (
          message_id TEXT NOT NULL, session_id TEXT NOT NULL, ordinal INTEGER NOT NULL, type TEXT NOT NULL,
          call_id TEXT, time_created INTEGER NOT NULL, time_updated INTEGER NOT NULL, data TEXT NOT NULL,
          PRIMARY KEY (message_id, ordinal)
        );
        INSERT INTO session_v2 SELECT id, project_id, slug, directory, title, version, time_created,
          time_updated, agent, model FROM session;
        INSERT INTO session_v2 VALUES ('ses_v2', 'proj_1', 'v2', '/work/example-project', NULL, '2.6.3',
          1800000000000, 1800000009000, 'build', '{"id":"claude-haiku-5.5","providerID":"github-copilot"}');
      `);
      const message = db.prepare(`INSERT INTO session_message VALUES (?, 'ses_v2', ?, ?, ?, ?, ?)`);
      const add = (id: string, type: string, seq: number, data: object) =>
        message.run(id, type, seq, 1800000000000 + seq, 1800000000000 + seq, JSON.stringify(data));
      add('m1', 'system', 1, { text: 'Injected instructions.' });
      add('m2', 'user', 2, { text: 'Which table holds v2 sessions?', files: [], time: { created: 1800000000002 } });
      add('m3', 'assistant', 3, {
        agent: 'build',
        model: { id: 'claude-haiku-5.5', providerID: 'github-copilot' },
        time: { created: 1800000000003, completed: 1800000000004 },
        content: [{ type: 'reasoning', text: 'private thought' }, { type: 'text', text: 'Checking inline.' }],
      });
      add('m4', 'synthetic', 4, { text: 'Hook feedback.' });
      add('m5', 'assistant', 5, { agent: 'build', time: { created: 1800000000005 }, content: [] });
      add('m6', 'idle', 6, { outcome: 'success' });

      const part = db.prepare(`INSERT INTO session_part VALUES ('m5', 'ses_v2', ?, ?, ?, 1800000000005, 1800000000005, ?)`);
      part.run(1, 'tool', 'call_bad', JSON.stringify({
        type: 'tool', id: 'call_bad', name: 'read', time: { created: 1800000000005 },
        state: { status: 'error', input: { path: 'x' }, error: { type: 'unknown', message: 'no such file' } },
      }));
      part.run(0, 'tool', 'call_ok', JSON.stringify({
        type: 'tool', id: 'call_ok', name: 'shell', time: { created: 1800000000005 },
        state: { status: 'completed', input: { command: 'ls' }, content: [{ type: 'text', text: 'a.txt' }] },
      }));
      part.run(2, 'text', null, JSON.stringify({ type: 'text', text: 'session_v2 holds them.' }));
      db.close();
    });

    const exportAndParse = async (sessionId: string) => {
      const result = exportOpencodeSessions();
      const file = getOpencodeTranscriptFilePath(transcriptDir, { sessionId, directory: '/work/example-project' });
      return { result, exchanges: await parseConversation(file, 'example-project', file) };
    };

    it('makes a v2 session searchable as one exchange with its text and tool calls', async () => {
      const { result, exchanges } = await exportAndParse('ses_v2');

      expect(result.errors).toEqual([]);
      expect(exchanges).toHaveLength(1);
      expect(exchanges[0]).toMatchObject({
        userMessage: 'Which table holds v2 sessions?',
        assistantMessage: 'Checking inline.\n\nsession_v2 holds them.',
        sessionId: 'ses_v2',
        agentVersion: '2.6.3',
        model: 'claude-haiku-5.5',
        modelProvider: 'github-copilot',
      });
      expect(exchanges[0].toolCalls).toMatchObject([
        { id: 'call_ok', toolName: 'shell', toolInput: { command: 'ls' }, toolResult: 'a.txt', isError: false },
        { id: 'call_bad', toolName: 'read', toolResult: 'no such file', isError: true },
      ]);
    });

    it('reads the v1 messages of a continued session whose messages v2 did not migrate', async () => {
      const db = new Database(dbPath);
      db.prepare(`UPDATE session_v2 SET time_updated = time_updated + 1000 WHERE id = 'ses_test123'`).run();
      db.close();
      const { result, exchanges } = await exportAndParse('ses_test123');

      expect(result.exported).toBe(2);
      expect(exchanges).toHaveLength(1);
      expect(exchanges[0].userMessage).toBe('Remember the opencode export contract.');
    });

    it('keeps a partly migrated session\'s v1 history and line positions when it continues in v2', async () => {
      const db = new Database(dbPath);
      const add = db.prepare(`INSERT INTO session_message VALUES (?, 'ses_test123', ?, ?, 1, 1, ?)`);
      // v2 copied the user message (same id) but not the assistant reply.
      add.run('msg_user', 'user', 1, JSON.stringify({ text: 'Remember the opencode export contract.' }));
      const transcript = getOpencodeTranscriptFilePath(transcriptDir, {
        sessionId: 'ses_test123', directory: '/work/example-project',
      });
      await exportAndParse('ses_test123');
      const before = readFileSync(transcript, 'utf-8').trim().split('\n');

      add.run('new_user', 'user', 2, JSON.stringify({ text: 'Follow-up in v2.' }));
      add.run('new_assistant', 'assistant', 3, JSON.stringify({ content: [{ type: 'text', text: 'Answered in v2.' }] }));
      db.prepare(`UPDATE session_v2 SET time_updated = time_updated + 1000 WHERE id = 'ses_test123'`).run();
      db.close();
      const { exchanges } = await exportAndParse('ses_test123');
      const after = readFileSync(transcript, 'utf-8').trim().split('\n');

      // Line 1 is the session header; the indexer resumes after the last indexed line.
      expect(after.slice(1, before.length)).toEqual(before.slice(1));
      expect(exchanges.map(e => [e.userMessage, e.assistantMessage])).toEqual([
        ['Remember the opencode export contract.', 'The opencode export contract is JSONL.'],
        ['Follow-up in v2.', 'Answered in v2.'],
      ]);
    });

    it('exports v2 sessions from a database without the v1 tables', async () => {
      const db = new Database(dbPath);
      db.exec('DROP TABLE session; DROP TABLE message; DROP TABLE part;');
      db.close();

      const { result, exchanges } = await exportAndParse('ses_v2');

      expect(result.errors).toEqual([]);
      expect(exchanges).toHaveLength(1);
    });
  });
});
