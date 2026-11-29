import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { Database } from '../../src/sqlite.js';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  solveTask,
  solveMany,
  CallBudget,
  BudgetExhausted,
  type SolveDeps,
} from '../../src/learn/solver.js';
import { openKnowledgeStore, type KnowledgeStore } from '../../src/learn/knowledge-store.js';
import { insertKnowledgeEntry, activate, createSnapshot } from '../../src/learn/knowledge-db.js';
import { openLearningDb } from '../../src/learn/learning-store.js';
import { insertTask, listAttempts, createRun } from '../../src/learn/learning-db.js';
import type { LearningTask } from '../../src/learn/learning-db.js';
import type {
  AttemptOutcome,
  Cost,
  LearnDbs,
  NewKnowledgeEntry,
  TaskTruth,
  TraceStep,
} from '../../src/learn/types.js';
import { safeRmSync, suppressConsole } from '../test-utils.js';
import { getArchiveDir } from '../../src/paths.js';

suppressConsole();

const HEX = 'c'.repeat(32);
const ARCHIVE = '/archive/proj-a/s1.jsonl';

function truth(over: Partial<TaskTruth> = {}): TaskTruth {
  return {
    exchanges: [
      {
        id: HEX,
        path: ARCHIVE,
        lineStart: 3,
        lineEnd: 9,
        sessionId: 's1',
      },
    ],
    sessionDateRange: ['2026-03-04', '2026-03-04'],
    project: 'proj-a',
    assistantMessage: 'We settled on sqlite for the cache.',
    ...over,
  };
}

function nk(over: Partial<NewKnowledgeEntry> = {}): NewKnowledgeEntry {
  return {
    kind: 'instruction',
    project: 'proj-a',
    slug: 'search-first',
    title: 'Search first',
    description: 'Search before reading',
    body: `mode text for release notes [#${HEX}]`,
    scope: 'proj-a release work',
    confidence: 'medium',
    trust: 'unverified',
    sources: [],
    status: 'candidate',
    runId: 'run-1',
    ...over,
  };
}

interface RunAgentCall {
  prompt: string;
  systemPrompt: string;
  allowPropose: boolean;
  model: string;
  server: unknown;
}

function fakeAgent(answer: string, over: Partial<{
  outcome: AttemptOutcome;
  trace: TraceStep[];
  cost: Cost;
  toolsSeen: string[];
}> = {}) {
  const calls: RunAgentCall[] = [];
  const fn = async (options: any) => {
    calls.push({
      prompt: options.prompt,
      systemPrompt: options.systemPrompt,
      allowPropose: options.allowPropose,
      model: options.model,
      server: options.server,
    });
    return {
      text: answer,
      trace: over.trace ?? [
        { tool: 'mcp__episodic-learn__search', args: { query: 'cache' }, resultAddress: null, resultChars: 42 },
        { tool: 'mcp__episodic-learn__read', args: { path: ARCHIVE }, resultAddress: null, resultChars: 64, ok: true },
      ],
      cost: over.cost ?? { turns: 3, inputTokens: 10, outputTokens: 5, usd: 0.01 },
      outcome: over.outcome ?? 'graded',
      toolsSeen: over.toolsSeen ?? [],
    };
  };
  return { fn, calls };
}

