import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  announceBackend,
  assertGpuFree,
  callEstimateUsd,
  isApiKeySource,
  learnAgentEnv,
  learnAgentModel,
  LearnStop,
  OLLAMA_PLACEHOLDER_TOKEN,
  resetAnnounceForTest,
  STRIPPED_CREDENTIAL_ENV,
} from '../../src/learn/agent-backend.js';
import { buildAgentQueryOptions, runAgent } from '../../src/learn/agent-runner.js';
import { learnConfig } from '../../src/learn/learn-config.js';
import { buildLearnToolServer } from '../../src/learn/sdk-tools.js';
import { safeRmSync } from '../test-utils.js';

const DUMMY = 'test-not-a-key';
const saved = { ...process.env };

afterEach(() => {
  for (const key of Object.keys(process.env)) if (!(key in saved)) delete process.env[key];
  Object.assign(process.env, saved);
  resetAnnounceForTest();
});

function server() {
  return buildLearnToolServer({ project: 'proj-a', hideExchangeIds: [], allowPropose: false });
}

/** An SDK-shaped stream whose init message reports `apiKeySource`. */
function stream(apiKeySource: string, seen: { results: number }) {
  return (async function* () {
    yield { type: 'system', subtype: 'init', tools: [], apiKeySource };
    seen.results += 1;
    yield {
      type: 'result',
      subtype: 'success',
      is_error: false,
      result: 'answer',
      num_turns: 1,
      total_cost_usd: 0.25,
      usage: { input_tokens: 10, output_tokens: 5 },
    };
  })();
}

const base = {
  prompt: 'find it',
  systemPrompt: 'You are a solver.',
  allowPropose: false,
  maxTurns: 4,
  maxBudgetUsd: 1,
  timeoutMs: 5000,
  model: 'sonnet',
  executable: {},
  processLister: () => [] as Array<{ pid: number; commandLine: string }>,
};

describe('learn backend config', () => {
  beforeEach(() => {
    delete process.env.EPISODIC_MEMORY_LEARN_BACKEND;
  });

  it('defaults to the local ollama backend', () => {
    expect(learnConfig().backend).toBe('ollama');
  });

  it('selects the claude backend only when asked', () => {
    process.env.EPISODIC_MEMORY_LEARN_BACKEND = 'claude';
    expect(learnConfig().backend).toBe('claude');
    process.env.EPISODIC_MEMORY_LEARN_BACKEND = 'api';
    expect(learnConfig().backend).toBe('ollama');
  });

  it('takes the local model from the learn variable, else the shared ollama variable', () => {
    process.env.EPISODIC_MEMORY_OLLAMA_MODEL = 'shared-model';
    expect(learnConfig().ollamaModel).toBe('shared-model');
    process.env.EPISODIC_MEMORY_LEARN_OLLAMA_MODEL = 'learn-model';
    expect(learnConfig().ollamaModel).toBe('learn-model');
  });
});

describe('learnAgentEnv', () => {
  const parent = {
    ANTHROPIC_API_KEY: DUMMY,
    ANTHROPIC_AUTH_TOKEN: DUMMY,
    PATH: '/bin',
    EPISODIC_MEMORY_OLLAMA_URL: 'http://127.0.0.1:11434',
  };

  for (const backend of ['claude', 'ollama'] as const) {
    it(`removes every credential variable from the child env of the ${backend} backend and keeps the parent`, () => {
      const env = learnAgentEnv(parent, backend);
      expect(env.ANTHROPIC_API_KEY).toBeUndefined();
      if (backend === 'claude') expect(env.ANTHROPIC_AUTH_TOKEN).toBeUndefined();
      for (const value of Object.values(env)) expect(value).not.toBe(DUMMY);
      expect(env.PATH).toBe('/bin');
      expect(parent.ANTHROPIC_API_KEY).toBe(DUMMY);
      expect(parent.ANTHROPIC_AUTH_TOKEN).toBe(DUMMY);
    });
  }

  it('names both credential variables', () => {
    expect([...STRIPPED_CREDENTIAL_ENV]).toEqual(['ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN']);
  });

  it('points the ollama child at the local server with a placeholder token', () => {
    const env = learnAgentEnv(parent, 'ollama');
    expect(env.ANTHROPIC_BASE_URL).toBe('http://127.0.0.1:11434');
    expect(env.ANTHROPIC_AUTH_TOKEN).toBe(OLLAMA_PLACEHOLDER_TOKEN);
  });

  it('strips the key from the options that the SDK receives', () => {
    process.env.ANTHROPIC_API_KEY = DUMMY;
    process.env.ANTHROPIC_AUTH_TOKEN = DUMMY;
    const options = buildAgentQueryOptions({
      server: server(),
      allowPropose: false,
      maxTurns: 1,
      maxBudgetUsd: 1,
      model: 'sonnet',
      abortController: new AbortController(),
      systemPrompt: 's',
      backend: 'claude',
    }) as { env: Record<string, string | undefined> };
    expect(options.env.ANTHROPIC_API_KEY).toBeUndefined();
    expect(options.env.ANTHROPIC_AUTH_TOKEN).toBeUndefined();
    expect(process.env.ANTHROPIC_API_KEY).toBe(DUMMY);
  });

  it('sends no SDK USD cap on the ollama backend, where the SDK prices free local tokens at the list price', () => {
    const args = {
      server: server(),
      allowPropose: false,
      maxTurns: 1,
      maxBudgetUsd: 1,
      model: 'qwen3.8:27b',
      abortController: new AbortController(),
      systemPrompt: 's',
    };
    const local = buildAgentQueryOptions({ ...args, backend: 'ollama' }) as Record<string, unknown>;
    expect('maxBudgetUsd' in local).toBe(false);
    const hosted = buildAgentQueryOptions({ ...args, backend: 'claude' }) as Record<string, unknown>;
    expect(hosted.maxBudgetUsd).toBe(1);
  });
});

