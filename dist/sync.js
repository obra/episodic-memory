import fs from 'fs';
import { writeNoExchangeSummary } from './summary-sentinel.js';
import path from 'path';
import { scanExclusionMarkers, shouldSkipConversation } from './exclusion-marker.js';
import { getExcludedProjects, findJsonlFiles, statIfExists } from './paths.js';
import { gpuReservationBlock } from './gpu-reservation.js';
import { summarizerBackend } from './ollama-backend.js';
import { deferralDetail } from './deferral.js';
import { renameWithRetry, isSharingViolation } from './fs-retry.js';
import { isSecretRedactionEnabled, redactJsonl } from './redact.js';
// The scan lives in exclusion-marker.ts. sync.ts re-exports the predicate for its earlier callers.
export { shouldSkipConversation };
/**
 * Read the sync options that the environment sets.
 *
 * `EPISODIC_MEMORY_SKIP_SUMMARIES=1` sets `skipSummaries`. Only the exact value 1 sets the option.
 * An unset variable, `0`, `true` and every other value leave the summaries on.
 * A stray value therefore never turns off a step that the user expects.
 * A summary only decorates a search result. The index never embeds or searches a summary, so the option does not
 * change what a search finds. Each summary is a model call. Ported from upstream c8d0e3f.
 *
 * @param env the environment to read, usually `process.env`
 */
export function buildSyncOptionsFromEnv(env) {
    return { skipSummaries: env.EPISODIC_MEMORY_SKIP_SUMMARIES === '1' };
}
/**
 * Max times a single conversation may fail to summarize before we give up and
 * write an empty sentinel. Without this cap a conversation that deterministically
 * fails (corrupt transcript, persistent API error) is re-queued on EVERY sync
 * forever — the "backlog never drains" bug (F1). Read dynamically so it's
 * configurable at runtime (and per-test).
 */
/** Byte ceiling above which a transcript is skipped rather than handed to a timed call. */
function maxSummaryBytes() {
    const configured = parseInt(process.env.EPISODIC_MEMORY_MAX_SUMMARY_BYTES || '10485760', 10);
    return Number.isFinite(configured) && configured >= 0 ? configured : 10485760;
}
function maxSummaryAttempts() {
    const configured = parseInt(process.env.EPISODIC_MEMORY_MAX_SUMMARY_ATTEMPTS || '3', 10);
    return Number.isFinite(configured) && configured > 0 ? configured : 3;
}
/** Sidecar recording failed summary attempts for a conversation. */
function summaryFailPath(filePath) {
    return filePath.replace('.jsonl', '-summary.failed');
}
function readSummaryAttempts(filePath) {
    try {
        const data = JSON.parse(fs.readFileSync(summaryFailPath(filePath), 'utf-8'));
        return typeof data.attempts === 'number' ? data.attempts : 0;
    }
    catch {
        return 0;
    }
}
/**
 * A failure record is TERMINAL when it explains an empty summary for good.
 * The record holds a recorded reason (for example no-exchanges), a give-up, or an oversize skip.
 * A bare {attempts, lastError} is a retry in progress.
 * Unreadable records count as terminal, so corruption never causes a retry storm.
 */
export function isTerminalFailRecord(filePath) {
    try {
        const data = JSON.parse(fs.readFileSync(summaryFailPath(filePath), 'utf-8'));
        if (data.reason || data.gaveUp)
            return true;
        if (typeof data.lastError === 'string' && data.lastError.startsWith('skipped:'))
            return true;
        return false;
    }
    catch {
        return true;
    }
}
/**
 * Set the modification time of each archive copy to the epoch, so that the next sync copies the file again.
 *
 * The sync indexes only the files that it copied in the same run. Without this reset, a file that a run copied but
 * did not index stays out of the index. The file gets its index entry only when its transcript changes again.
 * `copyIfNewer` copies a file again when the source is newer than the copy. A copy that fails to reset keeps its time.
 * That file gets its index entry when its transcript changes again.
 */
function requeueForIndex(files) {
    for (const file of files) {
        try {
            const stat = fs.statSync(file);
            fs.utimesSync(file, stat.atime, new Date(0));
        }
        catch {
            // The copy is gone or locked. The sync records no second error for the same cause.
        }
    }
}
/**
 * Attempts of the rename that replaces an archive copy. The waits are 20 ms to 1.28 s, 2.54 s in total.
 *
 * On Windows an open handle on the archive copy stops the rename. A reader such as the `read` tool or a search
 * can hold the copy for longer than the 300 ms of the default attempts.
 */
