/**
 * The fleet GPU reservation.
 *
 * One GPU serves every agent on the fleet. A benchmark that holds the GPU takes an exclusive
 * reservation by writing a JSON file. While the file names a holder, no other client may load a
 * model: a second model evicts the benchmark model or slows its decode, and the benchmark numbers
 * are worthless. The ollama summarizer backend loads a model, so it must check the file first.
 *
 * The rules match the other readers of the same file (the llm-wiki pipeline, the rlm skill, the
 * ollama-mcp tools):
 * - A missing file is FREE. The fleet releases the GPU by renaming the file.
 * - A file that parses but names no usable holder is RESERVED by `unknown`. Only a missing file is FREE.
 * - A file that cannot be read, or is not valid JSON, is RESERVED. A false "reserved" skips one
 *   sync. A false "free" ruins the benchmark of another agent.
 * - The text `null` is not valid JSON for this purpose: it parses, and a reader that only looks for
 *   a holder would call it free. The other readers treat it as RESERVED, so this reader does too.
 *   A number, a string or an array also parses and has no holder, so it is RESERVED too.
 * - An `expected_end` in the past is information, not an expiry. Only the holder releases.
 *
 * `FLEET_GPU_RESERVATION` overrides the path, so tests never read the real file.
 */

import { readFileSync } from 'node:fs';

/**
 * The fleet GPU reservation, as `readGpuReservation` returns it.
 *
 * `readGpuReservation` returns a value of this type while the GPU is held. The function also returns a value of this type when the reservation file cannot be read. In that case `holder` is `unknown`, and `fault` names the cause.
 */
export interface GpuReservation {
  /** The session or job that holds the GPU. "unknown" when the file could not be read. */
  holder: string;
  /** Free text from the holder: what it runs. */
  why?: string;
  /** ISO timestamp the reservation began. */
  since?: string;
  /** ISO timestamp the holder expects to finish. An estimate, not a guarantee. */
  expectedEnd?: string;
  /** Set when the file could not be read or parsed. The holder is then "unknown". */
  fault?: string;
}

/**
 * Return the path of the fleet GPU reservation file.
 *
 * The `FLEET_GPU_RESERVATION` environment variable sets the path. The function returns `null` when the variable is empty or unset. The package holds no default path, so the GPU is then never reserved.
 */
export function reservationPath(): string | null {
  return process.env.FLEET_GPU_RESERVATION || null;
}

/**
 * Return the current GPU reservation, or `null` when the GPU is free.
 *
 * The function returns `null` when the file is missing or names no holder.
 * The function returns a reservation with `holder` set to `unknown` when the file cannot be read.
 * The same result applies when the file is not valid JSON or parses to `null`.
 * The `fault` field names the cause.
 */
export function readGpuReservation(): GpuReservation | null {
  let raw: string;
  try {
    const path = reservationPath();
    if (path === null) return null;
    raw = readFileSync(path, 'utf8');
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return null;
    return { holder: 'unknown', fault: `reservation file unreadable (${String(err)})` };
  }
  let data: Record<string, unknown> | null;
  try {
    data = JSON.parse(raw) as Record<string, unknown> | null;
  } catch {
    return { holder: 'unknown', fault: 'reservation file is not valid JSON' };
  }
  if (data === null) return { holder: 'unknown', fault: 'reservation file is not valid JSON' };
  const holder = typeof data.holder === 'string' ? data.holder.trim() : '';
  if (!holder) return { holder: 'unknown', fault: 'reservation file names no holder' };
  return {
    holder,
    why: typeof data.why === 'string' ? data.why : undefined,
    since: typeof data.since === 'string' ? data.since : undefined,
    expectedEnd: typeof data.expected_end === 'string' ? data.expected_end : undefined,
  };
}

/**
 * A message that says who holds the GPU while it is reserved, or `null` when it is free.
 * When the file could not be read, the message also names the cause and the path.
 * The cause and the path help a person find a stale or damaged file.
 */
export function gpuReservationBlock(): string | null {
  const held = readGpuReservation();
  if (held === null) return null;
  const fault = held.fault ? ` - ${held.fault}: ${reservationPath()}` : '';
  const until = held.expectedEnd ? `, expected free ${held.expectedEnd}` : '';
  return `fleet GPU reserved by ${held.holder}${fault}${until}`;
}
