import fs from 'fs';
import path from 'path';
import Database from 'better-sqlite3';
import { getOpencodeDbPath, getOpencodeTranscriptDir } from './paths.js';

export interface OpencodeExportResult {
  exported: number;
  skipped: number;
  errors: Array<{ sessionId?: string; error: string }>;
  dbPath: string;
  transcriptDir: string;
}

interface OpencodeSessionRow {
  id: string;
  project_id: string;
  slug: string;
  directory: string;
  title: string | null;
  version: string;
  time_created: number;
  time_updated: number;
  agent?: string | null;
  model?: string | null;
  project_name?: string | null;
  project_worktree?: string | null;
}

interface OpencodeMessageRow {
  id: string;
  session_id: string;
  time_created: number;
  time_updated: number;
  data: string;
}

interface OpencodePartRow {
  id: string;
  message_id: string;
  session_id: string;
  time_created: number;
  time_updated: number;
  data: string;
}

function safeParseJson(value: string | null | undefined): unknown {
  if (!value) return undefined;
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}

function safeSegment(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return 'unknown';
  return trimmed.replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '') || 'unknown';
}

function projectNameFromDirectory(directory: string): string {
  return safeSegment(path.basename(directory) || directory);
}

function dateFromMillis(value: number | undefined): Date {
  const millis = Number.isFinite(value) ? value! : Date.now();
  const date = new Date(millis);
  return Number.isNaN(date.getTime()) ? new Date() : date;
}

function tableExists(db: Database.Database, table: string): boolean {
  const row = db.prepare(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?"
  ).get(table) as { name: string } | undefined;
  return Boolean(row);
}

export function getOpencodeTranscriptFilePath(
  transcriptDir: string,
  input: { sessionId: string; directory: string }
): string {
  const project = projectNameFromDirectory(input.directory);
  return path.join(transcriptDir, project, `opencode-${safeSegment(input.sessionId)}.jsonl`);
}

function shouldExportSession(filePath: string, sessionUpdatedMs: number): boolean {
  if (!fs.existsSync(filePath)) return true;
  const stat = fs.statSync(filePath);
  // utimes can store a millisecond as x.9999, which floor() would read as 1 ms too old.
  return Math.round(stat.mtimeMs) < Math.floor(sessionUpdatedMs);
}

interface OpencodeRows {
  messages: OpencodeMessageRow[];
  parts: OpencodePartRow[];
}

function loadV1Rows(db: Database.Database, sessionId: string): OpencodeRows {
  const messages = db.prepare(`
    SELECT id, session_id, time_created, time_updated, data
    FROM message
    WHERE session_id = ?
    ORDER BY time_created, id
  `).all(sessionId) as OpencodeMessageRow[];
  const parts = db.prepare(`
    SELECT id, message_id, session_id, time_created, time_updated, data
    FROM part
    WHERE session_id = ?
    ORDER BY time_created, id
  `).all(sessionId) as OpencodePartRow[];
  return { messages, parts };
}

function toV1Part(part: any): Record<string, unknown> {
  if (part?.type !== 'tool') return part;
  const state = part.state || {};
  const output = Array.isArray(state.content)
    ? state.content.filter((c: any) => typeof c?.text === 'string').map((c: any) => c.text).join('\n')
    : undefined;
  return {
    type: 'tool',
    callID: part.id,
    tool: part.name,
    state: {
      status: state.status,
      input: state.input,
      output: state.error?.message ?? output,
      time: { start: part.time?.ran ?? part.time?.created, end: part.time?.completed },
    },
  };
}

// opencode v2 moved messages to session_message/session_part; map them to the v1 shape the
// parser reads. Only user/assistant rows are turns; synthetic and system rows are injected text.
function loadV2Rows(db: Database.Database, sessionId: string): OpencodeRows {
  const rows = db.prepare(`
    SELECT id, session_id, type, time_created, time_updated, data
    FROM session_message
    WHERE session_id = ? AND type IN ('user', 'assistant')
    ORDER BY seq
  `).all(sessionId) as (OpencodeMessageRow & { type: string })[];
  const partData = db.prepare(`
    SELECT data FROM session_part WHERE message_id = ? ORDER BY ordinal
  `);

  const result: OpencodeRows = { messages: [], parts: [] };
  for (const { type, ...row } of rows) {
    const { text, content, ...message } = JSON.parse(row.data);
    let parts: any[];
    if (type === 'user') {
      parts = [{ type: 'text', text }];
    } else {
      const stored = partData.all(row.id) as { data: string }[];
      parts = stored.length > 0 ? stored.map(part => JSON.parse(part.data)) : content ?? [];
    }
    result.messages.push({ ...row, data: JSON.stringify({ ...message, role: type }) });
    parts.forEach((part, ordinal) => result.parts.push({
      id: `${row.id}-${ordinal}`,
      message_id: row.id,
      session_id: row.session_id,
      time_created: row.time_created,
      time_updated: row.time_updated,
      data: JSON.stringify(toV1Part(part)),
    }));
  }
  return result;
}

