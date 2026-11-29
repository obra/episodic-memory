// Dependency-free (credential-env.ts imports nothing), so sync-cli can use it and a test can import it without the native stack.
import { apiTokenWarning } from './credential-env.js';

/**
 * The counts that `syncHeadline` reads from one finished sync run.
 */
export interface SyncHeadlineTotals {
  pendingSummaries: number;
  summarized: number;
  /** The deferral detail when the run deferred its summaries (`src/deferral.ts` lists the causes). Empty when it did not. */
  summariesDeferred: string;
  /** The number of files whose index write failed. A run with such a failure does not print the success line. */
  errorCount?: number;
}

/**
 * The first lines a finished sync prints.
 * A success line over a stalled queue reads as health from outside. So a run that summarised nothing
 * while a backlog waited says so. A run that waited for the shared GPU says that instead, because a
 * deliberate wait is not a fault.
 */
export function syncHeadline(totals: SyncHeadlineTotals): string[] {
  if ((totals.errorCount ?? 0) > 0) {
    return [`\n⚠️  Sync finished; ${totals.errorCount} file(s) not indexed. The error lines are on stderr.`];
  }
  const stalled = totals.pendingSummaries > 0 && totals.summarized === 0;
  if (stalled && totals.summariesDeferred) {
    return [
      `\n⏸  Sync finished; summaries deferred (${totals.summariesDeferred}). ${totals.pendingSummaries} conversation(s) stay queued.`,
    ];
  }
  if (stalled) {
    return [
      `\n⚠️  Sync finished WITHOUT SUMMARISING ANYTHING - ${totals.pendingSummaries} conversation(s) still need summaries.`,
      `  This is NOT a healthy run; copy and index results below are still valid.`,
    ];
  }
  return [`\n✅ Sync complete!`];
}

/**
 * The warn line that a sync writes to `sync-errors.log` when an Ollama outage (no connection, or an outage reply) deferred its summaries.
 * The line names the endpoint and the number of conversations that stay queued.
 * Returns null when the deferral was not an outage (`host` is null). The line does not change the exit code.
 *
 * @param host - The endpoint from `ollamaOutageHost`, or null.
 * @param pending - The number of conversations that still need a summary.
 */
export function outageWarningLine(host: string | null, pending: number): string | null {
  if (!host) return null;
  return `sync deferred summaries: Ollama endpoint ${host} is unavailable; ${pending} conversation(s) stay queued`;
}

/**
 * The report lines of a sync run that uses the explicit token opt-in: one warn line, or none.
 * A run that skips the summaries starts no SDK subprocess, so it uses no token and reports none.
 *
 * @param env - The environment of the run.
 * @param skipSummaries - True when the run skips the summaries.
 */
export function apiTokenReportLines(env: Record<string, string | undefined>, skipSummaries: boolean): string[] {
  if (skipSummaries) return [];
  const warn = apiTokenWarning(env);
  return warn ? [warn] : [];
}
