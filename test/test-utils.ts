import fs from 'fs';
import path from 'path';
import os from 'os';
import Database from 'better-sqlite3';

/**
 * Suppress console output during test execution
 */
export function suppressConsole(): () => void {
  const originalLog = console.log;
  const originalError = console.error;
  const originalWarn = console.warn;

  console.log = () => {};
  console.error = () => {};
  console.warn = () => {};

  return () => {
    console.log = originalLog;
    console.error = originalError;
    console.warn = originalWarn;
  };
}

/**
 * Store a transcript where `claude --resume` looks for a session started in
 * `cwd`: <claude dir>/projects/<encoded cwd>/<sessionId>.jsonl.
 */
export function writeClaudeTranscript(cwd: string, sessionId: string): void {
  const claudeDir = process.env.CLAUDE_CONFIG_DIR!; // isolated by setup-isolated-config.ts
  const folder = fs.realpathSync(cwd).replace(/[^a-zA-Z0-9]/g, '-');
  const projectDir = path.join(claudeDir, 'projects', folder);
  fs.mkdirSync(projectDir, { recursive: true });
  fs.writeFileSync(path.join(projectDir, `${sessionId}.jsonl`), '');
}

/** Create a working directory from which `sessionId` can be resumed. */
export function createResumableCwd(sessionId: string): string {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'episodic-memory-resume-'));
  writeClaudeTranscript(cwd, sessionId);
  return cwd;
}

/**
 * Create a temporary test database that will be cleaned up automatically
 */
export function createTestDb(): { db: Database.Database; cleanup: () => void } {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'episodic-memory-test-'));
  const dbPath = path.join(tmpDir, 'test.db');

  const db = new Database(dbPath);

  const cleanup = () => {
    try {
      db.close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch (e) {
      // Ignore cleanup errors
    }
  };

  return { db, cleanup };
}

/**
 * Get path to test fixture file
 */
export function getFixturePath(filename: string): string {
  return path.join(__dirname, 'fixtures', filename);
}

/**
 * Read a test fixture file
 */
export function readFixture(filename: string): string {
  return fs.readFileSync(getFixturePath(filename), 'utf-8');
}

/**
 * Count lines in a file
 */
export function countLines(filePath: string): number {
  const content = fs.readFileSync(filePath, 'utf-8');
  return content.trim().split('\n').length;
}
