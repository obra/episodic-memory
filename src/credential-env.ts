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
export const STRIPPED_CREDENTIAL_ENV: readonly string[] = ['ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN'];

/** The `apiKeySource` values of the SDK init message that are not an API key. */
const NON_KEY_SOURCES: ReadonlySet<string> = new Set(['none', 'oauth']);

/** A copy of `env` without the `STRIPPED_CREDENTIAL_ENV` variables. `env` itself is not changed. */
export function withoutCredentials(env: Record<string, string | undefined>): Record<string, string | undefined> {
  const copy: Record<string, string | undefined> = { ...env };
  for (const name of STRIPPED_CREDENTIAL_ENV) delete copy[name];
  return copy;
}

/** True when an SDK init `apiKeySource` value means that the subprocess would bill an API key. */
export function isApiKeySource(source: unknown): boolean {
  return typeof source === 'string' && !NON_KEY_SOURCES.has(source);
}

/**
 * The warn line of a run that uses the explicit token opt-in `EPISODIC_MEMORY_API_TOKEN`.
 * The line names the variable and never its value. Returns null when the variable is absent or empty.
 */
export function apiTokenWarning(env: Record<string, string | undefined>): string | null {
  return env.EPISODIC_MEMORY_API_TOKEN
    ? 'WARN: EPISODIC_MEMORY_API_TOKEN is set, so this run bills the Anthropic API key'
    : null;
}
