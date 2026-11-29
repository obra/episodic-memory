/**
 * Local-model summarizer backend (Ollama): the default. EPISODIC_MEMORY_SUMMARIZER_BACKEND=claude selects the Claude
 * subscription backend instead.
 *
 * WHY. Thousands of archived conversations have no summary, and summarising them through the
 * Claude SDK is thousands of billed calls. A local model does the same job at no cost; the summary
 * only feeds search display, so a small quality gap is an acceptable trade.
 *
 * Env:
 * - EPISODIC_MEMORY_OLLAMA_URL     base URL (default http://localhost:11434). Same rule as the API
 *                                  base URL: https anywhere, http ONLY on loopback. To use a model
 *                                  on another machine, tunnel it (ssh -L 11434:localhost:11434).
 * - EPISODIC_MEMORY_OLLAMA_MODEL   REQUIRED. No default: a shared Ollama host holds one model, so
 *                                  an implicit default would evict whatever another client loaded.
 * - EPISODIC_MEMORY_OLLAMA_MAX_PROMPT_CHARS  prompt character budget (default 24000, fits 8k ctx).
 * - EPISODIC_MEMORY_API_TIMEOUT_MS  per-call timeout, shared with the Claude backend (default 120 s).
 */

import { validateApiBaseUrl } from './api-endpoint.js';
import { gpuReservationBlock } from './gpu-reservation.js';
import { envPositiveInt, OLLAMA_MAX_PROMPT_CHARS_DEFAULT } from './constants.js';

/**
 * The ollama backend has no model: `EPISODIC_MEMORY_OLLAMA_MODEL` is unset or blank.
 * The ollama backend is the default, so an unconfigured install defers its summaries and counts no attempt.
 */
export class OllamaModelMissingError extends Error {
  /** The one-line reason for the logs and the sync report. */
  readonly detail: string;

  constructor() {
    const detail =
      'EPISODIC_MEMORY_OLLAMA_MODEL is required for the ollama summarizer backend (the default); ' +
      'set a local model, or set EPISODIC_MEMORY_SUMMARIZER_BACKEND=claude';
    super(detail);
    this.name = 'OllamaModelMissingError';
    this.detail = detail;
  }
}

/**
 * Another agent reserves the shared GPU.
 * `callOllama` therefore does not load a model now.
 * A reservation is not a summary failure: callers leave the work queued and do not count an attempt.
 */
export class GpuReservedError extends Error {
  /** The reservation message: who holds the GPU. */
  readonly detail: string;

  constructor(detail: string) {
    super(`GPU reserved, summary deferred: ${detail}`);
    this.name = 'GpuReservedError';
    this.detail = detail;
  }
}

/** The error codes that mean the endpoint cannot be reached. Every other fetch rejection counts as a failed attempt. */
const OUTAGE_CODES = new Set(['ECONNREFUSED', 'ENOTFOUND', 'EAI_AGAIN', 'EHOSTUNREACH', 'ENETUNREACH', 'UND_ERR_CONNECT_TIMEOUT']);

/** The HTTP statuses that mean the endpoint or its gateway is down. */
const OUTAGE_STATUSES = new Set([502, 503, 504]);

/**
 * Lower-case substrings of an HTTP 500 body that mean the server could not start the model.
 * The match ignores letter case. A 500 with any other body is a failed attempt.
 */
const OLLAMA_START_FAILURE_TEXTS = ['error starting llama-server'];

/** The most characters of an error body that a message carries. */
const OLLAMA_ERROR_EXCERPT_MAX_CHARS = 200;

/** The start of every `OllamaUnavailableError` message. `ollamaOutageHost` reads the host after it. */
export const OLLAMA_UNAVAILABLE_PREFIX = 'Ollama endpoint ';

/**
 * Returns the outage code of a fetch rejection, or null.
 * The function reads `err.code`, `err.cause.code` and the code of each entry of `err.cause.errors`.
 * Node gives an AggregateError there when `localhost` resolves to two addresses.
 */
function outageCode(err: unknown): string | null {
  const e = err as { code?: unknown; cause?: { code?: unknown; errors?: unknown } } | null;
  const codes: unknown[] = [e?.code, e?.cause?.code];
  if (Array.isArray(e?.cause?.errors)) for (const x of e.cause.errors) codes.push((x as { code?: unknown })?.code);
  for (const c of codes) if (typeof c === 'string' && OUTAGE_CODES.has(c)) return c;
  return null;
}

