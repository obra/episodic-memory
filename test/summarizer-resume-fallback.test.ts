import { describe, it, expect, beforeEach, vi } from 'vitest';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import type { ConversationExchange } from '../src/types.js';

// Stub the SDK's query() so each test controls what messages it yields.
vi.mock('@anthropic-ai/claude-agent-sdk', () => ({
  query: vi.fn(),
}));

import { query } from '@anthropic-ai/claude-agent-sdk';
import { summarizeConversation, SummarizerSdkError } from '../src/summarizer.js';
import { createResumableCwd } from './test-utils.js';

const resumableCwd = createResumableCwd('abc-123');

function asyncIterableFor(sdkMessages: unknown[]): AsyncIterable<unknown> {
  return {
    [Symbol.asyncIterator]() {
      let i = 0;
      return {
        next() {
          if (i < sdkMessages.length) {
            return Promise.resolve({ value: sdkMessages[i++], done: false });
          }
          return Promise.resolve({ value: undefined, done: true });
        },
      };
    },
  };
}

function makeExchange(overrides: Partial<ConversationExchange> = {}): ConversationExchange {
  return {
    id: 'ex-1',
    project: 'test-project',
    timestamp: '2025-10-01T12:00:00Z',
    userMessage: 'How do I rebase against origin/main?',
    assistantMessage: 'Use git rebase origin/main from your feature branch.',
    archivePath: '/tmp/archive/test.jsonl',
    lineStart: 1,
    lineEnd: 2,
    sessionId: 'abc-123',
    cwd: resumableCwd,
    ...overrides,
  };
}

