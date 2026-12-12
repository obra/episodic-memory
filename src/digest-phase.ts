import type { Database } from './sqlite.js';
import { digestEnabled, runDigest, type DigestOptions, type DigestResult } from './digest-job.js';
import { initDatabase } from './db.js';
import { logRunLine } from './logging.js';

/**
 * The digest step of a sync run.
 *
 * Never throws, so a failure cannot stop the sync. With the flag off, the digest step does nothing.
 * The digest step logs and swallows any failure, so the next run retries.
 */
export async function runDigestPhase(opts: DigestOptions & { db?: Database } = {}): Promise<DigestResult | null> {
  if (!digestEnabled()) return null;
  const owned = !opts.db;
  let db: Database | undefined;
  try {
    db = opts.db ?? initDatabase();
    const r = await runDigest(db, opts);
    const line = `episodic-memory: digest: ${r.written} written, ${r.compressed ?? 0} compressed, ${r.skipped} skipped, ${r.failed} failed`;
    console.error(line);
    logRunLine(line);
    return r;
  } catch (err) {
    console.error('episodic-memory: digest phase error:', err instanceof Error ? err.message : err);
    return null;
  } finally {
    if (owned) db?.close();
  }
}