/** Returns true when an HTTP error reply means the endpoint is down or cannot start the model. */
function isOutageReply(status: number, body: string): boolean {
  if (OUTAGE_STATUSES.has(status)) return true;
  if (status !== 500) return false;
  const lower = body.toLowerCase();
  return OLLAMA_START_FAILURE_TEXTS.some((text) => lower.includes(text));
}

/** Reads the body of an error reply. Returns an empty string when the body cannot be read. */
async function readErrorBody(res: Response): Promise<string> {
  try {
    return await res.text();
  } catch {
    return '';
  }
}

/** Describes a fetch rejection for the thrown error, with the cause code and message when present. */
function fetchFailureReason(err: unknown): string {
  const e = err as { message?: unknown; cause?: { code?: unknown; message?: unknown } } | null;
  const base = typeof e?.message === 'string' ? e.message : 'fetch failed';
  const code = typeof e?.cause?.code === 'string' ? e.cause.code : '';
  const causeMessage = typeof e?.cause?.message === 'string' ? e.cause.message : '';
  const cause = [code, causeMessage].filter(Boolean).join(': ');
  return cause ? `${base} (cause ${cause})` : base;
}

/**
 * Returns the endpoint of an outage deferral detail, or null when the detail is not an outage.
 *
 * @param detail - A deferral detail, for example `summariesDeferred` of a sync result.
 */
export function ollamaOutageHost(detail: string | null | undefined): string | null {
  if (!detail || !detail.startsWith(OLLAMA_UNAVAILABLE_PREFIX)) return null;
  const host = detail.slice(OLLAMA_UNAVAILABLE_PREFIX.length).split(' ')[0];
  return host || null;
}

/** Returns the configured Ollama model name, or an empty string when the variable is unset. */
export function ollamaModelName(): string {
  return (process.env.EPISODIC_MEMORY_OLLAMA_MODEL || '').trim();
}

/**
 * The Ollama endpoint cannot be reached: the fetch rejects with a code in `OUTAGE_CODES`.
 * The endpoint is down for every call, so callers defer the work and count no attempt.
 * It also covers an HTTP 502, 503 or 504, and an HTTP 500 whose body reports a model start failure.
 * A timeout, any other HTTP error, an empty reply and any other fetch rejection are not this error: they count as failed attempts.
 */
export class OllamaUnavailableError extends Error {
  /** The one-line reason for the logs and the sync report. */
  readonly detail: string;

  constructor(detail: string) {
    super(detail);
    this.name = 'OllamaUnavailableError';
    this.detail = detail;
  }
}

/**
 * Returns `claude` when `EPISODIC_MEMORY_SUMMARIZER_BACKEND` is `claude`, ignoring letter case and surrounding spaces.
 *
 * Returns `ollama` (the local default) for every other value, including an unset variable.
 * The claude backend runs on the Claude subscription login only; no backend bills an API key.
 */
export function summarizerBackend(): 'claude' | 'ollama' {
  return (process.env.EPISODIC_MEMORY_SUMMARIZER_BACKEND || '').trim().toLowerCase() === 'claude'
    ? 'claude'
    : 'ollama';
}

/** Drop <think>...</think> blocks that a reasoning model may emit before its answer. */
export function stripThinking(text: string): string {
  return text.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
}

/**
 * Per-call overrides for `callOllama`.
 *
 * `maxPromptChars` and `timeoutMs` replace the environment defaults. `fetchImpl` replaces the global `fetch`, so a test can pass a fake.
 * `requireSummaryBlock` (default true) makes the call refuse a reply that has no `<summary>` block.
 * Set it to false for a prompt that does not ask for that block, such as a digest or learn prompt.
 */
export interface OllamaCallOptions {
  fetchImpl?: typeof fetch;
  maxPromptChars?: number;
  timeoutMs?: number;
  requireSummaryBlock?: boolean;
}

/**
 * The prompt cap of the Ollama backend: `EPISODIC_MEMORY_OLLAMA_MAX_PROMPT_CHARS`, default 24000.
 *
 * `callOllama` cuts every prompt to this length, and `promptBudgetChars` builds prompts within it.
 */
export function ollamaMaxPromptChars(): number {
  return envPositiveInt('EPISODIC_MEMORY_OLLAMA_MAX_PROMPT_CHARS', OLLAMA_MAX_PROMPT_CHARS_DEFAULT);
}

