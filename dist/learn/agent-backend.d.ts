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
import { isApiKeySource, STRIPPED_CREDENTIAL_ENV } from '../credential-env.js';
import { type LearnBackend } from './learn-config.js';
export { isApiKeySource, STRIPPED_CREDENTIAL_ENV };
/**
 * The bearer value that the ollama backend sends to the local server.
 * Ollama ignores it. It exists so that the SDK subprocess does not fall back to the subscription login
 * and send that login to the local server.
 */
export declare const OLLAMA_PLACEHOLDER_TOKEN = "ollama-local";
/** A learn run must stop: the billing guard refused, the GPU is reserved, or the backend is not configured. */
export declare class LearnStop extends Error {
    constructor(message: string);
}
/** The base URL of the local Ollama server, validated by the rule of the summarizer API base URL. */
export declare function ollamaBaseUrl(env?: Record<string, string | undefined>): string;
/**
 * The environment of one learn agent subprocess.
 *
 * The function copies `base`, removes every `STRIPPED_CREDENTIAL_ENV` variable, and for the ollama
 * backend points the subprocess at the local server. `base` itself is not changed.
 */
export declare function learnAgentEnv(base: Record<string, string | undefined>, backend: LearnBackend): Record<string, string | undefined>;
/** The model that one agent call uses: the configured local model for ollama, else the requested model. */
export declare function learnAgentModel(backend: LearnBackend, ollamaModel: string, requested: string): string;
/** Throws `LearnStop` when the ollama backend would compete with a fleet GPU reservation. */
export declare function assertGpuFree(backend: LearnBackend, block?: () => string | null): void;
/**
 * The most one agent call can cost, reserved from the USD budget before the call.
 * A local call costs no money, so the ollama backend reserves $0. The claude backend reserves the per-call SDK cap.
 */
export declare function callEstimateUsd(perCallCapUsd: number, backend?: LearnBackend): number;
/**
 * Remember the billing refusal for the rest of the process.
 * Every later `runAgent` call then stops before it starts a subprocess.
 */
export declare function recordRefusal(message: string): LearnStop;
/** Throws the remembered billing refusal, if any. */
export declare function assertNotRefused(): void;
/**
 * Write the backend, the model and the credential source once per process, to stderr.
 * The learn log copies stderr, so the line proves the billing path of each run.
 */
export declare function announceBackend(backend: LearnBackend, model: string, apiKeySource: unknown, write?: (line: string) => void): void;
/** Test seam: forget that the line was written. */
export declare function resetAnnounceForTest(): void;
