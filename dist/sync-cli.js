// Only light, dependency-free imports at the top. The heavy native stack
// (node:sqlite via ./db.js, onnxruntime-node via ./embeddings.js and
// ./embedding-migration.js) is imported lazily AFTER the early-exit checks
// below, so a guarded reentrant subprocess — or a `--help`/`--background`
// invocation — exits without paying the multi-second module load. (#87)
import { getArchiveDir, getConversationSourceDirs, getIndexDir } from './paths.js';
import { shouldSkipReentrantSync } from './reentrancy.js';
import { envPositiveInt } from './constants.js';
import { apiTokenReportLines, outageWarningLine, syncHeadline } from './sync-banner.js';
import { acquireRefreshedLock, releaseLock } from './lockfile.js';
import { BACKGROUND_WORKER_ENV, lowerPriorityIfBackgroundWorker } from './priority.js';
import { spawn } from 'child_process';
import fs from 'fs';
import { formatLogLine, logRunLine, getSyncErrorsLogPath, getSyncLogPath, getSyncLockPath, rotateSyncLogIfNeeded } from './logging.js';
const args = process.argv.slice(2);
// Reentrancy guard (#87): if this sync was triggered by a SessionStart hook
// inside a Claude subprocess that the summarizer just spawned, exit silently.
// Without this, summarization spawns a Claude subprocess which fires
// SessionStart which runs sync which spawns more summarization — cascading
// fanout that pegs CPU and burns API quota.
if (shouldSkipReentrantSync()) {
    // stderr keeps the message out of any stdout consumers (e.g., MCP)
    // while still being visible in hook logs.
    console.error('episodic-memory: skipping sync inside summarizer-spawned subprocess (#87)');
    process.exit(0);
}
if (args.includes('--help') || args.includes('-h')) {
    console.log(`
Usage: episodic-memory sync [--background]

Sync conversations from Claude Code and Codex transcript directories to archive and index them.

This command:
1. Copies new or updated .jsonl files to conversation archive
2. Generates embeddings for semantic search
3. Updates the search index

Only processes files that are new or have been modified since last sync.
Safe to run multiple times - subsequent runs are fast no-ops.

OPTIONS:
  --background    Run sync in background (for hooks, returns immediately)

ENVIRONMENT:
  EPISODIC_MEMORY_DISABLE_AUTO_SYNC=1   sync --background exits 0 and starts no sync. A sync in the
                                        foreground still runs.
  EPISODIC_MEMORY_SKIP_SUMMARIES=1      The sync copies and indexes. The sync writes no summary.

EXAMPLES:
  # Sync all new conversations
  episodic-memory sync

  # Sync in background (for hooks)
  episodic-memory sync --background

  # Use in Claude Code hook
  # In .claude/hooks/session-end:
  episodic-memory sync --background
`);
    process.exit(0);
}
// Refuse an unknown option before any work. Without the check, a misspelled or invented flag runs a
// full sync with the default settings. The command says nothing about the flag. Exit code 2 is the
// usage error.
const unknown = args.filter(arg => arg !== '--background');
if (unknown.length > 0) {
    console.error(`episodic-memory sync: unknown option ${unknown.join(' ')}. Run 'episodic-memory sync --help'.`);
    process.exit(2);
}
// Check if running in background mode
const isBackground = args.includes('--background');
// The off switch of the automatic sync. Ported from upstream fd8f839.
// The SessionStart hook starts `sync --background`. EPISODIC_MEMORY_DISABLE_AUTO_SYNC=1 stops that sync.
// A sync in the foreground still runs, so a scheduled task or a manual `sync` is not affected.
// Only the exact value 1 turns the switch on.
if (isBackground && process.env.EPISODIC_MEMORY_DISABLE_AUTO_SYNC === '1') {
    console.error('episodic-memory: auto-sync is off (EPISODIC_MEMORY_DISABLE_AUTO_SYNC=1); skipping the background sync');
    process.exit(0);
}
// If background mode, fork the process and exit immediately
if (isBackground) {
    rotateSyncLogIfNeeded(); // keep the shared log from growing without bound (F4)
    const logPath = getSyncLogPath();
    const logFd = fs.openSync(logPath, 'a');
    try {
        fs.writeSync(logFd, formatLogLine('info', `Starting background sync from pid ${process.pid}`));
        // Spawn a detached process. The child dup's the fd via stdio, so the parent
        // closes its own copy below rather than leaking it (F3).
        //
        // Tag the child as the background worker so it drops itself to below-normal
        // priority before booting the embedding runtime. Without this the detached worker
        // embeds at NORMAL priority and starves the interactive session that spawned
        // it — including MCP servers, which then blow their 30s handshake budget.
        // The worker gets no arguments. The check above leaves --background as the only option.
        const child = spawn(process.execPath, [process.argv[1]], {
            detached: true,
            stdio: ['ignore', logFd, logFd],
            env: { ...process.env, [BACKGROUND_WORKER_ENV]: '1' }
        });
        child.unref(); // Allow parent to exit
    }
    finally {
        fs.closeSync(logFd);
    }
    console.log(`Sync started in background. Log: ${logPath}`);
    process.exit(0);
}
// Worker path. Serialize syncs: only one worker runs the heavy embedding +
// summarization at a time. Independent SessionStart hooks (multiple Claude
// sessions, compactions) otherwise stack overlapping syncs that each boot the
// transformer and fan out summarizer subprocesses, pegging the CPU — the storm
// behind the wedged orphans. Checked here, before the heavy imports below, so a
// locked-out worker bails instantly. The index commands of index-cli take the same lock.
const syncLock = acquireRefreshedLock(getSyncLockPath());
if (!syncLock) {
    console.error('episodic-memory: another sync or index command is running; skipping');
    process.exit(0);
}
process.on('exit', () => releaseLock(syncLock));
// Detached background worker: get out of the foreground's way BEFORE loading the
// transformer stack below, so the embedding work never runs at normal priority.
if (lowerPriorityIfBackgroundWorker()) {
    console.error('episodic-memory: background worker running at below-normal priority');
}
// Past the early-exit checks: now load the heavy native-dep modules. Doing this
// lazily (rather than as top-level static imports) keeps the guard/help/background
// paths above fast — they never load the embedding runtime or node:sqlite.
const { buildSyncOptionsFromEnv, syncConversations } = await import('./sync.js');
const { initDatabase } = await import('./db.js');
const { generateExchangeEmbedding, initEmbeddings } = await import('./embeddings.js');
const { runMigrationBatch, countStale } = await import('./embedding-migration.js');
const { runDigestPhase } = await import('./digest-phase.js');
const { runTopicPhase } = await import('./topic-phase.js');
const sourceDirs = getConversationSourceDirs();
const destDir = getArchiveDir();
if (sourceDirs.length === 0) {
    console.log('⚠️  No conversation source directories found.');
    console.log('  Checked: ~/.claude/projects, ~/.claude/transcripts, and ~/.codex/sessions');
    if (process.env.CLAUDE_CONFIG_DIR) {
        console.log(`  CLAUDE_CONFIG_DIR is set to: ${process.env.CLAUDE_CONFIG_DIR}`);
    }
    process.exit(0);
}
console.log('Syncing conversations...');
console.log(`Sources: ${sourceDirs.join(', ')}`);
console.log(`Destination: ${destDir}\n`);
async function syncAll() {
    // The model fetch runs before the index phase. A failed fetch leaves the sync without embeddings.
    const { fetchModelForSync } = await import('./embedding-model.js');
    await fetchModelForSync();
    const totals = { copied: 0, skipped: 0, indexed: 0, summarized: 0, errors: [], indexFailures: 0, pendingSummaries: 0, emptySummaries: 0, unexplainedEmptySummaries: 0, summariesDeferred: '' };
    // Global per-sync summary budget shared across ALL source dirs (F2). Previously
    // the 10-summary cap applied per source dir, so the real cap was 10 × dirs and
    // was not configurable. Now it's one configurable budget decremented as each
    // dir consumes attempts.
    const configuredLimit = parseInt(process.env.EPISODIC_MEMORY_SUMMARY_LIMIT || '10', 10);
    // Guard against a garbage env value (NaN would slice(0, NaN) → silently summarize
    // nothing forever, with no error).
    let summaryBudget = Number.isFinite(configuredLimit) && configuredLimit > 0 ? configuredLimit : 10;
    // EPISODIC_MEMORY_SKIP_SUMMARIES=1 turns off the summary step. Ported from upstream c8d0e3f.
    const syncOptions = buildSyncOptionsFromEnv(process.env);
    for (const sourceDir of sourceDirs) {
        const result = await syncConversations(sourceDir, destDir, { ...syncOptions, summaryLimit: Math.max(0, summaryBudget) });
        totals.copied += result.copied;
        totals.skipped += result.skipped;
        totals.indexed += result.indexed;
        totals.summarized += result.summarized;
        totals.pendingSummaries += result.pendingSummaries;
        if (result.summariesDeferred)
            totals.summariesDeferred = result.summariesDeferred;
        totals.emptySummaries += result.emptySummaries;
        totals.unexplainedEmptySummaries += result.unexplainedEmptySummaries;
        totals.errors.push(...result.errors);
        totals.indexFailures += result.indexFailures;
        summaryBudget -= result.summaryAttempts;
    }
    // HONEST BANNER (2026-08-29). This printed the success line UNCONDITIONALLY - including on the
    // 87-of-140 runs that summarised nothing while a backlog waited. A success banner over a stalled
    // queue is the exact failure this tool exists to prevent: it reads as health from outside, so the
    // real alarm (archive lag) only arrives days later and downstream of the cause.
    for (const line of syncHeadline({ ...totals, errorCount: totals.indexFailures }))
        console.log(line);
    // The SessionStart hook starts this worker detached, so its stdout goes to sync.log, not to the hook.
    // An outage deferral therefore writes its own line to sync-errors.log, where a person looks.
    if (totals.summariesDeferred) {
        const { ollamaOutageHost } = await import('./ollama-backend.js');
        const warn = outageWarningLine(ollamaOutageHost(totals.summariesDeferred), totals.pendingSummaries);
        if (warn) {
            try {
                fs.appendFileSync(getSyncErrorsLogPath(), formatLogLine('warn', warn), 'utf-8');
            }
            catch { /* a log write must not fail the sync */ }
        }
    }
    // The run report states the API token opt-in. stdout goes to sync.log; sync-errors.log is where a person looks.
    for (const warn of apiTokenReportLines(process.env, syncOptions.skipSummaries === true)) {
        console.log(`  ${warn}`);
        try {
            fs.appendFileSync(getSyncErrorsLogPath(), formatLogLine('warn', warn), 'utf-8');
        }
        catch { /* a log write must not fail the sync */ }
    }
    logRunLine(`episodic-memory: sync: ${totals.copied} copied, ${totals.skipped} skipped, ${totals.indexed} indexed, ` +
        `${syncOptions.skipSummaries ? 'summaries skipped' : `${totals.summarized} summarized, ${totals.pendingSummaries} pending`}, ` +
        `${totals.errors.length} error(s)`);
    console.log(`  Copied: ${totals.copied}`);
    console.log(`  Skipped: ${totals.skipped}`);
    console.log(`  Indexed: ${totals.indexed}`);
    if (syncOptions.skipSummaries) {
        console.log('  Summaries: skipped (EPISODIC_MEMORY_SKIP_SUMMARIES=1)');
    }
    else {
        console.log(`  Summarized: ${totals.summarized}${totals.pendingSummaries > 0 ? ` (${totals.pendingSummaries} still pending)` : ''}`);
    }
    // EMPTY SUMMARIES ARE NOT PENDING AND NOT DONE, and until 1.5.2 nothing said either.
    // pendingSummaries counts conversations with NO summary file; an empty one satisfies the
    // needs-summary gate forever, so a failed summariser leaves no trace in any number printed
    // above. One machine reached 2,919 empty summaries of 6,762 (43%) with ZERO failure markers,
    // and every sync said "Sync complete!". These two lines are the only place that shows.
    if (totals.emptySummaries > 0) {
        console.log(`  Empty summaries: ${totals.emptySummaries}` +
            (totals.unexplainedEmptySummaries > 0
                ? ` - ${totals.unexplainedEmptySummaries} with NO recorded reason`
                : ` (all carry a recorded reason)`));
    }
    if (totals.unexplainedEmptySummaries > 0) {
        console.log(`  An empty summary with no reason is a SILENT FAILURE, not a healthy skip.`);
    }
    if (totals.errors.length > 0) {
        // The error lines go to stderr. A failed index write also sets exit code 1. Before, a "database is locked"
        // index failure printed on stdout under the success line, and the command exited 0. A summary failure
        // keeps exit 0, because it writes a failure record and retries within its attempt limit.
        if (totals.indexFailures > 0)
            process.exitCode = 1;
        console.error(`\n⚠️  Errors: ${totals.errors.length}`);
        totals.errors.forEach(err => console.error(`  ${err.file}: ${err.error}`));
        // Help diagnose silent summarization failures (#70)
        const summaryErrors = totals.errors.filter(e => e.error.startsWith('Summary generation failed'));
        if (summaryErrors.length > 0 && totals.summarized === 0) {
            console.log(`\n💡 All ${summaryErrors.length} summarization attempts failed.`);
            console.log(`  Check your API configuration (EPISODIC_MEMORY_API_BASE_URL / ANTHROPIC_API_KEY).`);
        }
    }
    // After regular sync, do a batch of embedding migration if any rows are
    // still on the old encoder. Lock-protected; if another process is already
    // migrating, this is a no-op.
    await runEmbeddingMigrationPhase();
    // Digest of past sessions (off unless EPISODIC_MEMORY_DIGEST=1). Never throws.
    await runDigestPhase();
    // Topic memory, after the digest (off unless EPISODIC_MEMORY_TOPICS=1). Never throws.
    await runTopicPhase();
}
// A negative value reached SQL as LIMIT -1, which SQLite reads as no limit, and a non-number gave NaN.
// envPositiveInt gives the default of 500 for both.
const MIGRATION_BATCH_SIZE = envPositiveInt('EPISODIC_MEMORY_MIGRATION_BATCH', 500);
async function runEmbeddingMigrationPhase() {
    const db = initDatabase();
    try {
        // A changed embedding stack or model revision makes every stored vector stale.
        const { embeddingStamp, reconcileEmbeddingStack } = await import('./embedding-stack.js');
        const stack = embeddingStamp();
        if (reconcileEmbeddingStack(db, stack)) {
            console.error(`episodic-memory: embedding stack is now ${stack}; every exchange will be embedded again`);
        }
        const stale = countStale(db);
        if (stale === 0)
            return;
        console.error(`\nepisodic-memory: ${stale} exchange(s) on the old embedding model — migrating up to ${MIGRATION_BATCH_SIZE} this run`);
        await initEmbeddings();
        const indexDir = getIndexDir();
        const done = await runMigrationBatch(db, indexDir, MIGRATION_BATCH_SIZE, generateExchangeEmbedding);
        if (done > 0) {
            const after = countStale(db);
            console.error(`episodic-memory: re-embedded ${done} (${after} still stale; will resume on next sync)`);
        }
    }
    catch (err) {
        console.error('episodic-memory: migration phase error:', err instanceof Error ? err.message : err);
    }
    finally {
        db.close();
    }
}
syncAll().catch(error => {
    console.error('Error syncing:', error);
    process.exit(1);
});