/**
 * Sends a summarizer prompt to an Ollama server and returns the reply text without `<think>` blocks.
 *
 * The call throws `GpuReservedError` while another agent holds the shared GPU.
 * The call throws when `EPISODIC_MEMORY_OLLAMA_MODEL` is unset or blank.
 * The call throws `OllamaUnavailableError` for an HTTP 502, 503 or 504, and for an HTTP 500 whose body matches `OLLAMA_START_FAILURE_TEXTS`.
 * The call throws a plain error for any other HTTP status that is not OK.
 * The call throws when the server URL fails validation.
 * The call throws when the reply is empty.
 * The call also throws when the reply has no `<summary>` block, unless `requireSummaryBlock` is false.
 * The call throws when the request runs longer than `timeoutMs`.
 * The call throws `OllamaUnavailableError` when the fetch rejects with a connection error code (`OUTAGE_CODES`).
 *
 * The function cuts the prompt to the character budget before the function sends the request.
 *
 * @param prompt The complete summarizer prompt.
 * @param opts Per-call overrides. See `OllamaCallOptions`.
 */
export async function callOllama(prompt: string, opts: OllamaCallOptions = {}): Promise<string> {
  const reserved = gpuReservationBlock();
  if (reserved) throw new GpuReservedError(reserved);
  const model = ollamaModelName();
  if (!model) throw new OllamaModelMissingError();
  const check = validateApiBaseUrl(process.env.EPISODIC_MEMORY_OLLAMA_URL || 'http://localhost:11434');
  if (!check.ok) {
    throw new Error(`EPISODIC_MEMORY_OLLAMA_URL rejected: ${check.reason}`);
  }

  const maxChars = opts.maxPromptChars ?? ollamaMaxPromptChars();
  const timeoutMs = opts.timeoutMs ?? envPositiveInt('EPISODIC_MEMORY_API_TIMEOUT_MS', 120000);
  const doFetch = opts.fetchImpl ?? fetch;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const base = check.url.replace(/\/+$/, '');
    let res: Response;
    try {
      res = await doFetch(`${base}/api/generate`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          model,
          prompt: prompt.slice(0, maxChars),
          stream: false,
          think: false,
          options: { temperature: 0 },
        }),
        signal: controller.signal,
      });
    } catch (err) {
      // A timeout keeps its plain error (the outer catch). Only a connection error code is an outage.
      // Every other rejection counts as a failed attempt. Its message names the cause code, and the original error is kept as `cause`.
      if (controller.signal.aborted) throw err;
      const code = outageCode(err);
      if (!code) throw new Error(`Ollama call failed: ${fetchFailureReason(err)}`, { cause: err });
      const cause = (err as { cause?: { message?: string } })?.cause;
      const reason = cause?.message || (err as Error)?.message || code;
      throw new OllamaUnavailableError(`${OLLAMA_UNAVAILABLE_PREFIX}${base} is unreachable: ${reason.includes(code) ? reason : `${reason} (${code})`}`);
    }
    if (!res.ok) {
      const body = await readErrorBody(res);
      const excerpt = body.replace(/\s+/g, ' ').trim().slice(0, OLLAMA_ERROR_EXCERPT_MAX_CHARS);
      if (isOutageReply(res.status, body)) {
        throw new OllamaUnavailableError(`${OLLAMA_UNAVAILABLE_PREFIX}${base} returned HTTP ${res.status}: ${excerpt}`.trimEnd());
      }
      throw new Error(`Ollama call failed with HTTP ${res.status} ${excerpt}`.trim());
    }
    const body: any = await res.json();
    const text = stripThinking(typeof body?.response === 'string' ? body.response : '');
    if (!text) throw new Error('Ollama returned an empty response');
    // Every conversation-summary prompt asks for <summary></summary>. A reply without them is a model that
    // continued the transcript or emitted junk (measured on qwen2.5vl:3b). The shared extractor would
    // store it verbatim as a summary, so refuse it here and let the retry/give-up path record it.
    // Digest and learn prompts ask for other formats, and their own parsers check the reply.
    if (opts.requireSummaryBlock !== false && !/<summary>[\s\S]*?<\/summary>/i.test(text)) {
      throw new Error('Ollama reply has no <summary></summary> block');
    }
    return text;
  } catch (err) {
    if (controller.signal.aborted) throw new Error(`Ollama call timed out after ${timeoutMs}ms`);
    throw err;
  } finally {
    clearTimeout(timer);
  }
}
