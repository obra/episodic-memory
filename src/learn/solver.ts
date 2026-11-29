/**
 * The solver: answer one task with the knowledge a snapshot held.
 *
 * `solveTask` is the unit both the evaluation harness and the learner loops use.
 * Its three jobs, in order:
 *
 * 1. Build the in-process `episodic-learn` server with the task's source
 *    exchange ids hidden, so neither a search result nor a digest line can hand
 *    the solver the address it is being asked to find (spec §4.4 leak rule).
 * 2. Run the agent under the one global subprocess semaphore, inside the caller's
 *    call budget, and grade the answer with Task 4's graders.
 * 3. Store the attempt — always, including the failures: an `aborted`, `killed`
 *    or `error` attempt is evidence that the run was cut short, and the learner
 *    excludes those from diagnosis rather than scoring them as solver failures.
 *
 * The system prompt is built from the snapshot, not from the store's live view:
 * a snapshot is `K^(t)`, and a solver that saw an entry added between snapshots
 * would make the before/after comparison meaningless.
 */

import { gradeLocate, gradeMulti, gradeRecall, gradeWhen, namesSameFile, parseSolverAnswer } from './grade.js';
import { getEntry, getSnapshot } from './knowledge-db.js';
import { insertAttempt, type LearningTask } from './learning-db.js';
import { globalAgentSemaphore } from './semaphore.js';
import { learnConfig } from './learn-config.js';
import type {
  AttemptOutcome,
  AttemptRow,
  Cost,
  KnowledgeEntry,
  LearnDbs,
  TraceStep,
} from './types.js';
import { buildLearnToolServer } from './sdk-tools.js';
import { runAgent, type PidRegistry } from './agent-runner.js';
import { callEstimateUsd, LearnStop } from './agent-backend.js';
import { solverSystemPrompt } from './prompts.js';

/**
 * Where a run records the PIDs it owns.
 *
 * The learn lock supplies the real registry (`pidFileRegistry` in `learn-lock.ts`).
 * It also writes `.learn.pids`, so the SessionStart orphan reaper leaves the subprocesses
 * of a live run alone. The solver re-exports the type because it is the first consumer.
 */
export type { PidRegistry };

/** The call budget or the USD budget is spent: the run stops and keeps everything validated so far. */
export class BudgetExhausted extends Error {
  constructor(public readonly max: number, usd?: { used: number; max: number }) {
    super(
      usd
        ? `USD budget exhausted: $${usd.used.toFixed(2)} spent of a $${usd.max} cap.`
        : `Call budget exhausted after ${max} subprocess calls.`
    );
    this.name = 'BudgetExhausted';
  }
}

/**
 * A shared counter of subprocess calls and their USD cost across a whole run.
 *
 * Not a semaphore: this bounds total spend, while the semaphore bounds
 * concurrency. A run needs both — one task at a time still costs a call each.
 *
 * `spend(estimateUsd)` refuses a call BEFORE it is sent when the call cap is reached, or when the USD
 * spent, plus the estimates of the calls still running, plus this call's estimate would pass the USD cap.
 * The estimate is the most the call can cost: the per-call SDK cap `maxBudgetUsd`. `spend` reserves the
 * estimate. `charge(actual, estimate)` releases the reservation and adds the actual cost. Concurrent
 * calls therefore cannot pass the cap together.
 */
export class CallBudget {
  used = 0;
  usedUsd = 0;
  /** The estimates of the calls that `spend` admitted and `charge` has not settled yet. */
  reservedUsd = 0;

  constructor(
    public readonly max: number,
    public readonly maxUsd: number = Number.POSITIVE_INFINITY
  ) {}

  /**
   * Take one call and reserve its estimated maximum cost.
   * Throws `BudgetExhausted` when the call cap is reached, or when the call could pass the USD cap.
   */
  spend(estimateUsd = 0): void {
    const estimate = Number.isFinite(estimateUsd) && estimateUsd > 0 ? estimateUsd : 0;
    const committed = this.usedUsd + this.reservedUsd;
    if (committed >= this.maxUsd || committed + estimate > this.maxUsd) {
      throw new BudgetExhausted(this.max, { used: this.usedUsd, max: this.maxUsd });
    }
    if (this.used >= this.max) throw new BudgetExhausted(this.max);
    this.used += 1;
    this.reservedUsd += estimate;
  }