export const ARCHIVE_RENAME_ATTEMPTS = 8;
/**
 * Write the archive copy of a transcript to `target`. The copy has its secrets redacted unless the setting
 * EPISODIC_MEMORY_REDACT_SECRETS switches redaction off. The source file never changes.
 */
function writeArchiveCopy(src, target) {
    if (!isSecretRedactionEnabled()) {
        fs.copyFileSync(src, target);
        return;
    }
    fs.writeFileSync(target, redactJsonl(fs.readFileSync(src, 'utf-8')), 'utf-8');
}
function copyIfNewer(src, dest) {
    // Ensure destination directory exists
    const destDir = path.dirname(dest);
    if (!fs.existsSync(destDir)) {
        fs.mkdirSync(destDir, { recursive: true });
    }
    // Check if destination exists and is up-to-date
    if (fs.existsSync(dest)) {
        const srcStat = fs.statSync(src);
        const destStat = fs.statSync(dest);
        if (destStat.mtimeMs >= srcStat.mtimeMs) {
            return false; // Dest is current, skip
        }
    }
    // Atomic copy: temp file + rename. On Windows another process can hold dest open for a moment
    // (a reader, the search indexer, a virus scanner). The rename then retries EPERM and EBUSY.
    // The copy always removes the temp file. The archive then keeps no *.tmp.* file (F10).
    // A rename that replaces a file needs exclusive access, so a reader that holds the copy longer than the retries
    // stops it. A reader that shares write access does not stop a write into the file. The copy then writes in place.
    // When that also fails, the archive copy keeps its older time, so the next sync copies the file again.
    const tempDest = `${dest}.tmp.${process.pid}.${Math.random().toString(36).slice(2)}`;
    try {
        writeArchiveCopy(src, tempDest);
        renameWithRetry(tempDest, dest, ARCHIVE_RENAME_ATTEMPTS); // Atomic on same filesystem
    }
    catch (err) {
        try {
            fs.unlinkSync(tempDest);
        }
        catch { }
        if (isSharingViolation(err)) {
            try {
                if (isSecretRedactionEnabled()) {
                    // The in-place write needs a redacted source file; the archive copy never holds the raw transcript.
                    const redacted = `${tempDest}.redacted`;
                    try {
                        writeArchiveCopy(src, redacted);
                        overwriteInPlace(redacted, dest);
                    }
                    finally {
                        try {
                            fs.unlinkSync(redacted);
                        }
                        catch { }
                    }
                }
                else {
                    overwriteInPlace(src, dest);
                }
                return true;
            }
            catch {
                // The in-place write failed too. The error of the rename is the one to report.
            }
            const message = err instanceof Error ? err.message : String(err);
            throw new Error(`${message}. Another process holds the archive copy open; the next sync copies the file again`, { cause: err });
        }
        throw err;
    }
    return true;
}
/** The size of one read of `overwriteInPlace`. */
const IN_PLACE_CHUNK_BYTES = 1024 * 1024;
/**
 * Write the content of `src` into the existing file `dest` without replacing the file.
 *
 * The write starts at offset 0 and the function cuts `dest` to the size of `src` at the end, so a reader never sees an
 * empty file. A transcript is append-only, so the first bytes do not change. When the write fails, the function sets the
 * time of `dest` to the epoch, because a changed time would make the next sync skip a file that holds a partial write.
 *
 * @throws the first error of the open, the write or the cut
 */
function overwriteInPlace(src, dest) {
    const input = fs.openSync(src, 'r');
    try {
        const output = fs.openSync(dest, 'r+');
        try {
            const buffer = Buffer.allocUnsafe(IN_PLACE_CHUNK_BYTES);
            let position = 0;
            for (;;) {
                const read = fs.readSync(input, buffer, 0, buffer.length, position);
                if (read === 0)
                    break;
                fs.writeSync(output, buffer, 0, read, position);
                position += read;
            }
            fs.ftruncateSync(output, position);
        }
        catch (error) {
            try {
                fs.futimesSync(output, new Date(), new Date(0));
            }
            catch { }
            throw error;
        }
        finally {
            fs.closeSync(output);
        }
    }
    finally {
        fs.closeSync(input);
    }
}
/**
 * Return the session id from a transcript file name, or `null` when the name has none.
 *
 * The session id is the last UUID in the file name, without the `.jsonl` extension. The match ignores case.
 */
