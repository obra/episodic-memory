/**
 * Secret redaction for ingested and returned conversation text.
 *
 * Redaction is ON by default. Set EPISODIC_MEMORY_REDACT_SECRETS to 0, false, no or off to switch it off.
 * Redaction is lossy for search recall on the redacted tokens themselves.
 *
 * Applied:
 * - when sync writes the archive copy of a transcript (see redactJsonl)
 * - at insert time (before embedding + DB write)
 * - at search-return time (covers rows indexed before redaction was on)
 */
/**
 * Return true when secret redaction is enabled.
 *
 * Read the `EPISODIC_MEMORY_REDACT_SECRETS` variable on each call. Redaction is on unless the variable is
 * `0`, `false`, `no` or `off`. Case and surrounding spaces do not matter.
 */
export declare function isSecretRedactionEnabled(): boolean;
/**
 * Replace known secret-shaped substrings with `[redacted]`.
 * Idempotent for already-redacted text.
 */
export declare function redactSecrets(text: string): string;
/** Redact unless the setting switches redaction off; then return the text unchanged. */
export declare function maybeRedactSecrets(text: string): string;
/**
 * Redact the secrets in the text of a JSONL transcript.
 *
 * A line that parses as JSON is redacted value by value, because a word boundary does not match after a JSON
 * escape such as a backslash-n. A line that holds no secret stays byte for byte as it was. A line that does not
 * parse is redacted as plain text. The line count and the line ends (LF or CRLF) stay the same.
 */
export declare function redactJsonl(text: string): string;