  /** Settle one call: release its reserved estimate and add its actual USD cost. */
  charge(usd: number, reservedUsd = 0): void {
    if (Number.isFinite(reservedUsd) && reservedUsd > 0) {
      this.reservedUsd = Math.max(0, this.reservedUsd - reservedUsd);
    }
    if (Number.isFinite(usd) && usd > 0) this.usedUsd += usd;
  }

  /** True when the next `spend` would throw. */
  exhausted(): boolean {
    return this.used >= this.max || this.usedUsd + this.reservedUsd >= this.maxUsd;
  }

  remaining(): number {
    return Math.max(0, this.max - this.used);
  }
}

/**
 * The USD to charge for one finished agent call.
 *
 * A reply with no cost (for example a timeout before the final result) may still have spent money. The
 * function then returns the per-call SDK cap, so the USD budget errs on the side of stopping.
 */
export function callCostUsd(cost: { usd: number | null } | undefined, perCallCapUsd: number): number {
  return typeof cost?.usd === 'number' ? cost.usd : perCallCapUsd;
}

/** What `solveTask` needs beyond the task itself. */
export interface SolveOptions {
  snapshotId: number;
  runId: string;
  role: 'solve' | 'validate' | 'merge-check';
  /** Model for the solver subprocess. */
  model: string;
  pids: PidRegistry;
  /** Test seam: defaults to `runAgent`. */
  runAgent?: typeof runAgent;
  /** Judge for `recall`. Defaults to `callLearnModel`. */
  judge?: (prompt: string) => Promise<string>;
  maxTurns?: number;
  maxBudgetUsd?: number;
  timeoutMs?: number;
  /** A budget to spend one call from, when the caller keeps one. */
  budget?: CallBudget;
}

/** The instruction entries and skills index a snapshot renders into a prompt. */
export async function promptInputsForSnapshot(
  dbs: LearnDbs,
  snapshotId: number
): Promise<{ instructions: KnowledgeEntry[]; skillsIndex: string }> {
  const names = getSnapshot(dbs.learning, snapshotId);
  const entries: KnowledgeEntry[] = [];

  for (const name of names) {
    // A snapshot is a set of names; an entry retired since then is still what
    // the solver of that snapshot should see, so only a missing row is dropped.
    const entry = await getEntry(dbs.store, name);
    if (entry && (entry.kind === 'instruction' || entry.kind === 'skill')) entries.push(entry);
  }

  // Project rows before `*` rows, matching the rendered block's order.
  entries.sort((a, b) => {
    const aGlobal = a.project === '*' ? 1 : 0;
    const bGlobal = b.project === '*' ? 1 : 0;
    if (aGlobal !== bGlobal) return aGlobal - bGlobal;
    return a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0;
  });

  const instructions = entries.filter(entry => entry.kind === 'instruction');
  const skillsIndex = entries
    .filter(entry => entry.kind === 'skill')
    .map(entry => `${entry.slug}: ${entry.description} (${entry.confidence}, v${entry.version})`)
    .join('\n');

  return { instructions, skillsIndex };
}

/** The default judge: the text-only learn model. */
async function defaultJudge(prompt: string): Promise<string> {
  const { callLearnModel } = await import('../summarizer.js');
  return callLearnModel(prompt);
}

/** Grade one answer, or record that it could not be graded. */
async function grade(
  task: LearningTask,
  answer: string,
  judge: (prompt: string) => Promise<string>
): Promise<{ passed: boolean; score: number }> {
  const parsed = parseSolverAnswer(answer);
  switch (task.kind) {
    case 'locate':
      return gradeLocate(task.truth, parsed);
    case 'when':
      return gradeWhen(task.truth, parsed);
    case 'multi':
      return gradeMulti(task.truth, parsed);
    case 'recall':
      return gradeRecall(task.truth, parsed, judge);
    default:
      return { passed: false, score: 0 };
  }
}

/**
 * The prompt of the final no-tools solver call: the task, the evidence that the tool calls returned,
 * and the request for the final answer.
 */
