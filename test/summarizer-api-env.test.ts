import { describe, it, expect, afterEach } from 'vitest';
import { getApiEnv } from '../src/summarizer.js';
import { SUMMARIZER_GUARD_ENV } from '../src/reentrancy.js';

describe('getApiEnv', () => {
  // `getApiEnv` spreads `process.env`, so an `ANTHROPIC_BASE_URL` set by the host (cloud
  // sessions and CI runners set one) would reach the assertions. Clear it like the others.
  const keys = [
    'EPISODIC_MEMORY_API_BASE_URL',
    'EPISODIC_MEMORY_API_TOKEN',
    'EPISODIC_MEMORY_API_TIMEOUT_MS',
    'ANTHROPIC_BASE_URL',
    'ANTHROPIC_API_KEY',
    'ANTHROPIC_AUTH_TOKEN',
  ];
  const prev: Record<string, string | undefined> = {};

  afterEach(() => {
    for (const key of keys) {
      if (prev[key] === undefined) delete process.env[key];
      else process.env[key] = prev[key];
    }
  });

  it('always sets the reentrancy guard and accepts a safe https base URL', () => {
    for (const key of keys) prev[key] = process.env[key];
    process.env.EPISODIC_MEMORY_API_BASE_URL = 'https://api.example.com/v1';
    process.env.EPISODIC_MEMORY_API_TOKEN = 'tok';
    process.env.EPISODIC_MEMORY_API_TIMEOUT_MS = '5000';
    const env = getApiEnv();
    expect(env?.[SUMMARIZER_GUARD_ENV]).toBe('1');
    expect(env?.ANTHROPIC_BASE_URL).toBe('https://api.example.com/v1');
    // EPISODIC_MEMORY_API_TOKEN is the one explicit opt-in token.
    expect(env?.ANTHROPIC_AUTH_TOKEN).toBe('tok');
    expect(env?.API_TIMEOUT_MS).toBe('5000');
  });

  it('never passes an Anthropic credential variable to the SDK subprocess, and keeps the parent env', () => {
    for (const key of keys) prev[key] = process.env[key];
    process.env.ANTHROPIC_API_KEY = 'test-not-a-key';
    process.env.ANTHROPIC_AUTH_TOKEN = 'test-not-a-key';
    const env = getApiEnv()!;
    expect(env.ANTHROPIC_API_KEY).toBeUndefined();
    expect(env.ANTHROPIC_AUTH_TOKEN).toBeUndefined();
    expect(Object.values(env)).not.toContain('test-not-a-key');
    expect(process.env.ANTHROPIC_API_KEY).toBe('test-not-a-key');
  });

  it('ignores unsafe base URLs', () => {
    for (const key of keys) prev[key] = process.env[key];
    process.env.EPISODIC_MEMORY_API_BASE_URL = 'http://evil.example.com';
    delete process.env.EPISODIC_MEMORY_API_TOKEN;
    delete process.env.ANTHROPIC_BASE_URL;
    const env = getApiEnv();
    expect(env?.ANTHROPIC_BASE_URL).toBeUndefined();
    expect(env?.[SUMMARIZER_GUARD_ENV]).toBe('1');
  });
});

describe('getApiEnv API token warning', () => {
  const DUMMY = 'test-not-a-key';
  const prior = process.env.EPISODIC_MEMORY_API_TOKEN;

  afterEach(() => {
    if (prior === undefined) delete process.env.EPISODIC_MEMORY_API_TOKEN;
    else process.env.EPISODIC_MEMORY_API_TOKEN = prior;
  });

  it('writes one WARN line per process that names the token variable and never its value', async () => {
    const { vi } = await import('vitest');
    const { resetApiTokenWarningForTest } = await import('../src/summarizer.js');
    resetApiTokenWarningForTest();
    process.env.EPISODIC_MEMORY_API_TOKEN = DUMMY;
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      getApiEnv();
      getApiEnv();
      const lines = spy.mock.calls.map(c => c.map(String).join(' '));
      const warns = lines.filter(l => l.includes('WARN'));
      expect(warns).toEqual(['episodic-memory: WARN: EPISODIC_MEMORY_API_TOKEN is set, so this run bills the Anthropic API key']);
      expect(lines.join('\n')).not.toContain(DUMMY);
    } finally {
      spy.mockRestore();
    }
  });

  it('writes no WARN line without the token', async () => {
    const { vi } = await import('vitest');
    const { resetApiTokenWarningForTest } = await import('../src/summarizer.js');
    resetApiTokenWarningForTest();
    delete process.env.EPISODIC_MEMORY_API_TOKEN;
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      getApiEnv();
      expect(spy.mock.calls.filter(c => String(c[0]).includes('WARN'))).toEqual([]);
    } finally {
      spy.mockRestore();
    }
  });
});