describe('billing guard', () => {
  it('treats every source except none and oauth as an API key', () => {
    for (const source of ['ANTHROPIC_API_KEY', 'apiKeyHelper', '/login managed key', 'user', 'project', 'org', 'temporary']) {
      expect(isApiKeySource(source), source).toBe(true);
    }
    expect(isApiKeySource('none')).toBe(false);
    expect(isApiKeySource('oauth')).toBe(false);
  });

  for (const backend of ['claude', 'ollama'] as const) {
    it(`stops the ${backend} run when the SDK init reports an API key, before any reply`, async () => {
      process.env.EPISODIC_MEMORY_LEARN_BACKEND = backend;
      process.env.EPISODIC_MEMORY_LEARN_OLLAMA_MODEL = 'qwen-test';
      const seen = { results: 0 };
      await expect(
        runAgent({ ...base, server: server(), queryFn: () => stream('ANTHROPIC_API_KEY', seen) })
      ).rejects.toBeInstanceOf(LearnStop);
      expect(seen.results).toBe(0);
    });
  }

  it('remembers a refusal: a later call starts no subprocess', async () => {
    process.env.EPISODIC_MEMORY_LEARN_BACKEND = 'claude';
    await expect(
      runAgent({ ...base, server: server(), queryFn: () => stream('ANTHROPIC_API_KEY', { results: 0 }) })
    ).rejects.toBeInstanceOf(LearnStop);
    let calls = 0;
    await expect(
      runAgent({ ...base, server: server(), queryFn: () => { calls += 1; return stream('oauth', { results: 0 }); } })
    ).rejects.toBeInstanceOf(LearnStop);
    expect(calls).toBe(0);
  });

  it('reserves $0 for a local call and the per-call cap for a claude call', () => {
    expect(callEstimateUsd(1, 'ollama')).toBe(0);
    expect(callEstimateUsd(1, 'claude')).toBe(1);
  });

  it('runs the claude backend on the subscription login (oauth)', async () => {
    process.env.EPISODIC_MEMORY_LEARN_BACKEND = 'claude';
    const result = await runAgent({ ...base, server: server(), queryFn: () => stream('oauth', { results: 0 }) });
    expect(result.outcome).toBe('graded');
    expect(result.cost.usd).toBe(0.25);
  });

  it('runs the ollama backend on the local model and charges $0', async () => {
    process.env.EPISODIC_MEMORY_LEARN_BACKEND = 'ollama';
    process.env.EPISODIC_MEMORY_LEARN_OLLAMA_MODEL = 'qwen-test';
    const models: unknown[] = [];
    const result = await runAgent({
      ...base,
      server: server(),
      queryFn: params => {
        models.push(params.options.model);
        return stream('none', { results: 0 });
      },
    });
    expect(models).toEqual(['qwen-test']);
    expect(result.outcome).toBe('graded');
    expect(result.cost.usd).toBe(0);
  });

  it('writes the backend, the model and the credential source once', () => {
    const lines: string[] = [];
    announceBackend('ollama', 'qwen-test', 'none', line => lines.push(line));
    announceBackend('ollama', 'qwen-test', 'none', line => lines.push(line));
    expect(lines).toEqual(['episodic-memory learn: backend=ollama model=qwen-test apiKeySource=none\n']);
  });
});

describe('ollama preconditions', () => {
  it('refuses the ollama backend with no local model, before any call', async () => {
    process.env.EPISODIC_MEMORY_LEARN_BACKEND = 'ollama';
    delete process.env.EPISODIC_MEMORY_LEARN_OLLAMA_MODEL;
    process.env.EPISODIC_MEMORY_OLLAMA_MODEL = '';
    let calls = 0;
    await expect(
      runAgent({ ...base, server: server(), queryFn: () => { calls += 1; return stream('none', { results: 0 }); } })
    ).rejects.toBeInstanceOf(LearnStop);
    expect(calls).toBe(0);
    expect(() => learnAgentModel('ollama', '', 'sonnet')).toThrow(LearnStop);
    expect(learnAgentModel('claude', '', 'sonnet')).toBe('sonnet');
  });

  it('sends no local model call while the fleet GPU is reserved', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'em-gpu-res-'));
    try {
      const file = path.join(dir, 'reservation.json');
      fs.writeFileSync(file, JSON.stringify({ holder: 'bench' }));
      process.env.FLEET_GPU_RESERVATION = file;
      process.env.EPISODIC_MEMORY_LEARN_BACKEND = 'ollama';
      process.env.EPISODIC_MEMORY_LEARN_OLLAMA_MODEL = 'qwen-test';
      let calls = 0;
      await expect(
        runAgent({ ...base, server: server(), queryFn: () => { calls += 1; return stream('none', { results: 0 }); } })
      ).rejects.toThrow(/reserved by bench/);
      expect(calls).toBe(0);
      expect(() => assertGpuFree('claude', () => 'held')).not.toThrow();
    } finally {
      safeRmSync(dir);
    }
  });
});