export function finalAnswerPrompt(taskPrompt: string, evidence: string, readPaths: string[] = []): string {
  const read = readPaths.length > 0 ? readPaths.map(p => `- ${p}`).join('\n') : '(none)';
  return `${taskPrompt}

You used all your tool turns. These are the tool results you gathered:

${evidence || '(none)'}

These are the paths that you read:

${read}

No tool is available now. Reply with your final answer in the answer format of the system prompt. The answer must cite a path that you read.`;
}

/** The paths that the successful read calls of a trace opened, in call order, without repeats. A refused read does not count. */
export function readPathsOf(trace: TraceStep[]): string[] {
  const paths = trace
    .filter(step => step.tool.endsWith('__read') && step.ok === true && typeof (step.args as { path?: unknown })?.path === 'string')
    .map(step => String((step.args as { path: string }).path));
  return [...new Set(paths)];
}

/**
 * True when the answer of a path task cites a path that a read call opened. A `when` answer names a date and
 * a project, not a path, so it always passes this check.
 */
export function citesReadPath(kind: LearningTask['kind'], answer: string, trace: TraceStep[]): boolean {
  if (kind === 'when') return true;
  const read = readPathsOf(trace);
  return parseSolverAnswer(answer).locations.some(location => read.some(p => namesSameFile(p, location.path)));
}

function sumCost(a: Cost, b: Cost): Cost {
  return {
    turns: a.turns + b.turns,
    inputTokens: a.inputTokens + b.inputTokens,
    outputTokens: a.outputTokens + b.outputTokens,
    usd: a.usd === null && b.usd === null ? null : (a.usd ?? 0) + (b.usd ?? 0),
  };
}

/**
 * Answer and grade one task.
 *
 * The server hides exactly `task.truth.exchanges`, the sources this task was built from, and nothing else.
 * The solver is meant to search the rest of the archive. That search is what makes the task a search for the right file.
 */
export async function solveTask(
  dbs: LearnDbs,
  task: LearningTask,
  options: SolveOptions
): Promise<AttemptRow> {
  const runAgentFn = options.runAgent ?? runAgent;
  const judge = options.judge ?? defaultJudge;
  const hideExchangeIds = task.truth.exchanges.map(exchange => exchange.id);
  const semaphore = globalAgentSemaphore();

  const { instructions, skillsIndex } = await promptInputsForSnapshot(dbs, options.snapshotId);
  const systemPrompt = solverSystemPrompt(instructions, skillsIndex);

  const maxTurns = options.maxTurns ?? learnConfig().solverMaxTurns;
  const searchTurns = Math.max(1, maxTurns - learnConfig().solverReadTurns);
  let turn = 0;
  const server = buildLearnToolServer({
    project: task.project,
    hideExchangeIds,
    allowPropose: false,
    searchGate: { searchTurns, currentTurn: () => turn },
  });

  let text = '';
  let trace: TraceStep[] = [];
  let cost: Cost = { turns: 0, inputTokens: 0, outputTokens: 0, usd: null };
  let outcome: AttemptOutcome = 'error';

  const perCallCapUsd = options.maxBudgetUsd ?? 1;
  const estimateUsd = callEstimateUsd(perCallCapUsd);
  let settled = false;
  try {
    options.budget?.spend(estimateUsd);
    const result = await semaphore.run(() =>
      runAgentFn({
        prompt: task.prompt,
        systemPrompt,
        server,
        allowPropose: false,
        maxTurns,
        maxBudgetUsd: perCallCapUsd,
        timeoutMs: options.timeoutMs,
        model: options.model,
        pids: options.pids,
        onTurn: n => {
          turn = n;
        },
        readHintTurn: searchTurns,
      })
    );
    settled = true;
    options.budget?.charge(callCostUsd(result.cost, estimateUsd), estimateUsd);
    text = result.text;
    trace = result.trace;
    cost = result.cost;
    outcome = result.outcome;

    // A call that used all its turns without an answer gets one more request with no tools:
    // the task and the evidence it gathered. That reply is the answer.
    if (result.turnCapReached) {
      settled = false;
      options.budget?.spend(estimateUsd);
      const final = await semaphore.run(() =>
        runAgentFn({
          prompt: finalAnswerPrompt(task.prompt, result.evidence ?? '', readPathsOf(result.trace)),
          systemPrompt,
          server,
          allowPropose: false,
          maxTurns: 1,
          maxBudgetUsd: perCallCapUsd,
          timeoutMs: options.timeoutMs,
          model: options.model,
          pids: options.pids,
          noTools: true,
        })
      );
      settled = true;
      options.budget?.charge(callCostUsd(final.cost, estimateUsd), estimateUsd);
      text = final.text;
      outcome = final.outcome;
      cost = sumCost(cost, final.cost);
    }
  } catch (error) {
    if (error instanceof BudgetExhausted || error instanceof LearnStop) throw error;
    // The call was admitted and failed with no reply: its cost is unknown, so charge its estimate.
    if (!settled) options.budget?.charge(estimateUsd, estimateUsd);
    outcome = 'error';
    text = `Solver failed: ${error instanceof Error ? error.message : String(error)}`;
  }

  let passed = false;
  let score = 0;
  // A path answer is verified only when the solver read the file it names. The read turns exist for that.
  const unread = outcome === 'graded' && !citesReadPath(task.kind, text, trace);
  if (unread) text = `${text}\n\nNot graded: the answer cites no path that a read call opened.`;
  if (outcome === 'graded' && !unread) {
    try {
      const graded = await grade(task, text, judge);
      passed = graded.passed;
      score = graded.score;
    } catch (error) {
      // A judge failure is a solver failure for this attempt, not a crash of
      // the run: the attempt is stored, ungraded in effect.
      passed = false;
      score = 0;
      text = `${text}\n\nGrading failed: ${error instanceof Error ? error.message : String(error)}`;
    }
  }

  const attempt: Omit<AttemptRow, 'id' | 'createdAt'> = {
    taskId: task.id,
    runId: options.runId,
    snapshotId: options.snapshotId,
    role: options.role,
    passed,
    score,
    answer: text,
    trace,
    cost,
    outcome,
  };

  const id = insertAttempt(dbs.learning, attempt);
  return {
    ...attempt,
    id,
    createdAt: new Date().toISOString(),
  };
}

