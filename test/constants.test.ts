import { describe, it, expect } from 'vitest';
import {
  SUMMARIZER_CONTEXT_MARKER,
  envPositiveInt,
  MAX_INDEXED_MESSAGE_BYTES,
  truncateForIndex,
  truncationNoticeFor,
} from '../src/constants.js';

describe('truncateForIndex', () => {
  it('leaves short messages and empty strings unchanged', () => {
    expect(truncateForIndex('hello')).toBe('hello');
    expect(truncateForIndex('')).toBe('');
  });

  it('caps long messages and is idempotent', () => {
    const long = 'z'.repeat(MAX_INDEXED_MESSAGE_BYTES + 10);
    const once = truncateForIndex(long);
    expect(once.length).toBeGreaterThan(MAX_INDEXED_MESSAGE_BYTES);
    expect(once).toContain('[truncated by episodic-memory:');
    expect(truncateForIndex(once)).toBe(once);
    expect(truncationNoticeFor(long.length)).toContain(String(long.length));
  });

  it('exports the summarizer exclusion marker', () => {
    expect(SUMMARIZER_CONTEXT_MARKER).toMatch(/This summary will be shown/);
  });
});

describe('envPositiveInt', () => {
  const NAME = 'EPISODIC_MEMORY_TEST_POSITIVE_INT';
  const read = (value: string | undefined, opts?: { integerOnly?: boolean }) => {
    if (value === undefined) delete process.env[NAME];
    else process.env[NAME] = value;
    try {
      return envPositiveInt(NAME, 7, opts);
    } finally {
      delete process.env[NAME];
    }
  };

  it('reads a positive integer', () => {
    expect(read('12')).toBe(12);
    expect(read('12', { integerOnly: true })).toBe(12);
  });

  it('gives the fallback for an unset, invalid or too small value', () => {
    for (const v of [undefined, '', 'abc', '0', '0.5', '-3', 'Infinity']) {
      expect(read(v)).toBe(7);
      expect(read(v, { integerOnly: true })).toBe(7);
    }
  });

  it('rounds a fraction down by default', () => {
    expect(read('2.9')).toBe(2);
  });

  it('gives the fallback for a fraction when integerOnly is set', () => {
    expect(read('2.9', { integerOnly: true })).toBe(7);
    expect(read('2.0', { integerOnly: true })).toBe(2);
  });
});
