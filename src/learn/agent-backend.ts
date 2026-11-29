/**
 * The model backend of the learn agent calls, and the billing guard.
 *
 * Two backends exist, and neither uses an API key:
 *
 * - `ollama` (the default): the SDK subprocess talks to the Anthropic Messages endpoint of a local
 *   Ollama server (`EPISODIC_MEMORY_OLLAMA_URL`). The call costs no money, so its cost is charged as $0.
 * - `claude` (opt-in, `EPISODIC_MEMORY_LEARN_BACKEND=claude`): the subprocess uses the Claude
 *   subscription login.
 *
 * The child environment never carries an Anthropic credential variable from the parent
 * (`STRIPPED_CREDENTIAL_ENV`). The removal is not configurable. The parent environment and the
 * user variables stay unchanged. The SDK init message names the credential source (`apiKeySource`).
 * A run refuses to continue when that source is an API key.
 */

import { validateApiBaseUrl } from '../api-endpoint.js';
import { gpuReservationBlock } from '../gpu-reservation.js';
import { isApiKeySource, STRIPPED_CREDENTIAL_ENV, withoutCredentials } from '../credential-env.js';
import { learnConfig, type LearnBackend } from './learn-config.js';

export { isApiKeySource, STRIPPED_CREDENTIAL_ENV };

/**
 * The bearer value that the ollama backend sends to the local server.
 * Ollama ignores it. It exists so that the SDK subprocess does not fall back to the subscription login
 * and send that login to the local server.
 */
export const OLLAMA_PLACEHOLDER_TOKEN = 'ollama-local';

/** A learn run must stop: the billing guard refused, the GPU is reserved, or the backend is not configured. */
export class LearnStop extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LearnStop';
  }
}

/** The base URL of the local Ollama server, validated by the rule of the summarizer API base URL. */
export function ollamaBaseUrl(env: Record<string, string | undefined> = process.env): string {
  const raw = (env.EPISODIC_MEMORY_OLLAMA_URL || 'http://localhost:11434').trim();
  const check = validateApiBaseUrl(raw);
  if (!check.ok) throw new LearnStop(`EPISODIC_MEMORY_OLLAMA_URL rejected: ${check.reason}`);
  return check.url;
}

/**
 * The environment of one learn agent subprocess.
 *
 * The function copies `base`, removes every `STRIPPED_CREDENTIAL_ENV` variable, and for the ollama
 * backend points the subprocess at the local server. `base` itself is not changed.
 */
export function learnAgentEnv(
  base: Record<string, string | undefined>,
  backend: LearnBackend
): Record<string, string | undefined> {
  const env = withoutCredentials(base);
  if (backend === 'ollama') {
    env.ANTHROPIC_BASE_URL = ollamaBaseUrl(base);
    env.ANTHROPIC_AUTH_TOKEN = OLLAMA_PLACEHOLDER_TOKEN;
    env.CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC = '1';
  }
  return env;
}

/** The model that one agent call uses: the configured local model for ollama, else the requested model. */
export function learnAgentModel(backend: LearnBackend, ollamaModel: string, requested: string): string {
  if (backend === 'claude') return requested;
  if (!ollamaModel) {
    throw new LearnStop(
      'the ollama learn backend needs EPISODIC_MEMORY_LEARN_OLLAMA_MODEL or EPISODIC_MEMORY_OLLAMA_MODEL'
    );
  }
  return ollamaModel;
}

/** Throws `LearnStop` when the ollama backend would compete with a fleet GPU reservation. */
export function assertGpuFree(backend: LearnBackend, block: () => string | null = gpuReservationBlock): void {
  if (backend !== 'ollama') return;
  const held = block();
  if (held) throw new LearnStop(`${held}; the local model call was not sent`);
}

/**
 * The most one agent call can cost, reserved from the USD budget before the call.
 * A local call costs no money, so the ollama backend reserves $0. The claude backend reserves the per-call SDK cap.
 */
export function callEstimateUsd(perCallCapUsd: number, backend: LearnBackend = learnConfig().backend): number {
  return backend === 'ollama' ? 0 : perCallCapUsd;
}

let refusal: string | null = null;

/**
 * Remember the billing refusal for the rest of the process.
 * Every later `runAgent` call then stops before it starts a subprocess.
 */
export function recordRefusal(message: string): LearnStop {
  refusal = message;
  return new LearnStop(message);
}

/** Throws the remembered billing refusal, if any. */
export function assertNotRefused(): void {
  if (refusal !== null) throw new LearnStop(refusal);
}

let announced = false;

/**
 * Write the backend, the model and the credential source once per process, to stderr.
 * The learn log copies stderr, so the line proves the billing path of each run.
 */
export function announceBackend(
  backend: LearnBackend,
  model: string,
  apiKeySource: unknown,
  write: (line: string) => void = line => process.stderr.write(line)
): void {
  if (announced) return;
  announced = true;
  write(`episodic-memory learn: backend=${backend} model=${model} apiKeySource=${String(apiKeySource ?? 'unknown')}\n`);
}

/** Test seam: forget that the line was written. */
export function resetAnnounceForTest(): void {
  announced = false;
  refusal = null;
}