describe('solveTask', () => {
  let configDir: string;
  let learning: Database;
  let store: KnowledgeStore;
  let dbs: LearnDbs;
  let index: Database;
  let activeId: string;
  const pids = { added: [] as number[], removed: [] as number[], add(p: number) { this.added.push(p); }, remove(p: number) { this.removed.push(p); } };

  beforeEach(async () => {
    configDir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'em-solver-')));
    process.env.EPISODIC_MEMORY_CONFIG_DIR = configDir;
    learning = openLearningDb({ path: path.join(configDir, 'learning.sqlite') });
    index = new Database(':memory:');
    store = openKnowledgeStore({ dbPath: path.join(configDir, 'knowledge.db') });

    const id = await insertKnowledgeEntry(store, nk());
    await activate(store, id, null, 'verified');
    activeId = id;

    dbs = { store, learning, index };
    createRun(learning, { phase: 'improve', seed: 7, budget: {} });
  });

  afterEach(() => {
    try {
      store.close();
    } finally {
      try {
        learning.close();
      } finally {
        index.close();
        delete process.env.EPISODIC_MEMORY_CONFIG_DIR;
        safeRmSync(configDir);
      }
    }
  });

  async function task(over: Partial<Omit<LearningTask, 'id'>> = {}): Promise<LearningTask> {
    const runId = 'run-test';
    const id = insertTask(learning, {
      runId,
      kind: 'locate',
      tier: 2,
      split: 'train',
      project: 'proj-a',
      prompt: 'Where was the cache decision made?',
      truth: truth(),
      status: 'ok',
      ...over,
    });
    return { id, runId, kind: 'locate', tier: 2, split: 'train', project: 'proj-a', prompt: 'Where was the cache decision made?', truth: truth(), status: 'ok', ...over } as LearningTask;
  }

  function deps(over: Partial<SolveDeps> = {}): SolveDeps {
    return {
      model: 'sonnet',
      pids,
      ...over,
    };
  }

  it('stores a graded attempt with a grade and a trace holding addresses and no result text', async () => {
    const t = await task();
    const snapshotId = await createSnapshot(learning, t.runId, [activeId]);
    const agent = fakeAgent(`path: ${ARCHIVE}\nlines: 4-8\nproject: proj-a`);

    const attempt = await solveTask(dbs, t, {
      snapshotId,
      runId: t.runId,
      role: 'solve',
      runAgent: agent.fn as any,
      ...deps(),
    });

    expect(attempt.outcome).toBe('graded');
    expect(attempt.passed).toBe(true);
    expect(attempt.score).toBe(1);
    expect(attempt.taskId).toBe(t.id);
    expect(attempt.snapshotId).toBe(snapshotId);
    expect(attempt.trace[0].tool).toBe('mcp__episodic-learn__search');
    expect(attempt.trace[0].resultAddress).toBeNull();
    expect(JSON.stringify(attempt.trace)).not.toContain('We settled on sqlite');

    const stored = listAttempts(learning, { runId: t.runId });
    expect(stored).toHaveLength(1);
    expect(stored[0].passed).toBe(true);
  });

  it('builds the server with the task source exchanges hidden', async () => {
    const t = await task();
    const snapshotId = await createSnapshot(learning, t.runId, [activeId]);
    const agent = fakeAgent(`path: ${ARCHIVE}\nlines: 4-8\nproject: proj-a`);

    await solveTask(dbs, t, {
      snapshotId,
      runId: t.runId,
      role: 'solve',
      runAgent: agent.fn as any,
      ...deps(),
    });

    const server = agent.calls[0].server as any;
    const instance = server.instance as unknown as {
      _registeredTools: Record<string, { handler: (a: any, e: any) => Promise<any> }>;
    };
    // The digest handler must refuse to expand the task's own source id.
    const result = await instance._registeredTools.digest.handler(
      { expand: HEX },
      {}
    );
    const text = result.content.map((p: any) => p.text).join('\n');
    expect(text).not.toContain(ARCHIVE);
  });

  it('runs without propose_entry', async () => {
    const t = await task();
    const snapshotId = await createSnapshot(learning, t.runId, [activeId]);
    const agent = fakeAgent(`path: ${ARCHIVE}\nlines: 4-8\nproject: proj-a`);
    await solveTask(dbs, t, {
      snapshotId,
      runId: t.runId,
      role: 'solve',
      runAgent: agent.fn as any,
      ...deps(),
    });
    expect(agent.calls[0].allowPropose).toBe(false);
    const server = agent.calls[0].server as any;
    expect(Object.keys(server.instance._registeredTools)).not.toContain('propose_entry');
  });

  it('puts the active instruction in the system prompt', async () => {
    const t = await task();
    const snapshotId = await createSnapshot(learning, t.runId, [activeId]);
    const agent = fakeAgent(`path: ${ARCHIVE}\nlines: 4-8\nproject: proj-a`);
    await solveTask(dbs, t, {
      snapshotId,
      runId: t.runId,
      role: 'solve',
      runAgent: agent.fn as any,
      ...deps(),
    });
    expect(agent.calls[0].systemPrompt).toContain('mode text for release notes');
    expect(agent.calls[0].prompt).toContain('Where was the cache decision made?');
  });

  it('grades a when task through the same path', async () => {    const t = await task({ kind: 'when', prompt: 'When was the cache decided?' });
    const snapshotId = await createSnapshot(learning, t.runId, [activeId]);
    const agent = fakeAgent('date: 2026-03-04\nproject: proj-a');
    const attempt = await solveTask(dbs, t, {
      snapshotId,
      runId: t.runId,
      role: 'solve',
      runAgent: agent.fn as any,
      ...deps(),
    });
    expect(attempt.passed).toBe(true);
  });

  it('grades a recall task through the injected judge', async () => {
    const t = await task({ kind: 'recall', prompt: 'Where, and what was decided?' });
    const snapshotId = await createSnapshot(learning, t.runId, [activeId]);
    const agent = fakeAgent(`path: ${ARCHIVE}\nlines: 4-8\nproject: proj-a\noutcome: We settled on sqlite.`);
    const attempt = await solveTask(dbs, t, {
      snapshotId,
      runId: t.runId,
      role: 'solve',
      runAgent: agent.fn as any,
      judge: async () => '<score>0.9</score>',
      ...deps(),
    });
    expect(attempt.passed).toBe(true);
  });

  for (const outcome of ['aborted', 'killed', 'error'] as AttemptOutcome[]) {
    it(`stores ${outcome} as a failed attempt with that outcome`, async () => {
      const t = await task();
      const snapshotId = await createSnapshot(learning, t.runId, [activeId]);
      const agent = fakeAgent('Agent run failed: something broke', { outcome });

      const attempt = await solveTask(dbs, t, {
        snapshotId,
        runId: t.runId,
        role: 'solve',
        runAgent: agent.fn as any,
        ...deps(),
      });

      expect(attempt.outcome).toBe(outcome);
      expect(attempt.passed).toBe(false);
      expect(attempt.score).toBe(0);
      expect(attempt.answer).toContain('something broke');
    });
  }

  it('still stores an attempt when the agent throws', async () => {
    const t = await task();
    const snapshotId = await createSnapshot(learning, t.runId, [activeId]);
    const attempt = await solveTask(dbs, t, {
      snapshotId,
      runId: t.runId,
      role: 'solve',
      runAgent: (async () => {
        throw new Error('spawn failed');
      }) as any,
      ...deps(),
    });
    expect(attempt.outcome).toBe('error');
    expect(attempt.answer).toContain('spawn failed');
  });

  it('registers and releases the subprocess pids it saw', async () => {
    const t = await task();
    const snapshotId = await createSnapshot(learning, t.runId, [activeId]);
    let registry: any;
    const agent = fakeAgent(`path: ${ARCHIVE}\nlines: 4-8\nproject: proj-a`);
    await solveTask(dbs, t, {
      snapshotId,
      runId: t.runId,
      role: 'solve',
      runAgent: (async (options: any) => {
        registry = options.pids;
        return agent.fn(options);
      }) as any,
      ...deps(),
    });
    expect(registry).toBe(pids);
  });

  it('asks once, with no tools, for the final answer when the agent reaches its turn cap', async () => {
    const t = await task();
    const snapshotId = await createSnapshot(learning, t.runId, [activeId]);
    const calls: any[] = [];
    const answer = `path: ${ARCHIVE}\nlines: 4-8\nproject: proj-a`;
    const attempt = await solveTask(dbs, t, {
      snapshotId,
      runId: t.runId,
      role: 'solve',
      runAgent: (async (options: any) => {
        calls.push(options);
        if (calls.length === 1) {
          return {
            text: 'Agent run failed: Reached maximum number of turns (8)',
            trace: [
              { tool: 'mcp__episodic-learn__search', args: {}, resultAddress: null, resultChars: 9 },
              { tool: 'mcp__episodic-learn__read', args: { path: ARCHIVE }, resultAddress: null, resultChars: 9, ok: true },
            ],
            cost: { turns: 8, inputTokens: 100, outputTokens: 10, usd: 0 },
            outcome: 'error',
            toolsSeen: [],
            turnCapReached: true,
            evidence: 'EVIDENCE-LINE',
          };
        }
        return { text: answer, trace: [], cost: { turns: 1, inputTokens: 20, outputTokens: 5, usd: 0 }, outcome: 'graded', toolsSeen: [] };
      }) as any,
      ...deps(),
    });
    expect(calls).toHaveLength(2);
    expect(calls[1].noTools).toBe(true);
    expect(calls[1].maxTurns).toBe(1);
    expect(calls[1].prompt).toContain(t.prompt);
    expect(calls[1].prompt).toContain('EVIDENCE-LINE');
    expect(attempt.outcome).toBe('graded');
    expect(attempt.answer).toBe(answer);
    expect(attempt.cost.turns).toBe(9);
    expect(calls[1].prompt).toContain(`- ${ARCHIVE}`);
    expect(attempt.trace).toHaveLength(2);
  });

  it('sends no final call when the agent fails for another reason', async () => {
    const t = await task();
    const snapshotId = await createSnapshot(learning, t.runId, [activeId]);
    let n = 0;
    const attempt = await solveTask(dbs, t, {
      snapshotId,
      runId: t.runId,
      role: 'solve',
      runAgent: (async () => {
        n++;
        return { text: 'Agent run failed: boom', trace: [], cost: { turns: 1, inputTokens: 1, outputTokens: 1, usd: 0 }, outcome: 'error', toolsSeen: [] };
      }) as any,
      ...deps(),
    });
    expect(n).toBe(1);
    expect(attempt.outcome).toBe('error');
  });

  it('takes the solver turn cap from EPISODIC_MEMORY_LEARN_SOLVER_MAX_TURNS when the caller gives none', async () => {
    const t = await task();
    const snapshotId = await createSnapshot(learning, t.runId, [activeId]);
    const agent = fakeAgent(`path: ${ARCHIVE}\nlines: 4-8\nproject: proj-a`);
    const prior = process.env.EPISODIC_MEMORY_LEARN_SOLVER_MAX_TURNS;
    process.env.EPISODIC_MEMORY_LEARN_SOLVER_MAX_TURNS = '5';
    let maxTurns: number | undefined;
    try {
      await solveTask(dbs, t, {
        snapshotId,
        runId: t.runId,
        role: 'solve',
        runAgent: (async (options: any) => {
          maxTurns = options.maxTurns;
          return agent.fn(options);
        }) as any,
        ...deps(),
      });
    } finally {
      if (prior === undefined) delete process.env.EPISODIC_MEMORY_LEARN_SOLVER_MAX_TURNS;
      else process.env.EPISODIC_MEMORY_LEARN_SOLVER_MAX_TURNS = prior;
    }
    expect(maxTurns).toBe(5);
  });

  /**
   * A scripted model that searches on every one of its turns through the real tool server, then answers.
   * `readOnTurn` adds one read of `readPath` on that turn, through the real `read` handler. The trace step
   * records whether the read succeeded, as the runner does. The fake follows the turn the runner reports
   * through `onTurn`, as the SDK stream would.
   */
  function searchingModel(answer: string, opts: { readOnTurn?: number; readPath?: string } = {}) {
    const searchResults: Array<{ turn: number; isError: boolean; text: string }> = [];
    const calls: any[] = [];
    const fn = async (options: any) => {
      calls.push(options);
      const instance = options.server.instance as {
        _registeredTools: Record<string, { handler: (a: any, extra: any) => Promise<any> }>;
      };
      const trace: TraceStep[] = [];
      for (let turn = 1; turn <= options.maxTurns; turn++) {
        options.onTurn?.(turn);
        if (turn === opts.readOnTurn) {
          const read = await instance._registeredTools.read.handler({ path: opts.readPath }, {});
          trace.push({ tool: 'mcp__episodic-learn__read', args: { path: opts.readPath }, resultAddress: null, resultChars: 50, ok: read.isError !== true });
          continue;
        }
        const result = await instance._registeredTools.search.handler({ query: 'cache decision' }, {});
        searchResults.push({ turn, isError: result.isError === true, text: result.content[0].text });
        trace.push({ tool: 'mcp__episodic-learn__search', args: { query: 'cache decision' }, resultAddress: null, resultChars: 10 });
      }
      return { text: answer, trace, cost: { turns: options.maxTurns, inputTokens: 1, outputTokens: 1, usd: 0 }, outcome: 'graded', toolsSeen: [] };
    };
    return { fn, calls, searchResults };
  }

  it('refuses a search after the search turns (maxTurns - 3) with a message that says to read', async () => {
    const t = await task();
    const snapshotId = await createSnapshot(learning, t.runId, [activeId]);
    const model = searchingModel(`path: ${ARCHIVE}\nlines: 4-8`);
    await solveTask(dbs, t, { snapshotId, runId: t.runId, role: 'solve', runAgent: model.fn as any, ...deps() });

    expect(model.calls[0].maxTurns).toBe(8);
    expect(model.searchResults.filter(r => r.turn <= 5).every(r => !r.isError)).toBe(true);
    const late = model.searchResults.filter(r => r.turn > 5);
    expect(late).toHaveLength(3);
    for (const r of late) {
      expect(r.isError).toBe(true);
      expect(r.text).toMatch(/read/i);
    }
  });

  it('takes the read turns from EPISODIC_MEMORY_LEARN_SOLVER_READ_TURNS', async () => {
    process.env.EPISODIC_MEMORY_LEARN_SOLVER_READ_TURNS = '2';
    try {
      const t = await task();
      const snapshotId = await createSnapshot(learning, t.runId, [activeId]);
      const model = searchingModel(`path: ${ARCHIVE}\nlines: 4-8`);
      await solveTask(dbs, t, { snapshotId, runId: t.runId, role: 'solve', runAgent: model.fn as any, ...deps() });
      expect(model.searchResults.filter(r => r.isError).map(r => r.turn)).toEqual([7, 8]);
      expect(model.calls[0].readHintTurn).toBe(6);
    } finally {
      delete process.env.EPISODIC_MEMORY_LEARN_SOLVER_READ_TURNS;
    }
  });

  it('fails a locate answer that cites a path no read call opened, even when the path is right', async () => {
    const t = await task();
    const snapshotId = await createSnapshot(learning, t.runId, [activeId]);
    const model = searchingModel(`path: ${ARCHIVE}\nlines: 4-8\nproject: proj-a`);
    const attempt = await solveTask(dbs, t, { snapshotId, runId: t.runId, role: 'solve', runAgent: model.fn as any, ...deps() });
    expect(attempt.outcome).toBe('graded');
    expect(attempt.passed).toBe(false);
    expect(attempt.score).toBe(0);
  });

  /** A conversation file inside the archive, so the real `read` handler returns its content. */
  function archivedFile(): string {
    const file = path.join(getArchiveDir(), 'proj-a', 's1.jsonl');
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const line = JSON.stringify({ type: 'user', uuid: 'u1', timestamp: '2026-03-04T10:00:00.000Z', message: { role: 'user', content: 'Where does the cache go?' } });
    fs.writeFileSync(file, `${line}\n`, 'utf-8');
    return file;
  }

  it('fails an answer that cites a path whose read was refused (outside the archive)', async () => {
    const t = await task();
    const snapshotId = await createSnapshot(learning, t.runId, [activeId]);
    const model = searchingModel(`path: ${ARCHIVE}\nlines: 4-8\nproject: proj-a`, { readOnTurn: 6, readPath: ARCHIVE });
    const attempt = await solveTask(dbs, t, { snapshotId, runId: t.runId, role: 'solve', runAgent: model.fn as any, ...deps() });
    expect(attempt.trace.find(step => step.tool.endsWith('__read'))?.ok).toBe(false);
    expect(attempt.outcome).toBe('graded');
    expect(attempt.passed).toBe(false);
    expect(attempt.score).toBe(0);
  });

  it('grades a locate answer that cites a path a read call opened', async () => {
    const file = archivedFile();
    const t = await task({ truth: truth({ exchanges: [{ id: HEX, path: file, lineStart: 1, lineEnd: 1, sessionId: 's1' }] }) });
    const snapshotId = await createSnapshot(learning, t.runId, [activeId]);
    const model = searchingModel(`path: ${file}\nlines: 1-1\nproject: proj-a`, { readOnTurn: 6, readPath: file });
    const attempt = await solveTask(dbs, t, { snapshotId, runId: t.runId, role: 'solve', runAgent: model.fn as any, ...deps() });
    expect(attempt.passed).toBe(true);
    expect(attempt.score).toBe(1);
  });
});

