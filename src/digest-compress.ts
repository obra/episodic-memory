import type { Database } from './sqlite.js';
import { envPositiveInt } from './constants.js';
import { callDigestModel, digestModelLabel } from './summarizer.js';
import { deferralDetail } from './deferral.js';
import { buildCompressPrompt } from './digest-prompts.js';
import { parseCitedLines, redactEntryText } from './digest-validate.js';
import { insertDigestEntry, listActiveByTier, supersede, type DigestEntry, type DigestTier } from './digest-db.js';

/**
 * Options for `compressDigest`. Each field is optional and replaces its default.
 */
export interface CompressOptions {
  /** Sends a prompt to the text model and returns the reply. Defaults to `callDigestModel`. */
  model?: (prompt: string) => Promise<string>;
  /** The time that the run treats as the present. Defaults to the current time. */
  now?: Date;
  /** Compress a past UTC day when the day holds more than this many session entries. */
  dayCap?: number;
  /** Compress a finished UTC ISO week when the week holds more than this many day entries. */
  weekCap?: number;
}

/**
 * The counts from one `compressDigest` run.
 *
 * `created` counts the merged entries that the run stored. `failed` counts the model calls that threw an error, except a deferral (a GPU reservation or an unusable Claude Code executable).
 */
export interface CompressResult {
  created: number;
  failed: number;
  /** Set when the run stopped for a deferral (`src/deferral.ts` lists the causes). Not a failure. */
  deferred?: string;
}

const DEFAULT_DAY_CAP = 5;
const DEFAULT_WEEK_CAP = 2;

/** UTC calendar day, `YYYY-MM-DD`. */
function dayOf(iso: string): string {
  return new Date(iso).toISOString().slice(0, 10);
}

/** Monday of the UTC ISO week containing the instant, `YYYY-MM-DD`. */
function weekStartOf(iso: string): string {
  const d = new Date(iso);
  const dow = (d.getUTCDay() + 6) % 7; // Monday = 0
  const monday = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - dow));
  return monday.toISOString().slice(0, 10);
}

function groupBy(entries: DigestEntry[], keyOf: (e: DigestEntry) => string): Map<string, DigestEntry[]> {
  const groups = new Map<string, DigestEntry[]>();
  for (const e of entries) {
    const k = `${e.project}\u0000${keyOf(e)}`;
    const g = groups.get(k);
    if (g) g.push(e);
    else groups.set(k, [e]);
  }
  return groups;
}

async function mergeGroup(
  db: Database,
  model: (p: string) => Promise<string>,
  group: DigestEntry[],
  tier: Exclude<DigestTier, 'session'>,
  periodStart: string,
  result: CompressResult
): Promise<void> {
  const { prompt, marks } = buildCompressPrompt(group, tier);
  let raw: string;
  try {
    raw = await model(prompt);
  } catch (err) {
    const deferred = deferralDetail(err);
    if (deferred !== null) {
      result.deferred = deferred;
      return;
    }
    console.error(`digest: ${tier} compression failed: ${err instanceof Error ? err.message : String(err)}`);
    result.failed++;
    return;
  }
  const parsed = parseCitedLines(String(raw ?? ''), marks);
  if (parsed.lines.length === 0) return;
  const id = insertDigestEntry(db, {
    tier,
    project: group[0].project,
    periodStart,
    periodEnd: group.reduce((max, e) => (e.periodEnd > max ? e.periodEnd : max), group[0].periodEnd),
    text: redactEntryText(parsed.lines.join('\n')),
    sources: parsed.sources,
    model: digestModelLabel(),
    handoff: false,
  });
  if (id === null) return; // key already taken: leave the originals active
  supersede(
    db,
    group.map(e => e.id),
    id
  );
  result.created++;
}

/**
 * Merge many session entries of a past day into one day entry.
 * Merge many day entries of a finished week into one week entry.
 * The compression step marks the originals as superseded and never deletes them.
 */
export async function compressDigest(db: Database, opts: CompressOptions = {}): Promise<CompressResult> {
  const result: CompressResult = { created: 0, failed: 0 };
  const model = opts.model ?? callDigestModel;
  const now = (opts.now ?? new Date()).toISOString();
  const dayCap = opts.dayCap ?? envPositiveInt('EPISODIC_MEMORY_DIGEST_DAY_CAP', DEFAULT_DAY_CAP, { integerOnly: true });
  const weekCap = opts.weekCap ?? envPositiveInt('EPISODIC_MEMORY_DIGEST_WEEK_CAP', DEFAULT_WEEK_CAP, { integerOnly: true });
  const today = dayOf(now);
  const thisWeek = weekStartOf(now);

  for (const group of groupBy(listActiveByTier(db, 'session'), e => dayOf(e.periodStart)).values()) {
    const day = dayOf(group[0].periodStart);
    if (day >= today || group.length <= dayCap) continue;
    await mergeGroup(db, model, group, 'day', `${day}T00:00:00.000Z`, result);
    if (result.deferred) return result;
  }

  for (const group of groupBy(listActiveByTier(db, 'day'), e => weekStartOf(e.periodStart)).values()) {
    const week = weekStartOf(group[0].periodStart);
    if (week >= thisWeek || group.length <= weekCap) continue;
    await mergeGroup(db, model, group, 'week', `${week}T00:00:00.000Z`, result);
    if (result.deferred) return result;
  }
  return result;
}
