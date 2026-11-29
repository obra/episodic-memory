import type { Database } from './sqlite.js';
import { citedExchangeIds } from './digest-db.js';
import { dropStatementsCiting } from './topic-format.js';
import { installTopicEdit } from './topic-db.js';

/** The counts of one call of `removeDerivedText`. */
export interface DerivedTextResult {
  /** Digest lines removed, in entries that stay and in entries that go. */
  digestLinesRemoved: number;
  /** Digest entries deleted because no line stayed. */
  digestEntriesDeleted: number;
  /** Topic statements removed, with their footnote references. */
  topicStatementsRemoved: number;
}

interface DigestRow {
  id: number;
  text: string;
  sources: string;
}

/**
 * Remove the stored digest lines that cite a removed exchange.
 *
 * The function reads the mark groups of each line with `citedExchangeIds`, the reader of the digest search.
 * The function drops a whole line when the line cites an id in `removed`. A line without its marks states a claim
 * that no exchange supports. The function keeps the other lines in order. The function rebuilds the sources from the
 * kept lines, deduplicated, in first-seen order.
 *
 * @param text the stored text of a digest entry, one line for each statement
 * @param removed the ids of the exchanges that are no longer in the index
 */
export function dropLinesCiting(
  text: string,
  removed: ReadonlySet<string>
): { text: string; sources: string[]; dropped: number } {
  const lines: string[] = [];
  const sources: string[] = [];
  let dropped = 0;
  for (const line of text.split('\n')) {
    const ids = citedExchangeIds(line);
    if (ids.some(id => removed.has(id))) {
      dropped++;
      continue;
    }
    lines.push(line);
    for (const id of ids) if (!sources.includes(id)) sources.push(id);
  }
  return { text: lines.join('\n'), sources, dropped };
}

/** Tell whether the database holds a table or a virtual table of this name. */
function hasTable(db: Database, name: string): boolean {
  return db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(name) !== undefined;
}

/**
 * Remove the digest text that cites deleted exchanges.
 *
 * A digest line cites the exchanges that the line comes from. After the index deletes an exchange, a line that cites
 * the exchange can still repeat the deleted conversation. The function drops each matching line from every digest
 * entry, active or superseded. An entry that keeps a line gets the new text, the new sources and a new full-text row. The function
 * deletes an entry with no line left and its full-text row. The entries that a deleted entry superseded become active
 * again. The next compression step can merge these entries again.
 *
 * The function also removes each topic statement that cites a deleted exchange (`removeTopicStatements`).
 * The function calls no model. Each step runs in one transaction. A database without the digest or topic tables
 * returns zero counts for them.
 * Call the function after the index deletes the exchanges. Pass the ids of the deleted exchanges.
 *
 * @param db The open database connection to change.
 * @param ids The ids of the exchanges that the index deleted.
 */
export function removeDerivedText(db: Database, ids: readonly string[]): DerivedTextResult {
  const result: DerivedTextResult = { digestLinesRemoved: 0, digestEntriesDeleted: 0, topicStatementsRemoved: 0 };
  if (ids.length === 0) return result;
  const removed = new Set(ids);
  result.topicStatementsRemoved = removeTopicStatements(db, removed);
  if (!hasTable(db, 'digest_entry')) return result;
  const hasFts = hasTable(db, 'digest_fts');

  const rows = db.prepare('SELECT id, text, sources FROM digest_entry').all() as DigestRow[];
  const update = db.prepare('UPDATE digest_entry SET text = ?, sources = ? WHERE id = ?');
  const remove = db.prepare('DELETE FROM digest_entry WHERE id = ?');
  const release = db.prepare('UPDATE digest_entry SET superseded_by = NULL WHERE superseded_by = ?');
  const ftsDelete = hasFts ? db.prepare('DELETE FROM digest_fts WHERE id = ?') : null;
  const ftsInsert = hasFts ? db.prepare('INSERT INTO digest_fts (id, text) VALUES (?, ?)') : null;

  db.transaction(() => {
    for (const row of rows) {
      const cited = JSON.parse(row.sources) as string[];
      if (!cited.some(id => removed.has(id))) continue;
      const kept = dropLinesCiting(row.text, removed);
      if (kept.dropped === 0) continue;
      result.digestLinesRemoved += kept.dropped;
      ftsDelete?.run(row.id);
      if (kept.text === '') {
        remove.run(row.id);
        release.run(row.id);
        result.digestEntriesDeleted++;
      } else {
        update.run(kept.text, JSON.stringify(kept.sources), row.id);
        ftsInsert?.run(row.id, kept.text);
      }
    }
  })();
  return result;
}

/**
 * Remove the topic statements that cite a removed exchange, in every stored topic document.
 *
 * The function rewrites each document that cites a removed id with `dropStatementsCiting`. It installs the new texts
 * of each project with `installTopicEdit`, which rebuilds the units, links, events and full-text rows in one
 * transaction. A database without the topic tables returns zero.
 *
 * @param db The open database connection to change.
 * @param removed The ids of the exchanges that the index deleted.
 * @returns The number of statements removed.
 */
function removeTopicStatements(db: Database, removed: ReadonlySet<string>): number {
  if (!hasTable(db, 'topic_doc')) return 0;
  const docs = db.prepare('SELECT project, slug, text, updated_at FROM topic_doc').all() as {
    project: string;
    slug: string;
    text: string;
    updated_at: string;
  }[];
  const edits = new Map<string, { files: { slug: string; text: string }[]; expected: Map<string, string> }>();
  let dropped = 0;
  for (const doc of docs) {
    const out = dropStatementsCiting(doc.slug, doc.text, removed);
    if (out.dropped === 0) continue;
    dropped += out.dropped;
    const edit = edits.get(doc.project) ?? { files: [], expected: new Map<string, string>() };
    edit.files.push({ slug: doc.slug, text: out.text });
    edit.expected.set(doc.slug, doc.updated_at);
    edits.set(doc.project, edit);
  }
  for (const [project, edit] of edits) installTopicEdit(db, project, { files: edit.files, deletes: [] }, edit.expected);
  return dropped;
}