describe('CallBudget', () => {
  it('counts up to its cap and then throws BudgetExhausted', () => {
    const budget = new CallBudget(2);
    budget.spend();
    budget.spend();
    expect(() => budget.spend()).toThrow(BudgetExhausted);
  });

  it('starts with nothing spent', () => {
    const budget = new CallBudget(5);
    expect(budget.used).toBe(0);
    expect(budget.remaining()).toBe(5);
  });

  it('refuses the next call once the USD cap is reached', () => {
    const budget = new CallBudget(100, 1);
    budget.spend();
    budget.charge(0.5);
    budget.spend();
    budget.charge(0.5);
    expect(budget.usedUsd).toBe(1);
    expect(budget.exhausted()).toBe(true);
    expect(() => budget.spend()).toThrow(BudgetExhausted);
    expect(budget.used).toBe(2);
  });

  it('has no USD cap when none is given', () => {
    const budget = new CallBudget(3);
    budget.spend();
    budget.charge(1000);
    expect(budget.exhausted()).toBe(false);
    expect(() => budget.spend()).not.toThrow();
  });

  it('refuses a call whose cost estimate would pass the USD cap, before the call is sent', () => {
    const budget = new CallBudget(100, 5);
    budget.spend(1);
    budget.charge(4.5, 1);
    // $4.50 spent: a call that may cost up to $1 would pass the $5 cap.
    expect(() => budget.spend(1)).toThrow(BudgetExhausted);
    expect(budget.used).toBe(1);
    expect(() => budget.spend(0.5)).not.toThrow();
  });

  it('counts the estimates of calls still running against the USD cap', () => {
    const budget = new CallBudget(100, 2);
    budget.spend(1);
    budget.spend(1);
    expect(budget.exhausted()).toBe(true);
    expect(() => budget.spend(1)).toThrow(BudgetExhausted);
    budget.charge(0.25, 1);
    budget.charge(0.25, 1);
    expect(budget.usedUsd).toBe(0.5);
    expect(() => budget.spend(1)).not.toThrow();
  });

  it('is exhausted at the call cap too', () => {
    const budget = new CallBudget(1, 5);
    budget.spend();
    expect(budget.exhausted()).toBe(true);
  });
});