export function extractSessionIdFromPath(filePath) {
    // Extract session ID from Claude filename or Codex rollout filename.
    const basename = path.basename(filePath, '.jsonl');
    const uuidPattern = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/ig;
    const matches = basename.match(uuidPattern);
    if (matches && matches.length > 0) {
        return matches[matches.length - 1];
    }
    return null;
}
/**
 * Copy the changed transcripts from `sourceDir` to `destDir`, then index them and write their summaries.
 *
 * Use `skipIndex` and `skipSummaries` to turn off the two later steps. The function skips the excluded projects. The function records an error for each file that fails and continues with the next file.
 *
 * When the Ollama summarizer is in use and another agent holds the shared GPU, the function writes no summary. When no usable Claude Code executable exists, the Claude Code login fails or the Ollama endpoint cannot be reached, the summaries stop at the first call. In every case the reason is reported in `summariesDeferred`, and no attempt is counted. The function returns an empty result when `sourceDir` does not exist.
 */
export async function syncConversations(sourceDir, destDir, options = {}) {
    const result = {
        copied: 0,
        skipped: 0,
        indexed: 0,
        summarized: 0,
        summaryAttempts: 0,
        pendingSummaries: 0,
        emptySummaries: 0,
        unexplainedEmptySummaries: 0,
        errors: [],
        indexFailures: 0,
    };
    // Ensure source directory exists
    if (!fs.existsSync(sourceDir)) {
        return result;
    }
    // Collect files to index and summarize
    const filesToIndex = [];
    const filesToSummarize = [];
    // Walk source directory
    const projects = fs.readdirSync(sourceDir);
    const excludedProjects = getExcludedProjects();
    const excludedDirSet = new Set(excludedProjects);
    for (const project of projects) {
        if (excludedProjects.includes(project)) {
            console.log("\nSkipping excluded project: " + project);
            continue;
        }
        const projectPath = path.join(sourceDir, project);
        if (!statIfExists(projectPath)?.isDirectory())
            continue;
        const files = findJsonlFiles(projectPath, excludedDirSet);
        for (const file of files) {
            const srcFile = path.join(projectPath, file);
            const destFile = path.join(destDir, project, file);
            try {
                const wasCopied = copyIfNewer(srcFile, destFile);
                if (wasCopied) {
                    result.copied++;
                    filesToIndex.push(destFile);
                }
                else {
                    result.skipped++;
                }
                // Check if this file needs a summary (whether newly copied or existing)
                if (!options.skipSummaries) {
                    const summaryPath = destFile.replace('.jsonl', '-summary.txt');
                    // An empty summary reads as DONE to a bare existsSync gate, forever. Count them so the
                    // condition is VISIBLE, and separate the ones nothing explains. Explained empties are
                    // final. Unexplained ones - and those mid-retry - are re-queued below in the LAST tier,
                    // never all at once: re-queuing thousands together would storm the summariser, which is
                    // why this was originally visibility-only (1.5.2). Ordering bounds it instead.
                    let legacyEmpty = false;
                    if (fs.existsSync(summaryPath)) {
                        try {
                            if (fs.statSync(summaryPath).size === 0) {
                                result.emptySummaries++;
                                if (!fs.existsSync(summaryFailPath(destFile))) {
                                    result.unexplainedEmptySummaries++;
                                    legacyEmpty = true;
                                }
                                else if (!isTerminalFailRecord(destFile)) {
                                    // A legacy empty whose retry FAILED holds a non-terminal {attempts,lastError}
                                    // record next to its still-empty summary. Without this it would stop at attempt
                                    // 1 of N, because the summary file exists. Keep retrying up to the cap.
                                    legacyEmpty = true;
                                }
                            }
                        }
                        catch { /* unreadable summary is not evidence either way */ }
                    }
                    // LEGACY EMPTIES ARE RETRIED, LAST. An empty summary with NO reason marker is
                    // the artefact of an old give-up path that deleted its marker; nothing else produces
                    // that shape now (every current empty-writer records a reason). Left alone they read as
                    // DONE forever and are reported every run as a silent failure that nothing can clear.
                    // They are re-queued in the LAST priority tier inside the normal budget,
                    // so they drain a few per sync after fresh work and retries, which is the storm the old
                    // comment here was right to fear avoided by ordering rather than by never trying. Each
                    // one then ends EXPLAINED: a real summary, a no-exchanges marker, or a recorded give-up.
                    if ((legacyEmpty || !fs.existsSync(summaryPath)) && !shouldSkipConversation(destFile)) {
                        // Fall back to the filename (sans .jsonl) when there's no embedded UUID,
                        // so transcripts named without a session UUID are still summarized rather
                        // than silently dropped (F9). The id only matters for Codex resume.
                        const sessionId = extractSessionIdFromPath(destFile) ?? path.basename(destFile, '.jsonl');
                        if (sessionId) {
                            filesToSummarize.push({ path: destFile, sessionId, legacyEmpty });
                        }
                    }
                }
            }
            catch (error) {
                result.errors.push({
                    file: srcFile,
                    error: error instanceof Error ? error.message : String(error)
                });
            }
        }
    }
    // Index copied files (unless skipIndex is set)
    if (!options.skipIndex && filesToIndex.length > 0) {
        const { initDatabase, insertExchange, getMaxIndexedLine, deleteExchangesForArchive } = await import('./db.js');
        const { removeDerivedText } = await import('./derived-text.js');
        const { initEmbeddings, generateExchangeEmbeddings } = await import('./embeddings.js');
        const { parseConversation } = await import('./parser.js');
        // The embedding backend can fail to load, for example when a native binding of onnxruntime-node cannot load.
        // The copies are already done and the summaries must still run, so the sync records one error and skips
        // the index step. The load runs before initDatabase, so a failed load opens no database handle.
        let embeddingsReady = true;
        try {
            await initEmbeddings();
        }
        catch (error) {
            embeddingsReady = false;
            result.errors.push({
                file: '(embeddings)',
                error: `Semantic indexing skipped, embedding backend unavailable: ${error instanceof Error ? error.message : String(error)}`,
            });
            requeueForIndex(filesToIndex);
        }
        if (embeddingsReady) {
            const db = initDatabase();
            // try/finally so a throw from anything outside the per-file
            // catch can't leak the DB handle (and its WAL), which would surface as a
            // "database is locked" / stale .db-wal on the next run (F6).
            try {
                for (const file of filesToIndex) {
                    try {
                        // An excluded file stays in the archive and out of the index. The file can gain the marker after an
                        // earlier sync indexed part of it, so the run deletes those rows. A file that the scan cannot read is not
                        // indexed either, and its rows stay. The run records an error and re-queues the file, so the next sync
                        // scans the file again.
                        const markerScan = scanExclusionMarkers(file);
                        if (markerScan === 'marker') {
                            const ids = deleteExchangesForArchive(db, file);
                            if (ids.length > 0) {
                                const derived = removeDerivedText(db, ids);
                                console.log(`  Removed ${ids.length} indexed exchange(s) and ${derived.digestLinesRemoved} digest line(s) of ${file} (exclusion marker)`);
                            }
                            continue;
                        }
                        if (markerScan === 'unreadable') {
                            result.errors.push({ file, error: 'the exclusion-marker scan could not read the archive copy; not indexed' });
                            requeueForIndex([file]);
                            continue;
                        }
                        const project = path.basename(path.dirname(file));
                        const exchanges = await parseConversation(file, project, file);
                        // High-water mark: transcript JSONLs are append-only, so only embed
                        // exchanges past MAX(line_end). Matches indexUnprocessed (#84).
                        const maxIndexedLine = getMaxIndexedLine(db, file);
                        const newExchanges = maxIndexedLine > 0
                            ? exchanges.filter((e) => e.lineStart > maxIndexedLine)
                            : exchanges;
                        if (newExchanges.length === 0) {
                            result.indexed++;
                            continue;
                        }
                        const embeddings = await generateExchangeEmbeddings(newExchanges.map((exchange) => ({
                            userMessage: exchange.userMessage,
                            assistantMessage: exchange.assistantMessage,
                            toolNames: exchange.toolCalls?.map((tc) => tc.toolName),
                        })));
                        const insertTx = db.transaction(() => {
                            for (let i = 0; i < newExchanges.length; i++) {
                                const exchange = newExchanges[i];
                                const toolNames = exchange.toolCalls?.map((tc) => tc.toolName);
                                insertExchange(db, exchange, embeddings[i], toolNames);
                            }
                        });
                        insertTx();
                        result.indexed++;
                    }
                    catch (error) {
                        result.errors.push({
                            file,
                            error: error instanceof Error ? error.message : String(error)
                        });
                        // The copy is already in the archive, so without a re-queue the next sync skips it and the file
                        // stays out of the index. A "database is locked" failure lost a transcript this way.
                        requeueForIndex([file]);
                        result.indexFailures++;
                    }
                }
            }
            finally {
                db.close();
            }
        }
    }
    // The ollama backend loads a model on the shared GPU, so it asks for no summary while another
    // agent holds the GPU. The conversations stay queued and the attempt counters do not move.
    const gpuHeld = summarizerBackend() === 'ollama' ? gpuReservationBlock() : null;
    // Generate summaries for files that need them
    if (gpuHeld && !options.skipSummaries && filesToSummarize.length > 0) {
        result.summariesDeferred = gpuHeld;
        result.pendingSummaries = filesToSummarize.filter(f => !fs.existsSync(f.path.replace('.jsonl', '-summary.txt'))).length;
    }
    else if (!options.skipSummaries && filesToSummarize.length > 0) {
        const { summarizeConversation } = await import('./summarizer.js');
        const summaryLimit = options.summaryLimit ?? 10;
        // Files are enqueued in directory order and the budget takes the FIRST N. A conversation
        // that times out keeps its place at the front. If retries went first, the same doomed files
        // would consume the whole budget every sync, and fresh conversations behind them would never
        // be reached. So retries go LAST: they use leftover budget rather than all of it.
        const withFailureState = filesToSummarize.map(f => ({ ...f, priorFailures: readSummaryAttempts(f.path) }));
        // Three tiers: fresh conversations, then retries of recent failures, then legacy unexplained
        // empties. Within a tier, fewer prior failures first.
        const tier = (f) => (f.legacyEmpty ? 2 : f.priorFailures > 0 ? 1 : 0);
        withFailureState.sort((a, b) => tier(a) - tier(b) || a.priorFailures - b.priorFailures);
        const toSummarize = withFailureState.slice(0, summaryLimit);
        const deferredFailures = withFailureState.length - toSummarize.length;
        const retriedHere = toSummarize.filter(f => f.priorFailures > 0).length;
        if (retriedHere > 0) {
            console.log(`  (${retriedHere} of these are retries of previously failed conversations)`);
        }
        void deferredFailures;
        const remaining = filesToSummarize.length - toSummarize.length;
        console.log(`Generating summaries for ${toSummarize.length} conversation(s)...`);
        if (remaining > 0) {
            console.log(`  (${remaining} more need summaries - will process on next sync)`);
        }
        for (const { path: filePath, sessionId } of toSummarize) {
            const deferred = await summarizeOneFile(filePath, sessionId, result, summarizeConversation);
            if (deferred) {
                // A deferral (`src/deferral.ts` lists the causes). Every further call would fail the same way.
                result.summariesDeferred = deferred;
                break;
            }
        }
        // PENDING IS MEASURED AFTER THE WORK. A count taken before the loop would report every
        // conversation queued this run as 'still pending', even after it got a summary or a
        // legitimate sentinel, and would raise a false 'Sync finished WITHOUT SUMMARISING ANYTHING'
        // banner for transcripts that were correctly marked. A conversation is pending iff it
        // still has NO summary file: failures awaiting retry and anything deferred past the budget.
        // Legacy empties already have a file and are reported by unexplainedEmptySummaries instead.
        result.pendingSummaries = filesToSummarize.filter(f => !fs.existsSync(f.path.replace('.jsonl', '-summary.txt'))).length;
    }
    return result;
}
/**
 * Summarize ONE archived conversation and record the outcome on disk.
 * The outcome is one of: a summary, a no-exchanges sentinel, an oversized skip,
 * a retry record, or a give-up.
 * Sync and the archive backfill both call this function, so they leave identical evidence.
 * Never throws; failures are recorded in result.errors.
 *
 * Returns the reservation message when another agent holds the shared GPU. The hold is a wait,
 * not a failure.
 * Nothing is recorded on disk, the attempt is not counted, and the caller should stop asking for
 * summaries.
 * Returns `undefined` in every other case.
 */
