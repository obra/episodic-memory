import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';
import { isSecretRedactionEnabled, redactJsonl } from '../src/redact.js';
import { syncConversations } from '../src/sync.js';
import { suppressConsole, safeRmSync } from './test-utils.js';

// Built at run time from made-up parts: a token-shaped literal in a test file trips the privacy scan.
const fakeToken = `${['gh', 'p'].join('')}_${'Zq9'.repeat(8)}`;
const fakeKey = `${['sk', ''].join('-')}${'Ab7'.repeat(10)}`;

describe('redaction default', () => {
  const prev = process.env.EPISODIC_MEMORY_REDACT_SECRETS;
  afterEach(() => {
    if (prev === undefined) delete process.env.EPISODIC_MEMORY_REDACT_SECRETS;
    else process.env.EPISODIC_MEMORY_REDACT_SECRETS = prev;
  });

  it('is on when the variable is unset', () => {
    delete process.env.EPISODIC_MEMORY_REDACT_SECRETS;
    expect(isSecretRedactionEnabled()).toBe(true);
  });

  it('is off only for an explicit off value', () => {
    for (const v of ['0', 'false', 'no', 'off', ' OFF ']) {
      process.env.EPISODIC_MEMORY_REDACT_SECRETS = v;
      expect(isSecretRedactionEnabled()).toBe(false);
    }
    process.env.EPISODIC_MEMORY_REDACT_SECRETS = '1';
    expect(isSecretRedactionEnabled()).toBe(true);
    process.env.EPISODIC_MEMORY_REDACT_SECRETS = 'garbage';
    expect(isSecretRedactionEnabled()).toBe(true);
  });
});

describe('redactJsonl', () => {
  it('redacts string values, keeps every line valid JSON and keeps the line count', () => {
    const a = JSON.stringify({ type: 'user', message: { content: `key ${fakeToken}` } });
    const b = JSON.stringify({ type: 'user', message: { content: [{ type: 'text', text: `line1\n${fakeKey}` }] } });
    const out = redactJsonl([a, b, ''].join('\n'));
    const lines = out.split('\n');
    expect(lines.length).toBe(3);
    expect(out).not.toContain(fakeToken);
    expect(out).not.toContain(fakeKey);
    expect(JSON.parse(lines[0]).message.content).toBe('key [redacted]');
    expect(JSON.parse(lines[1]).message.content[0].text).toBe('line1\n[redacted]');
  });

  it('redacts a secret that follows a JSON escape, which a word boundary would miss in raw text', () => {
    const line = JSON.stringify({ text: `a\n${fakeToken}` });
    expect(line).toContain(`\\n${fakeToken}`);
    expect(redactJsonl(line)).not.toContain(fakeToken);
  });

  it('redacts a line that is not JSON as plain text and keeps CRLF line ends', () => {
    const out = redactJsonl(`not json ${fakeToken}\r\n{"a":1}\r\n`);
    expect(out).toBe('not json [redacted]\r\n{"a":1}\r\n');
  });

  it('leaves a line without a secret byte for byte unchanged', () => {
    const line = '{"a":  "x",   "b":[1, 2]}';
    expect(redactJsonl(line)).toBe(line);
  });
});

describe('archive copy', () => {
  let root: string;
  let restore: () => void;
  const saved: Record<string, string | undefined> = {};
  const keys = ['EPISODIC_MEMORY_CONFIG_DIR', 'EPISODIC_MEMORY_REDACT_SECRETS'];

  beforeEach(() => {
    for (const k of keys) saved[k] = process.env[k];
    root = fs.mkdtempSync(join(tmpdir(), 'em-ingest-redact-'));
    restore = suppressConsole();
    process.env.EPISODIC_MEMORY_CONFIG_DIR = join(root, 'config');
    delete process.env.EPISODIC_MEMORY_REDACT_SECRETS;
  });
  afterEach(() => {
    restore();
    for (const k of keys) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
    safeRmSync(root);
  });

  function seed(): { srcDir: string; archive: string; dest: string } {
    const srcDir = join(root, 'src');
    const projDir = join(srcDir, 'proj');
    fs.mkdirSync(projDir, { recursive: true });
    const row = { type: 'user', uuid: 'u1', timestamp: '2026-01-01T00:00:00Z', message: { role: 'user', content: `token ${fakeToken}` } };
    fs.writeFileSync(join(projDir, 'c1.jsonl'), JSON.stringify(row) + '\n');
    const archive = join(root, 'archive');
    return { srcDir, archive, dest: join(archive, 'proj', 'c1.jsonl') };
  }

  it('writes the archive copy with the secret redacted and leaves the source untouched', async () => {
    const { srcDir, archive, dest } = seed();
    await syncConversations(srcDir, archive, { skipIndex: true, skipSummaries: true });
    const copy = fs.readFileSync(dest, 'utf-8');
    expect(copy).not.toContain(fakeToken);
    expect(copy).toContain('[redacted]');
    expect(fs.readFileSync(join(srcDir, 'proj', 'c1.jsonl'), 'utf-8')).toContain(fakeToken);
  });

  it('copies byte for byte when redaction is switched off', async () => {
    process.env.EPISODIC_MEMORY_REDACT_SECRETS = '0';
    const { srcDir, archive, dest } = seed();
    await syncConversations(srcDir, archive, { skipIndex: true, skipSummaries: true });
    expect(fs.readFileSync(dest, 'utf-8')).toContain(fakeToken);
  });
});