describe('solveMany', () => {
  let configDir: string;
  let learning: Database;
  let store: KnowledgeStore;
  let dbs: LearnDbs;
  let index: Database;

  beforeEach(() => {
    configDir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'em-solve-many-')));
    process.env.EPISODIC_MEMORY_CONFIG_DIR = configDir;
    learning = openLearningDb({ path: path.join(configDir, 'learning.sqlite') });
    index = new Database(':memory:');
    store = openKnowledgeStore({ dbPath: path.join(configDir, 'knowledge.db') });
    dbs = { store, learning, index };
    createRun(learning, { phase: 'improve', seed: 7, budget: {} });
  });

  afterEach(() => {
    try {
      store.close();
    } finally {
      try {
        learning.close();
      } finally {
        index.close();
        delete process.env.EPISODIC_MEMORY_CONFIG_DIR;
        safeRmSync(configDir);
      }
    }
  });

  function tasks(count: number): LearningTask[] {
    const out: LearningTask[] = [];
    for (let i = 0; i < count; i++) {
      const id = insertTask(learning, {
        runId: 'run-many',
        kind: 'locate',
        tier: 2,
        split: 'train',
        project: 'proj-a',
        prompt: `Question ${i}?`,
        truth: truth(),
        status: 'ok',
      });
      out.push({
        id,
        runId: 'run-many',
        kind: 'locate',
        tier: 2,
        split: 'train',
        project: 'proj-a',
        prompt: `Question ${i}?`,
        truth: truth(),
        status: 'ok',
      });
    }
    return out;
  }

  it('stops at the call cap with BudgetExhausted and keeps what it solved', async () => {
    const snapshotId = await createSnapshot(learning, 'run-many', []);
    const agent = fakeAgent(`path: ${ARCHIVE}\nlines: 4-8\nproject: proj-a`);
    const budget = new CallBudget(2);

    await expect(
      solveMany(dbs, tasks(4), {
        snapshotId,
        runId: 'run-many',
        role: 'solve',
        runAgent: agent.fn as any,
        model: 'sonnet',
        pids,
        budget,
      })
    ).rejects.toThrow(BudgetExhausted);

    expect(budget.used).toBe(2);
    expect(listAttempts(learning, { runId: 'run-many' }).length).toBeLessThanOrEqual(2);
  });

  it('charges each reply and stops at the USD cap', async () => {
    const snapshotId = await createSnapshot(learning, 'run-many', []);
    const agent = fakeAgent(`path: ${ARCHIVE}\nlines: 4-8\nproject: proj-a`, {
      cost: { turns: 1, inputTokens: 1, outputTokens: 1, usd: 0.5 },
    });
    const budget = new CallBudget(100, 1);
    // Each call may cost up to its $0.50 SDK cap, so two calls fit a $1 budget and a third is refused.
    const options = {
      snapshotId, runId: 'run-many', role: 'solve' as const, runAgent: agent.fn as any, model: 'sonnet', pids, budget,
      maxBudgetUsd: 0.5,
    };
    const [a, b, c] = tasks(3);

    await solveTask(dbs, a, options);
    await solveTask(dbs, b, options);
    await expect(solveTask(dbs, c, options)).rejects.toThrow(BudgetExhausted);
    expect(budget.used).toBe(2);
    expect(budget.usedUsd).toBe(1);
  });

  it('charges the per-call SDK cap when a reply carries no cost', async () => {
    const snapshotId = await createSnapshot(learning, 'run-many', []);
    const agent = fakeAgent('no answer', { cost: { turns: 0, inputTokens: 0, outputTokens: 0, usd: null } });
    const budget = new CallBudget(100, 5);
    await solveTask(dbs, tasks(1)[0], {
      snapshotId, runId: 'run-many', role: 'solve', runAgent: agent.fn as any, model: 'sonnet', pids, budget, maxBudgetUsd: 2,
    });
    expect(budget.usedUsd).toBe(2);
  });

  const pids = { add() {}, remove() {} };

  it('runs every task when the budget allows it', async () => {
    const snapshotId = await createSnapshot(learning, 'run-many', []);
    const agent = fakeAgent(`path: ${ARCHIVE}\nlines: 4-8\nproject: proj-a`);
    const budget = new CallBudget(10);

    const attempts = await solveMany(dbs, tasks(3), {
      snapshotId,
      runId: 'run-many',
      role: 'solve',
      runAgent: agent.fn as any,
      model: 'sonnet',
      pids,
      budget,
    });

    expect(attempts).toHaveLength(3);
    expect(budget.used).toBe(3);
    expect(agent.calls).toHaveLength(3);
  });

  it('sends no call once spent plus the in-flight estimates could pass the USD cap, with parallel calls', async () => {
    process.env.EPISODIC_MEMORY_LEARN_CONCURRENCY = '3';
    try {
      const snapshotId = await createSnapshot(learning, 'run-many', []);
      let sent = 0;
      const agent = async () => {
        sent += 1;
        await new Promise(resolve => setTimeout(resolve, 10));
        return {
          text: `path: ${ARCHIVE}
lines: 4-8
project: proj-a`,
          trace: [],
          cost: { turns: 1, inputTokens: 1, outputTokens: 1, usd: 0.9 },
          outcome: 'graded' as AttemptOutcome,
          toolsSeen: [],
        };
      };
      const budget = new CallBudget(100, 5);
      await expect(
        solveMany(dbs, tasks(12), {
          snapshotId, runId: 'run-many', role: 'solve', runAgent: agent as any, model: 'sonnet', pids, budget, maxBudgetUsd: 1,
        })
      ).rejects.toThrow(BudgetExhausted);
      const spent = listAttempts(learning, { runId: 'run-many' }).reduce((sum, a) => sum + (a.cost.usd ?? 0), 0);
      expect(spent).toBeLessThanOrEqual(5);
      expect(budget.usedUsd).toBeLessThanOrEqual(5);
      // Each call may cost up to $1, so at most 5 calls can be sent under a $5 cap.
      expect(sent).toBeLessThanOrEqual(5);
    } finally {
      delete process.env.EPISODIC_MEMORY_LEARN_CONCURRENCY;
    }
  });

  it('charges the per-call cap when the agent throws, so a failed call cannot free the budget', async () => {
    const snapshotId = await createSnapshot(learning, 'run-many', []);
    const budget = new CallBudget(100, 5);
    const agent = async () => {
      throw new Error('subprocess died');
    };
    await solveTask(dbs, tasks(1)[0], {
      snapshotId, runId: 'run-many', role: 'solve', runAgent: agent as any, model: 'sonnet', pids, budget, maxBudgetUsd: 1,
    });
    expect(budget.usedUsd).toBe(1);
  });

  it('never exceeds the global semaphore limit', async () => {
    process.env.EPISODIC_MEMORY_LEARN_CONCURRENCY = '2';
    try {
      const snapshotId = await createSnapshot(learning, 'run-many', []);
      let running = 0;
      let peak = 0;
      const agent = {
        async runAgent(options: any) {
          running += 1;
          peak = Math.max(peak, running);
          await new Promise(resolve => setTimeout(resolve, 15));
          running -= 1;
          return {
            text: `path: ${ARCHIVE}\nlines: 4-8\nproject: proj-a`,
            trace: [],
            cost: { turns: 1, inputTokens: 0, outputTokens: 0, usd: null },
            outcome: 'graded' as AttemptOutcome,
            toolsSeen: [],
          };
        },
      };

      await solveMany(dbs, tasks(5), {
        snapshotId,
        runId: 'run-many',
        role: 'solve',
        runAgent: agent.runAgent as any,
        model: 'sonnet',
        pids,
        budget: new CallBudget(10),
      });

      expect(peak).toBe(2);
    } finally {
      delete process.env.EPISODIC_MEMORY_LEARN_CONCURRENCY;
    }
  });
});
