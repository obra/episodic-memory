import { describe, it, expect, afterEach } from 'vitest';
import crypto from 'crypto';
import { mkdtempSync, writeFileSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { parseConversation } from '../src/parser.js';

// Both readers (Claude and Codex) give an exchange the same kind of id and stamp it on the tool calls.
// An id that differs between the readers would break the links of the index, so the tests pin the formula.

const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

function write(name: string, lines: unknown[]): string {
  const dir = mkdtempSync(join(tmpdir(), 'em-parser-id-'));
  dirs.push(dir);
  const path = join(dir, name);
  writeFileSync(path, lines.map(l => JSON.stringify(l)).join('\n') + '\n', 'utf-8');
  return path;
}

const idOf = (archivePath: string, lineStart: number, lineEnd: number) =>
  crypto.createHash('md5').update(`${archivePath}:${lineStart}-${lineEnd}`).digest('hex');

describe('the exchange id of both readers', () => {
  it('Claude: md5 of the archive path and the line range; the tool calls carry the id', async () => {
    const path = write('s.jsonl', [
      { type: 'user', uuid: 'u1', sessionId: 's', timestamp: '2026-01-01T00:00:00.000Z', message: { role: 'user', content: 'hello' } },
      {
        type: 'assistant', uuid: 'a1', parentUuid: 'u1', sessionId: 's', timestamp: '2026-01-01T00:00:01.000Z',
        message: { role: 'assistant', content: [{ type: 'text', text: 'hi' }, { type: 'tool_use', id: 'tu1', name: 'Read', input: {} }] },
      },
    ]);
    const [exchange] = await parseConversation(path, 'p', '/archive/x.jsonl');
    expect(exchange.id).toBe(idOf('/archive/x.jsonl', exchange.lineStart, exchange.lineEnd));
    expect([exchange.lineStart, exchange.lineEnd]).toEqual([1, 2]);
    expect(exchange.toolCalls?.map(tc => tc.exchangeId)).toEqual([exchange.id]);
  });

  it('Codex: the same formula and the same stamp on the tool calls', async () => {
    const path = write('rollout-2026-05-12T18-00-00-019e4c75-d5bf-7c71-9df7-77f5fb86b711.jsonl', [
      { timestamp: '2026-05-12T18:00:00.000Z', type: 'session_meta', payload: { id: '019e4c75-d5bf-7c71-9df7-77f5fb86b711', cwd: '/x/y', model_provider: 'openai' } },
      { timestamp: '2026-05-12T18:00:02.000Z', type: 'response_item', payload: { type: 'message', role: 'user', content: [{ type: 'input_text', text: 'look' }] } },
      { timestamp: '2026-05-12T18:00:04.000Z', type: 'response_item', payload: { type: 'function_call', name: 'exec_command', arguments: '{"cmd":"ls"}', call_id: 'c1' } },
      { timestamp: '2026-05-12T18:00:06.000Z', type: 'response_item', payload: { type: 'message', role: 'assistant', content: [{ type: 'output_text', text: 'done' }] } },
    ]);
    const [exchange] = await parseConversation(path, 'p', '/archive/r.jsonl');
    expect(exchange.harness).toBe('codex');
    expect(exchange.id).toBe(idOf('/archive/r.jsonl', exchange.lineStart, exchange.lineEnd));
    expect(exchange.toolCalls?.length).toBeGreaterThan(0);
    expect(exchange.toolCalls?.every(tc => tc.exchangeId === exchange.id)).toBe(true);
  });
});