function writeSessionTranscript(
  session: OpencodeSessionRow,
  { messages, parts: allParts }: OpencodeRows,
  filePath: string
): void {
  const partsByMessage = new Map<string, OpencodePartRow[]>();
  for (const part of allParts) {
    const list = partsByMessage.get(part.message_id) || [];
    list.push(part);
    partsByMessage.set(part.message_id, list);
  }

  const lines: string[] = [];
  lines.push(JSON.stringify({
    type: 'opencode_session',
    session: {
      id: session.id,
      projectID: session.project_id,
      slug: session.slug,
      directory: session.directory,
      title: session.title,
      version: session.version,
      agent: session.agent || undefined,
      model: safeParseJson(session.model),
      time: {
        created: session.time_created,
        updated: session.time_updated,
      },
    },
    project: {
      name: session.project_name || undefined,
      worktree: session.project_worktree || undefined,
    },
  }));

  for (const message of messages) {
    const parsedMessage = safeParseJson(message.data);
    const messageData = parsedMessage && typeof parsedMessage === 'object'
      ? parsedMessage as Record<string, unknown>
      : { raw: parsedMessage };
    const parts = (partsByMessage.get(message.id) || []).map(part => {
      const parsedPart = safeParseJson(part.data);
      const partData = parsedPart && typeof parsedPart === 'object'
        ? parsedPart as Record<string, unknown>
        : { raw: parsedPart };
      return {
        ...partData,
        id: part.id,
        sessionID: part.session_id,
        messageID: part.message_id,
        timeCreated: part.time_created,
        timeUpdated: part.time_updated,
      };
    });

    lines.push(JSON.stringify({
      type: 'opencode_message',
      sessionID: message.session_id,
      message: {
        ...messageData,
        id: message.id,
        sessionID: message.session_id,
        timeCreated: message.time_created,
        timeUpdated: message.time_updated,
      },
      parts,
    }));
  }

  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tempPath = `${filePath}.tmp.${process.pid}`;
  fs.writeFileSync(tempPath, `${lines.join('\n')}\n`, 'utf-8');
  fs.renameSync(tempPath, filePath);
  const mtime = dateFromMillis(session.time_updated);
  fs.utimesSync(filePath, mtime, mtime);
}

export function exportOpencodeSessions(options: {
  dbPath?: string;
  transcriptDir?: string;
} = {}): OpencodeExportResult {
  const dbPath = options.dbPath || getOpencodeDbPath();
  const transcriptDir = options.transcriptDir || getOpencodeTranscriptDir();
  const result: OpencodeExportResult = {
    exported: 0,
    skipped: 0,
    errors: [],
    dbPath,
    transcriptDir,
  };

  if (!fs.existsSync(dbPath)) {
    return result;
  }

  const db = new Database(dbPath, { readonly: true, fileMustExist: true });
  try {
    const hasV1 = ['session', 'message', 'part'].every(table => tableExists(db, table));
    const hasV2 = ['session_v2', 'session_message', 'session_part'].every(table => tableExists(db, table));
    if (!hasV1 && !hasV2) {
      return result;
    }

    const sessions = db.prepare(`
      SELECT
        s.id,
        s.project_id,
        s.slug,
        s.directory,
        s.title,
        s.version,
        s.time_created,
        s.time_updated,
        s.agent,
        s.model,
        p.name AS project_name,
        p.worktree AS project_worktree
      FROM ${hasV2 ? 'session_v2' : 'session'} s
      LEFT JOIN project p ON p.id = s.project_id
      ORDER BY s.time_updated, s.id
    `).all() as OpencodeSessionRow[];

    const v1Sessions = new Set<string>();
    if (hasV1 && hasV2) {
      const rows = db.prepare('SELECT id FROM session').all() as { id: string }[];
      for (const row of rows) v1Sessions.add(row.id);
    }

    for (const session of sessions) {
      try {
        const filePath = getOpencodeTranscriptFilePath(transcriptDir, {
          sessionId: session.id,
          directory: session.directory,
        });
        if (!shouldExportSession(filePath, session.time_updated)) {
          result.skipped++;
          continue;
        }
        let rows: OpencodeRows;
        if (!hasV2) {
          rows = loadV1Rows(db, session.id);
        } else if (!v1Sessions.has(session.id)) {
          rows = loadV2Rows(db, session.id);
        } else {
          // v2 copies a v1 session's messages only partly. Keep the v1 rows first and append the
          // v2 rows they lack, so earlier transcript lines (the indexer's high-water mark) never move.
          rows = loadV1Rows(db, session.id);
          const seen = new Set(rows.messages.map(message => message.id));
          const added = loadV2Rows(db, session.id);
          const kept = new Set(added.messages.filter(message => !seen.has(message.id)).map(message => message.id));
          rows.messages.push(...added.messages.filter(message => kept.has(message.id)));
          rows.parts.push(...added.parts.filter(part => kept.has(part.message_id)));
        }
        writeSessionTranscript(session, rows, filePath);
        result.exported++;
      } catch (error) {
        result.errors.push({
          sessionId: session.id,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }
  } catch (error) {
    result.errors.push({
      error: error instanceof Error ? error.message : String(error),
    });
  } finally {
    db.close();
  }

  return result;
}