export async function summarizeOneFile(filePath, sessionId, result, summarize) {
    const { parseConversation } = await import('./parser.js');
    try {
        // SIZE GUARD. A very large transcript handed whole to a 120 s summariser call can only
        // time out, and it would burn all its attempts across several syncs. Oversized
        // conversations are recorded as deliberately skipped rather than retried to no purpose.
        // Raise the ceiling with
        // EPISODIC_MEMORY_MAX_SUMMARY_BYTES once summarisation can stream them.
        const sizeCeiling = maxSummaryBytes();
        let fileBytes = 0;
        try {
            fileBytes = fs.statSync(filePath).size;
        }
        catch {
            fileBytes = 0;
        }
        if (sizeCeiling > 0 && fileBytes > sizeCeiling) {
            const summaryPath = filePath.replace('.jsonl', '-summary.txt');
            fs.writeFileSync(summaryPath, '', 'utf-8');
            try {
                fs.writeFileSync(summaryFailPath(filePath), JSON.stringify({
                    attempts: maxSummaryAttempts(),
                    lastError: `skipped: ${fileBytes} bytes exceeds EPISODIC_MEMORY_MAX_SUMMARY_BYTES (${sizeCeiling})`
                }), 'utf-8');
            }
            catch { }
            console.log(`  Skipping ${path.basename(filePath)}: ${(fileBytes / 1048576).toFixed(1)} MB exceeds the ${(sizeCeiling / 1048576).toFixed(0)} MB summary ceiling`);
            result.errors.push({ file: filePath, error: `oversized transcript skipped (${fileBytes} bytes)` });
            return;
        }
        const project = path.basename(path.dirname(filePath));
        const exchanges = await parseConversation(filePath, project, filePath);
        if (exchanges.length === 0) {
            // Skip empty conversations: the sentinel stops the re-queue and records the reason.
            // Every empty summary must carry a reason; an empty file with no marker means "nobody knows".
            writeNoExchangeSummary(filePath);
            return;
        }
        console.log(`  Summarizing ${path.basename(filePath)} (${exchanges.length} exchanges)...`);
        result.summaryAttempts++;
        const summary = await summarize(exchanges, sessionId);
        // An empty summary is a FAILURE. Written as success it would sit as an unexplained empty file,
        // which both sync and backfill re-queue - backfill would re-summarize it forever.
        if (!summary || !summary.trim()) {
            throw new Error('summarizer returned an empty summary');
        }
        const summaryPath = filePath.replace('.jsonl', '-summary.txt');
        fs.writeFileSync(summaryPath, summary, 'utf-8');
        try {
            fs.unlinkSync(summaryFailPath(filePath));
        }
        catch { } // clear any prior failure record
        result.summarized++;
    }
    catch (error) {
        // A deferral is not a failed summary (`src/deferral.ts` lists the causes).
        // Leave the queue as it is and take back the attempt counted before the call.
        const deferred = deferralDetail(error);
        if (deferred !== null) {
            result.summaryAttempts--;
            return deferred;
        }
        const errMsg = error instanceof Error ? error.message : String(error);
        const attempts = readSummaryAttempts(filePath) + 1;
        if (attempts >= maxSummaryAttempts()) {
            // Give up: write an empty sentinel (same marker zero-exchange files use)
            // so this conversation stops re-queuing every sync forever (F1).
            const summaryPath = filePath.replace('.jsonl', '-summary.txt');
            try {
                fs.writeFileSync(summaryPath, '', 'utf-8');
            }
            catch { }
            // KEEP the record. Deleting it (as this did until 1.5.2) made a permanently-failed
            // summary indistinguishable from a legitimately-empty one, which is how a machine
            // accumulated 2,919 empty summaries and 0 failure markers. The sentinel above is what
            // stops the re-queue loop; the marker is only evidence, and erasing evidence to stop a
            // loop was never the mechanism - it was collateral.
            try {
                fs.writeFileSync(summaryFailPath(filePath), JSON.stringify({
                    attempts, lastError: errMsg, gaveUp: true, gaveUpAt: new Date().toISOString()
                }), 'utf-8');
            }
            catch { }
            console.log(`  Giving up on ${path.basename(filePath)} after ${attempts} failed attempts: ${errMsg}`);
        }
        else {
            try {
                fs.writeFileSync(summaryFailPath(filePath), JSON.stringify({ attempts, lastError: errMsg }), 'utf-8');
            }
            catch { }
        }
        result.errors.push({
            file: filePath,
            error: `Summary generation failed (attempt ${attempts}/${maxSummaryAttempts()}): ${errMsg}`
        });
    }
}
