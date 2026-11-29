/**
 * The API-key guard of every Claude Agent SDK subprocess: the summarizer, the digest and the learn agent.
 *
 * No subprocess of this package bills an Anthropic API key. Two rules hold:
 *
 * 1. The child environment never carries an Anthropic credential variable (`STRIPPED_CREDENTIAL_ENV`).
 *    The removal is not configurable. The parent environment and the user variables keep their values.
 * 2. The SDK init message names the credential source (`apiKeySource`). A caller stops the call when
 *    `isApiKeySource` is true for that value, before the first model request.
 *
 * Imports nothing, so every entry point can use it.
 */
/** The credential variables that never reach an SDK subprocess. */
export declare const STRIPPED_CREDENTIAL_ENV: readonly string[];
/** A copy of `env` without the `STRIPPED_CREDENTIAL_ENV` variables. `env` itself is not changed. */
export declare function withoutCredentials(env: Record<string, string | undefined>): Record<string, string | undefined>;
/** True when an SDK init `apiKeySource` value means that the subprocess would bill an API key. */
export declare function isApiKeySource(source: unknown): boolean;
/**
 * The warn line of a run that uses the explicit token opt-in `EPISODIC_MEMORY_API_TOKEN`.
 * The line names the variable and never its value. Returns null when the variable is absent or empty.
 */
export declare function apiTokenWarning(env: Record<string, string | undefined>): string | null;
