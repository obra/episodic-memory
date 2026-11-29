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
import { type LearningTask } from './learning-db.js';
import type { AttemptRow, KnowledgeEntry, LearnDbs, TraceStep } from './types.js';
import { runAgent, type PidRegistry } from './agent-runner.js';
/**
 * Where a run records the PIDs it owns.
 *
 * The learn lock supplies the real registry (`pidFileRegistry` in `learn-lock.ts`).
 * It also writes `.learn.pids`, so the SessionStart orphan reaper leaves the subprocesses
 * of a live run alone. The solver re-exports the type because it is the first consumer.
 */
export type { PidRegistry };
/** The call budget or the USD budget is spent: the run stops and keeps everything validated so far. */
export declare class BudgetExhausted extends Error {
    readonly max: number;
    constructor(max: number, usd?: {
        used: number;
        max: number;
    });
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
export declare class CallBudget {
    readonly max: number;
    readonly maxUsd: number;
    used: number;
    usedUsd: number;
    /** The estimates of the calls that `spend` admitted and `charge` has not settled yet. */
    reservedUsd: number;
    constructor(max: number, maxUsd?: number);
    /**
     * Take one call and reserve its estimated maximum cost.
     * Throws `BudgetExhausted` when the call cap is reached, or when the call could pass the USD cap.
     */
    spend(estimateUsd?: number): void;
    /** Settle one call: release its reserved estimate and add its actual USD cost. */
    charge(usd: number, reservedUsd?: number): void;
    /** True when the next `spend` would throw. */
    exhausted(): boolean;
    remaining(): number;
}
/**
 * The USD to charge for one finished agent call.
 *
 * A reply with no cost (for example a timeout before the final result) may still have spent money. The
 * function then returns the per-call SDK cap, so the USD budget errs on the side of stopping.
 */
export declare function callCostUsd(cost: {
    usd: number | null;
} | undefined, perCallCapUsd: number): number;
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
export declare function promptInputsForSnapshot(dbs: LearnDbs, snapshotId: number): Promise<{
    instructions: KnowledgeEntry[];
    skillsIndex: string;
}>;
/**
 * The prompt of the final no-tools solver call: the task, the evidence that the tool calls returned,
 * and the request for the final answer.
 */
export declare function finalAnswerPrompt(taskPrompt: string, evidence: string, readPaths?: string[]): string;
/** The paths that the successful read calls of a trace opened, in call order, without repeats. A refused read does not count. */
export declare function readPathsOf(trace: TraceStep[]): string[];
/**
 * True when the answer of a path task cites a path that a read call opened. A `when` answer names a date and
 * a project, not a path, so it always passes this check.
 */
export declare function citesReadPath(kind: LearningTask['kind'], answer: string, trace: TraceStep[]): boolean;
/**
 * Answer and grade one task.
 *
 * The server hides exactly `task.truth.exchanges`, the sources this task was built from, and nothing else.
 * The solver is meant to search the rest of the archive. That search is what makes the task a search for the right file.
 */
export declare function solveTask(dbs: LearnDbs, task: LearningTask, options: SolveOptions): Promise<AttemptRow>;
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
export declare function solveMany(dbs: LearnDbs, tasks: LearningTask[], options: SolveManyOptions): Promise<AttemptRow[]>;