describe('summarizeConversation — Claude resume fallback (cwd-mismatch recovery)', () => {
  beforeEach(() => {
    vi.mocked(query).mockReset();
  });

  it('propagates SDK is_error results as SummarizerSdkError when the fallback also fails', async () => {
    vi.mocked(query)
      .mockReturnValueOnce(asyncIterableFor([
        { type: 'result', is_error: true, subtype: 'error_during_execution' },
      ]) as any)
      .mockReturnValueOnce(asyncIterableFor([
        { type: 'result', is_error: true, subtype: 'error_during_execution' },
      ]) as any);

    await expect(summarizeConversation([makeExchange()], 'abc-123'))
      .rejects.toBeInstanceOf(SummarizerSdkError);
  });

  it('attaches the SDK subtype and session_id to the thrown SummarizerSdkError', async () => {
    vi.mocked(query).mockReturnValueOnce(asyncIterableFor([
      { type: 'result', is_error: true, subtype: 'auth_failed', session_id: 'sdk-session-id-xyz' },
    ]) as any);

    let caught: unknown;
    try {
      await summarizeConversation([makeExchange()], 'abc-123');
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(SummarizerSdkError);
    expect((caught as SummarizerSdkError).subtype).toBe('auth_failed');
    expect((caught as SummarizerSdkError).sessionId).toBe('sdk-session-id-xyz');
  });

  it('retries without resume when the first call fails with is_error, returning the second call\'s summary', async () => {
    vi.mocked(query)
      .mockReturnValueOnce(asyncIterableFor([
        { type: 'result', is_error: true, subtype: 'error_during_execution' },
      ]) as any)
      .mockReturnValueOnce(asyncIterableFor([
        { type: 'result', is_error: false, result: '<summary>Recovered summary text.</summary>' },
      ]) as any);

    const result = await summarizeConversation([makeExchange()], 'abc-123');
    expect(result).toBe('Recovered summary text.');
    expect(vi.mocked(query)).toHaveBeenCalledTimes(2);

    const firstCallOptions = vi.mocked(query).mock.calls[0][0].options as any;
    expect(firstCallOptions.resume).toBe('abc-123');

    // The fallback omits resume so the SDK opens a fresh session, and the
    // prompt grows to include the conversation text the fresh session needs.
    const secondCallOptions = vi.mocked(query).mock.calls[1][0].options as any;
    expect(secondCallOptions.resume).toBeUndefined();
    const secondPrompt = vi.mocked(query).mock.calls[1][0].prompt as string;
    expect(secondPrompt).toContain('How do I rebase against origin/main?');
    expect(secondPrompt).toContain('Use git rebase origin/main');
  });

  it('passes the session\'s recorded cwd to the SDK when the path still exists on disk', async () => {
    const realCwd = createResumableCwd('abc-123');
    try {
      vi.mocked(query).mockReturnValueOnce(asyncIterableFor([
        { type: 'result', is_error: false, result: '<summary>ok</summary>' },
      ]) as any);

      await summarizeConversation([makeExchange({ cwd: realCwd })], 'abc-123');

      const opts = vi.mocked(query).mock.calls[0][0].options as any;
      expect(opts.cwd).toBe(realCwd);
      expect(opts.resume).toBe('abc-123');
    } finally {
      rmSync(realCwd, { recursive: true, force: true });
    }
  });

  // `claude --resume` only looks in the project folder named after its cwd, so a
  // resume from anywhere else is a wasted subprocess.
  async function expectSingleCallWithoutResume(exchange: ConversationExchange) {
    vi.mocked(query).mockReturnValueOnce(asyncIterableFor([
      { type: 'result', is_error: false, result: '<summary>ok</summary>' },
    ]) as any);

    await summarizeConversation([exchange], 'abc-123');

    expect(vi.mocked(query)).toHaveBeenCalledTimes(1);
    const { options, prompt } = vi.mocked(query).mock.calls[0][0] as any;
    expect(options.resume).toBeUndefined();
    expect(options.cwd).toBeUndefined();
    expect(prompt).toContain('How do I rebase against origin/main?');
  }

  it('does not attempt resume when the recorded cwd no longer exists (dead worktree)', async () => {
    await expectSingleCallWithoutResume(makeExchange({ cwd: '/definitely/not/here' }));
  });

  it('does not attempt resume when no cwd was recorded', async () => {
    await expectSingleCallWithoutResume(makeExchange({ cwd: undefined }));
  });

  it('does not attempt resume when the transcript is not in the cwd\'s project folder', async () => {
    const otherCwd = mkdtempSync(join(tmpdir(), 'episodic-memory-cwd-test-'));
    try {
      await expectSingleCallWithoutResume(makeExchange({ cwd: otherCwd }));
    } finally {
      rmSync(otherCwd, { recursive: true, force: true });
    }
  });

  it('resumes from a later exchange\'s cwd when the first one does not hold the transcript', async () => {
    const subdir = mkdtempSync(join(resumableCwd, 'sub-'));
    vi.mocked(query).mockReturnValueOnce(asyncIterableFor([
      { type: 'result', is_error: false, result: '<summary>ok</summary>' },
    ]) as any);

    await summarizeConversation([makeExchange({ cwd: subdir }), makeExchange()], 'abc-123');

    const opts = vi.mocked(query).mock.calls[0][0].options as any;
    expect(opts.cwd).toBe(resumableCwd);
    expect(opts.resume).toBe('abc-123');
  });

  it.skipIf(process.platform === 'win32')('resumes through a symlinked cwd (the folder is named after the real path)', async () => {
    const link = join(mkdtempSync(join(tmpdir(), 'episodic-memory-link-test-')), 'link');
    symlinkSync(resumableCwd, link);
    vi.mocked(query).mockReturnValueOnce(asyncIterableFor([
      { type: 'result', is_error: false, result: '<summary>ok</summary>' },
    ]) as any);

    await summarizeConversation([makeExchange({ cwd: link })], 'abc-123');

    expect((vi.mocked(query).mock.calls[0][0].options as any).resume).toBe('abc-123');
  });

  it('resumes from a long cwd, whose folder name Claude Code truncates and suffixes', async () => {
    const longCwd = join(mkdtempSync(join(tmpdir(), 'episodic-memory-long-test-')), 'x'.repeat(120), 'y'.repeat(120));
    mkdirSync(longCwd, { recursive: true });
    const folder = realpathSync(longCwd).replace(/[^a-zA-Z0-9]/g, '-').slice(0, 200) + '-1a2b3c';
    const projectDir = join(process.env.CLAUDE_CONFIG_DIR!, 'projects', folder);
    mkdirSync(projectDir, { recursive: true });
    writeFileSync(join(projectDir, 'abc-123.jsonl'), '');
    vi.mocked(query).mockReturnValueOnce(asyncIterableFor([
      { type: 'result', is_error: false, result: '<summary>ok</summary>' },
    ]) as any);

    await summarizeConversation([makeExchange({ cwd: longCwd })], 'abc-123');

    expect((vi.mocked(query).mock.calls[0][0].options as any).resume).toBe('abc-123');
  });

  it('does not retry when the SDK throws a non-resume error', async () => {
    vi.mocked(query).mockImplementationOnce(() => {
      throw new Error('Network unreachable');
    });

    await expect(summarizeConversation([makeExchange()], 'abc-123'))
      .rejects.toThrow(/Network unreachable/);
    expect(vi.mocked(query)).toHaveBeenCalledTimes(1);
  });

  it('does not retry when the SDK yields is_error with a subtype isResumeFailure rejects', async () => {
    // Non-resume subtypes must propagate without firing the fallback.
    vi.mocked(query).mockReturnValueOnce(asyncIterableFor([
      { type: 'result', is_error: true, subtype: 'auth_failed' },
    ]) as any);

    await expect(summarizeConversation([makeExchange()], 'abc-123'))
      .rejects.toBeInstanceOf(SummarizerSdkError);
    expect(vi.mocked(query)).toHaveBeenCalledTimes(1);
  });
});
