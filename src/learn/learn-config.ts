/**
 * The learned-knowledge feature switch and its settings.
 *
 * This module imports nothing on purpose: the SessionStart hook loads it on its
 * fast path, next to the node:sqlite adapter and the small `dist/` modules, and must not
 * pull in the embedding runtime, the SDK or the knowledge store to read one environment variable.
 */

const TRUTHY = new Set(['1', 'true', 'yes', 'on']);

/**
 * Which new instructions wait for a person before they activate.
 *
 * `instructions`, the default, keeps each instruction as a candidate until `learn approve` runs. `none` activates an instruction after validation, without a person. Skills activate after validation in every mode. `all` is accepted, and no code path gives `all` a separate effect.
 */
export type LearnApproveMode = 'instructions' | 'all' | 'none';

/**
 * The model backend of the learn agent calls.
 * `ollama` (the default) runs the agent on a local model.
 * `claude` (opt-in) runs it on the Claude subscription login. No backend ever uses an API key.
 */
export type LearnBackend = 'ollama' | 'claude';

/**
 * The settings of one learning run, as `learnConfig` reads them from the `EPISODIC_MEMORY_LEARN_*` variables.
 *
 * Each field has a default. A variable that is missing, empty or invalid leaves its default in place.
 */
export interface LearnConfig {
  /** `EPISODIC_MEMORY_LEARN_BACKEND`: `ollama` (default) or `claude`. */
  backend: LearnBackend;
  /**
   * The local model of the `ollama` backend: `EPISODIC_MEMORY_LEARN_OLLAMA_MODEL`, else
   * `EPISODIC_MEMORY_OLLAMA_MODEL`. Empty when neither is set; the ollama backend then refuses to run.
   */
  ollamaModel: string;
  model: string;
  approve: LearnApproveMode;
  maxCalls: number;
  maxUsd: number;
  /** The USD cap of the held-out evaluation, separate from the training cap `maxUsd`. */
  heldOutMaxUsd: number;
  maxMinutes: number;
  maxTasks: number;
  concurrency: number;
  /** The time limit of one agent call in milliseconds (EPISODIC_MEMORY_LEARN_AGENT_TIMEOUT_MS). */
  agentTimeoutMs: number;
  rounds: number;
  minSavingPct: number;
  minGrounding: number;
  solverMaxTurns: number;
  /** The last solver turns kept for read calls (EPISODIC_MEMORY_LEARN_SOLVER_READ_TURNS). Search, digest and skills refuse after turn solverMaxTurns minus this value. */
  solverReadTurns: number;
  /** The length limit of one learn tool result in characters (EPISODIC_MEMORY_LEARN_TOOL_RESULT_MAX_CHARS). */
  toolResultMaxChars: number;
  /** The length limit of the evidence that the final no-tools solver call sees (EPISODIC_MEMORY_LEARN_FINAL_EVIDENCE_CHARS). */
  finalEvidenceChars: number;
  learnerMaxTurns: number;
  maxChars: number;
  leafMax: number;
  editsPerRound: number;
  validateSample: number;
  /**
   * Milliseconds between two listings of the agent spawn tree, shared by every concurrent run.
   * A new child stays unprotected from the orphan reaper for up to one interval plus one listing.
   */
  pidPollMs: number;
}

const PREFIX = 'EPISODIC_MEMORY_LEARN_';

const APPROVE_MODES: readonly LearnApproveMode[] = ['instructions', 'all', 'none'];

function raw(suffix: string): string | undefined {
  const value = process.env[PREFIX + suffix];
  if (value === undefined) return undefined;
  const trimmed = value.trim();
  return trimmed === '' ? undefined : trimmed;
}

/** A count: a positive integer, or the default when the value is unusable. */
function count(suffix: string, fallback: number): number {
  const value = raw(suffix);
  if (value === undefined) return fallback;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || !Number.isInteger(parsed) || parsed <= 0) return fallback;
  return parsed;
}

/** A positive number that may be fractional, or the default when unusable. */
function amount(suffix: string, fallback: number): number {
  const value = raw(suffix);
  if (value === undefined) return fallback;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return parsed;
}

/**
 * True when `EPISODIC_MEMORY_LEARN` names an affirmative value.
 *
 * Everything is off by default. With the flag off, the hook output is byte-identical to the output
 * without the feature. No store is opened.
 */
export function learnEnabled(): boolean {
  const value = process.env.EPISODIC_MEMORY_LEARN;
  if (!value) return false;
  return TRUTHY.has(value.trim().toLowerCase());
}

/**
 * What the `skills` tool says with the flag off.
 *
 * Lives here, not in `skills-tool.ts`, so `mcp-tools.ts` can answer before it
 * imports that module. Importing `skills-tool` is what opens the knowledge store.
 */
export const LEARN_OFF_MESSAGE =
  'Learning is off. Learned skills appear here once EPISODIC_MEMORY_LEARN=1 is set and the episodic-memory learn CLI has written some.';

/**
 * The run's settings.
 *
 * Every value comes from its own `EPISODIC_MEMORY_LEARN_*` variable.
 * A value falls back to the Global Constraints default when the variable is absent or empty.
 * The default also applies when a number is not positive.
 * A count also needs a whole number.
 * An approve mode must be one of the allowed modes.
 */
export function learnConfig(): LearnConfig {
  const approveRaw = raw('APPROVE');
  const approve =
    approveRaw !== undefined && (APPROVE_MODES as readonly string[]).includes(approveRaw)
      ? (approveRaw as LearnApproveMode)
      : 'instructions';

  const model = raw('MODEL') ?? 'sonnet';
  const backend: LearnBackend = raw('BACKEND') === 'claude' ? 'claude' : 'ollama';
  const ollamaModel = raw('OLLAMA_MODEL') ?? (process.env.EPISODIC_MEMORY_OLLAMA_MODEL ?? '').trim();
  const maxUsd = amount('MAX_USD', 5);

  return {
    backend,
    ollamaModel,
    model,
    approve,
    maxCalls: count('MAX_CALLS', 200),
    maxUsd,
    heldOutMaxUsd: amount('HELDOUT_MAX_USD', maxUsd),
    maxMinutes: count('MAX_MINUTES', 60),
    maxTasks: count('MAX_TASKS', 120),
    // One local model serves one call at a time, so parallel slots only queue; a local turn
    // re-reads its whole prompt, so one call needs minutes where the hosted model needs seconds.
    concurrency: count('CONCURRENCY', backend === 'ollama' ? 1 : 3),
    agentTimeoutMs: count('AGENT_TIMEOUT_MS', backend === 'ollama' ? 1_800_000 : 300_000),
    rounds: count('ROUNDS', 3),
    minSavingPct: count('MIN_SAVING', 10),
    minGrounding: count('MIN_GROUNDING', 3),
    solverMaxTurns: count('SOLVER_MAX_TURNS', 8),
    solverReadTurns: count('SOLVER_READ_TURNS', 3),
    toolResultMaxChars: count('TOOL_RESULT_MAX_CHARS', 2000),
    finalEvidenceChars: count('FINAL_EVIDENCE_CHARS', 6000),
    learnerMaxTurns: count('LEARNER_MAX_TURNS', 30),
    maxChars: count('MAX_CHARS', 2500),
    leafMax: count('LEAF_MAX', 12),
    editsPerRound: count('EDITS_PER_ROUND', 3),
    validateSample: count('VALIDATE_SAMPLE', 5),
    pidPollMs: count('PID_POLL_MS', 1000),
  };
}