/**
 * The options of `solveMany`.
 *
 * Every task in the batch uses the same snapshot and the same call budget. The other options go to each `solveTask` call unchanged.
 */
export interface SolveManyOptions extends Omit<SolveOptions, 'snapshotId'> {
  snapshotId: number;
  /** The run's shared call budget. A batch stops with `BudgetExhausted` at the cap. */
  budget: CallBudget;
  /** Test seam: defaults to `solveTask`, so a leaf learner can be driven by a fake. */
  solve?: typeof solveTask;
}

/**
 * Solve a batch of tasks.
 *
 * Every task passes through the single global semaphore. The semaphore bounds the batch's own
 * parallelism at `learnConfig().concurrency`, no matter how many tasks the caller hands over.
 * The budget is shared, so a batch stops with `BudgetExhausted` at the cap.
 * The caller keeps the attempts already stored.
 */
export async function solveMany(
  dbs: LearnDbs,
  tasks: LearningTask[],
  options: SolveManyOptions
): Promise<AttemptRow[]> {
  const semaphore = globalAgentSemaphore();
  const solveFn = options.solve ?? solveTask;

  // One promise per task, each of which yields its semaphore slot between the
  // agent call and the database insert. A worker pool would be equivalent; the
  // global semaphore is what actually bounds subprocesses.
  const settled = await Promise.allSettled(
    tasks.map(task =>
      semaphore.run(async () => solveFn(dbs, task, { ...options, budget: options.budget }))
    )
  );

  const attempts: AttemptRow[] = [];
  let budgetError: BudgetExhausted | null = null;
  let firstError: unknown = null;
  for (const result of settled) {
    if (result.status === 'fulfilled') {
      attempts.push(result.value);
      continue;
    }
    const reason = result.reason;
    if (reason instanceof BudgetExhausted) budgetError = budgetError ?? reason;
    else firstError = firstError ?? reason;
  }

  if (budgetError) throw budgetError;
  if (firstError) throw firstError;
  return attempts;
}
