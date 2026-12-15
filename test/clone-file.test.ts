import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync, readFileSync } from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';
import { cloneOrCopyFile } from '../src/clone-file.js';

describe('cloneOrCopyFile', () => {
  let dir: string;
  beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'em-clone-test-')); });
  afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

  it('copies content to a new destination', () => {
    const src = join(dir, 'a.jsonl');
    const dest = join(dir, 'b.jsonl');
    writeFileSync(src, '{"line":1}\n');
    cloneOrCopyFile(src, dest);
    expect(readFileSync(dest, 'utf8')).toBe('{"line":1}\n');
  });

  it('replaces an existing destination (archive refresh after the source grew)', () => {
    const src = join(dir, 'a.jsonl');
    const dest = join(dir, 'b.jsonl');
    writeFileSync(src, '{"line":1}\n');
    cloneOrCopyFile(src, dest);
    writeFileSync(src, '{"line":1}\n{"line":2}\n');
    cloneOrCopyFile(src, dest);
    expect(readFileSync(dest, 'utf8')).toBe('{"line":1}\n{"line":2}\n');
  });

  it('gives an independent file: later writes to the source do not reach the copy', () => {
    const src = join(dir, 'a.jsonl');
    const dest = join(dir, 'b.jsonl');
    writeFileSync(src, 'one\n');
    cloneOrCopyFile(src, dest);
    writeFileSync(src, 'two\n');
    expect(readFileSync(dest, 'utf8')).toBe('one\n');
  });

  it('on darwin uses cp -c (clonefile)', () => {
    const calls: Array<[string, string[]]> = [];
    const src = join(dir, 'a.jsonl');
    writeFileSync(src, 'x');
    cloneOrCopyFile(src, join(dir, 'b.jsonl'), {
      platform: 'darwin',
      run: (file, args) => { calls.push([file, args]); writeFileSync(args[2], readFileSync(args[1])); },
    });
    expect(calls).toEqual([['/bin/cp', ['-c', src, join(dir, 'b.jsonl')]]]);
  });

  it('on darwin falls back to a plain copy when cp -c fails', () => {
    const src = join(dir, 'a.jsonl');
    const dest = join(dir, 'b.jsonl');
    writeFileSync(src, 'fallback');
    cloneOrCopyFile(src, dest, { platform: 'darwin', run: () => { throw new Error('clonefile: Operation not supported'); } });
    expect(readFileSync(dest, 'utf8')).toBe('fallback');
  });

  it('never spawns a process on other platforms', () => {
    const src = join(dir, 'a.jsonl');
    const dest = join(dir, 'b.jsonl');
    writeFileSync(src, 'win');
    for (const platform of ['win32', 'linux'] as const) {
      cloneOrCopyFile(src, dest, { platform, run: () => { throw new Error('must not spawn'); } });
      expect(readFileSync(dest, 'utf8')).toBe('win');
    }
  });
});
