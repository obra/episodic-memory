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
const FALSY = new Set(['0', 'false', 'no', 'off']);
/**
 * Return true when secret redaction is enabled.
 *
 * Read the `EPISODIC_MEMORY_REDACT_SECRETS` variable on each call. Redaction is on unless the variable is
 * `0`, `false`, `no` or `off`. Case and surrounding spaces do not matter.
 */
export function isSecretRedactionEnabled() {
    const raw = process.env.EPISODIC_MEMORY_REDACT_SECRETS;
    if (!raw)
        return true;
    return !FALSY.has(raw.trim().toLowerCase());
}
/**
 * Token-shaped patterns commonly pasted into coding-agent chats.
 * Order matters for overlapping shapes; more specific patterns first.
 */
const SECRET_PATTERNS = [
    // GitHub tokens (classic + fine-grained + OAuth/user/server-to-server)
    { name: 'github', re: /\bgh[pousr]_[A-Za-z0-9_]{20,}\b/g },
    // GitHub fine-grained PATs
    { name: 'github_pat', re: /\bgithub_pat_[A-Za-z0-9_]{20,}\b/g },
    // OpenAI / Anthropic-style secret keys
    { name: 'sk', re: /\bsk-[A-Za-z0-9_-]{20,}\b/g },
    { name: 'sk_ant', re: /\bsk-ant-[A-Za-z0-9_-]{20,}\b/g },
    // npm tokens
    { name: 'npm', re: /\bnpm_[A-Za-z0-9]{20,}\b/g },
    // AWS access key ids
    { name: 'aws_key', re: /\b(AKIA|ASIA)[A-Z0-9]{16}\b/g },
    // Slack tokens
    { name: 'slack', re: /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/g },
    // Google API keys
    { name: 'google', re: /\bAIza[0-9A-Za-z_-]{20,}\b/g },
    // Stripe
    { name: 'stripe', re: /\b(sk|rk|pk)_(live|test)_[A-Za-z0-9]{16,}\b/g },
    // JWT (three base64url segments)
    {
        name: 'jwt',
        re: /\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g,
    },
    // Generic bearer / authorization header values on a line
    {
        name: 'bearer',
        // `[ \t]+`, not `\s+`: the value is on the same line, so the rule never eats the next line.
        re: /\bBearer[ \t]+[A-Za-z0-9\-._~+/]+=*/gi,
    },
];
const REDACTED = '[redacted]';
/**
 * Replace known secret-shaped substrings with `[redacted]`.
 * Idempotent for already-redacted text.
 */
export function redactSecrets(text) {
    if (!text)
        return text;
    let out = text;
    for (const { re } of SECRET_PATTERNS) {
        // Reset lastIndex for global regexes reused across calls
        re.lastIndex = 0;
        out = out.replace(re, REDACTED);
    }
    return out;
}
/** Redact unless the setting switches redaction off; then return the text unchanged. */
export function maybeRedactSecrets(text) {
    if (!isSecretRedactionEnabled())
        return text;
    return redactSecrets(text);
}
/** Redact every string value of a parsed JSON value. Keys and non-string values stay as they are. */
function redactValue(value) {
    if (typeof value === 'string')
        return redactSecrets(value);
    if (Array.isArray(value))
        return value.map(redactValue);
    if (value && typeof value === 'object') {
        const out = {};
        for (const [k, v] of Object.entries(value))
            out[k] = redactValue(v);
        return out;
    }
    return value;
}
/**
 * Redact the secrets in the text of a JSONL transcript.
 *
 * A line that parses as JSON is redacted value by value, because a word boundary does not match after a JSON
 * escape such as a backslash-n. A line that holds no secret stays byte for byte as it was. A line that does not
 * parse is redacted as plain text. The line count and the line ends (LF or CRLF) stay the same.
 */
export function redactJsonl(text) {
    return text
        .split('\n')
        .map((raw) => {
        const cr = raw.endsWith('\r') ? '\r' : '';
        const line = cr ? raw.slice(0, -1) : raw;
        if (!line)
            return raw;
        try {
            const parsed = JSON.parse(line);
            const rewritten = JSON.stringify(redactValue(parsed));
            // A secret-free line keeps its bytes, so a transcript without secrets copies unchanged.
            return (rewritten === JSON.stringify(parsed) ? line : rewritten) + cr;
        }
        catch {
            return redactSecrets(line) + cr;
        }
    })
        .join('\n');
}
