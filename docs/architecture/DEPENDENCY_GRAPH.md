<!-- repo-map:no-verification -->
<!-- GENERATED FILE -- do not edit by hand.
     Regenerate with `repo-tools map`. -->

# episodic-memory - Dependency Graph

**Version**: 1.15.2

This document provides a comprehensive dependency graph of all files, components, imports, functions, and variables in the codebase.

---

## Table of Contents

1. [Overview](#overview)
2. [Package Dependencies](#package-dependencies)
3. [Cli Dependencies](#cli-dependencies)
4. [Root Dependencies](#root-dependencies)
5. [Entry Dependencies](#entry-dependencies)
6. [Learn Dependencies](#learn-dependencies)
7. [Dependency Matrix](#dependency-matrix)
8. [Circular Dependency Analysis](#circular-dependency-analysis)
9. [Visual Dependency Graph](#visual-dependency-graph)
10. [Summary Statistics](#summary-statistics)

---

<a id="overview"></a>
## Overview

The codebase is organized into the following modules:

- **cli**: 8 files
- **root**: 77 files
- **entry**: 1 file
- **learn**: 33 files

---

<a id="cli-dependencies"></a>

## Cli Dependencies

### `cli/digest-hook.js` - SessionStart hook: print the project digest and the learned block as additional context.

**Node.js Built-in Dependencies:**
| Module | Import |
|--------|--------|
| `fs` | `default` |
| `path` | `default` |

---

### `cli/ensure-deps.js` - Make node_modules usable before anything opens the database. Shared by the MCP wrapper and the

**Node.js Built-in Dependencies:**
| Module | Import |
|--------|--------|
| `child_process` | `spawnSync` |
| `fs` | `existsSync, readdirSync, rmSync, statSync, writeFileSync` |
| `path` | `join` |

**Exports:**
- Functions: `pruneOptionalWeight`, `ensureDeps`, `depsRepairLogEntry`
- Constants: `NPM_INSTALL_ARGS`

---

### `cli/episodic-memory.js` - `learn` opens the knowledge store on node:sqlite, which requires Node >= 22.16.0; `engines` only warns.

**Node.js Built-in Dependencies:**
| Module | Import |
|--------|--------|
| `url` | `fileURLToPath` |
| `path` | `dirname, join` |
| `fs` | `realpathSync` |

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./forward-child.js` | `runChild` | Import |

---

### `cli/forward-child.js` - The exit code of a forwarding entry point for one child status.

**Node.js Built-in Dependencies:**
| Module | Import |
|--------|--------|
| `child_process` | `spawn` |

**Exports:**
- Functions: `exitCodeFor`, `forward`, `runChild`

---

### `cli/index-conversations.js` - Ask a yes/no question on stdin. Resolves true for "yes", false for any other answer,

**Node.js Built-in Dependencies:**
| Module | Import |
|--------|--------|
| `url` | `fileURLToPath` |
| `path` | `dirname, join` |
| `fs` | `realpathSync` |
| `readline` | `createInterface` |

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./forward-child.js` | `runChild` | Import |

---

### `cli/mcp-server-wrapper.js` - Cross-platform wrapper script for MCP server that ensures dependencies are installed

**Node.js Built-in Dependencies:**
| Module | Import |
|--------|--------|
| `child_process` | `spawn` |
| `fs` | `existsSync` |
| `path` | `dirname, join` |
| `url` | `fileURLToPath` |

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./ensure-deps.js` | `ensureDeps` | Import |

---

### `cli/search-conversations.js` - realpathSync resolves an npm bin symlink to this file. The code then finds dist/ next to the real cli/.

**Node.js Built-in Dependencies:**
| Module | Import |
|--------|--------|
| `url` | `fileURLToPath` |
| `path` | `dirname, join` |
| `fs` | `realpathSync` |

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./forward-child.js` | `forward` | Import |

---

### `cli/sync-hook.js` - SessionStart hook entry point. Runs sync --background and logs failures to

**Node.js Built-in Dependencies:**
| Module | Import |
|--------|--------|
| `child_process` | `spawn, execFileSync` |
| `fs` | `default` |
| `path` | `default` |
| `url` | `fileURLToPath, pathToFileURL` |

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./ensure-deps.js` | `depsRepairLogEntry, ensureDeps` | Import |

---

<a id="root-dependencies"></a>

## Root Dependencies

### `src/api-endpoint.ts` - Validate custom summarizer API base URLs.

**Exports:**
- Types: `ApiBaseUrlValidation`
- Functions: `validateApiBaseUrl`

---

### `src/archive-path.ts` - Archive path confinement for the MCP `read` tool.

**Node.js Built-in Dependencies:**
| Module | Import |
|--------|--------|
| `fs` | `default` |
| `path` | `default` |
| `readline` | `default` |

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./paths.js` | `getArchiveDir` | Import |

**Exports:**
- Functions: `maxReadBytes`, `resolveArchiveJsonlPath`, `safeArchiveSummaryPath`, `readJsonlLines`
- Constants: `DEFAULT_MAX_READ_BYTES`

---

### `src/backfill-cli.ts` - Dependency-light imports first, as in sync-cli: the guard and help paths must exit fast.

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./paths.js` | `getArchiveDir` | Import |
| `./logging.js` | `getSyncLockPath` | Import |
| `./reentrancy.js` | `shouldSkipReentrantSync` | Import |
| `./lockfile.js` | `acquireRefreshedLock, releaseLock` | Import |
| `./cli-usage.js` | `positiveIntegerOption, refuseUsage` | Import |
| `./backfill.js` | `*` | Import |

---

### `src/backfill.ts` - Archive backfill: summarize conversations that sync can never reach.

**Node.js Built-in Dependencies:**
| Module | Import |
|--------|--------|
| `fs` | `default` |
| `path` | `default` |

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./paths.js` | `getExcludedProjects` | Import |
| `./gpu-reservation.js` | `gpuReservationBlock` | Import |
| `./ollama-backend.js` | `summarizerBackend` | Import |
| `./sync.js` | `extractSessionIdFromPath, isTerminalFailRecord, shouldSkipConversation, summarizeOneFile` | Import |
| `./summarizer.js` | `*` | Import |

**Exports:**
- Interfaces: `BackfillCandidate`, `BackfillOptions`, `BackfillResult`
- Functions: `selectBackfillCandidates`, `backfillArchive`, `batchVerdict`

---

### `src/claude-bin.ts` - Choose the Claude Code executable that the Agent SDK starts.

**Node.js Built-in Dependencies:**
| Module | Import |
|--------|--------|
| `child_process` | `spawnSync` |
| `fs` | `existsSync, readFileSync` |
| `module` | `createRequire` |
| `path` | `dirname, extname, isAbsolute, join` |

**Exports:**
- Classes: `ClaudeBinError`
- Interfaces: `ClaudeBinOptions`
- Functions: `resolveSdkDir`, `sdkFloor`, `bundledBinaryPresent`, `probeClaudeBin`, `claudeExecutableOption`
- Constants: `CLAUDE_BIN_ENV`, `PROBE_TIMEOUT_MS`

---

### `src/cli-usage.ts` - Prints one usage error line for a CLI command and exits with code 2.

**Exports:**
- Functions: `refuseUsage`, `positiveIntegerOption`

---

### `src/codex-hook-trust.ts` - The trust state that Codex reports for the episodic-memory hooks.

**Node.js Built-in Dependencies:**
| Module | Import |
|--------|--------|
| `child_process` | `spawn` |
| `readline` | `default` |

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./win-command.js` | `commandInvocation` | Import |

**Exports:**
- Types: `CodexHookTrustState`
- Functions: `trustStateFromHooksList`, `detectCodexHookTrustState`

---

### `src/codex-support.ts` - The minimum Codex CLI version that summarization requires.

**Exports:**
- Functions: `parseCodexCliVersion`, `compareSemver`, `versionMeetsMinimum`, `codexVersionRequirementMessage`
- Constants: `MIN_CODEX_VERSION`

---

### `src/constants.ts` - Marker text that identifies summarizer agent conversations.

**Exports:**
- Functions: `truncationNoticeFor`, `truncateForIndex`, `topicsEnabled`, `envPositiveInt`
- Constants: `SUMMARIZER_CONTEXT_MARKER`, `MAX_INDEXED_MESSAGE_BYTES`, `OLLAMA_MAX_PROMPT_CHARS_DEFAULT`, `CLAUDE_MAX_PROMPT_CHARS`, `TOPIC_DEFAULTS`

---

### `src/content-text.ts` - Helpers that read the message content of a transcript line. Imports nothing.

**Exports:**
- Functions: `extractContentText`, `safeParseJson`

---

### `src/credential-env.ts` - The API-key guard of every Claude Agent SDK subprocess: the summarizer, the digest and the learn agent.

**Exports:**
- Functions: `withoutCredentials`, `isApiKeySource`, `apiTokenWarning`
- Constants: `STRIPPED_CREDENTIAL_ENV`

---

### `src/db.ts` - The options for `openDatabase`.

**Node.js Built-in Dependencies:**
| Module | Import |
|--------|--------|
| `path` | `default` |
| `fs` | `default` |

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./sqlite.js` | `Database` | Import |
| `./types.js` | `ConversationExchange` | Import |
| `./paths.js` | `getDbPath, tryChmod` | Import |
| `./embedding-migration.js` | `EMBEDDING_VERSION` | Import |
| `./embedding-stack.js` | `embeddingStamp, stampEmptyIndex` | Import |
| `./constants.js` | `truncateForIndex` | Import |
| `./redact.js` | `maybeRedactSecrets` | Import |
| `./digest-db.js` | `ensureDigestSchema` | Import |

**Exports:**
- Interfaces: `OpenDatabaseOptions`
- Functions:

  ```text
  migrateSchema, migrateToolCallsCascade, ensureFts, upsertExchangeFts, deleteExchangeFts,
  registerVectorFunctions, ensureVectorTable, migrateVec0Vectors, openDatabase, openDatabaseReadonly,
  initDatabase, getSharedReaderDatabase, closeSharedReaderDatabase, insertExchange, getAllExchanges,
  getFileLastIndexed, getMaxIndexedLine, getFreelistInfo, vacuumDatabase, deleteExchange,
  deleteExchangesForArchive
  ```


---

### `src/deferral.ts` - The errors that defer model work instead of failing it.

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./claude-bin.js` | `ClaudeBinError` | Import |
| `./ollama-backend.js` | `GpuReservedError, OllamaModelMissingError, OllamaUnavailableError` | Import |

**Exports:**
- Classes: `ClaudeAuthError`
- Functions: `isClaudeAuthFailure`, `deferralDetail`

---

### `src/deps-health.ts` - node_modules health check shared by the MCP wrapper, the SessionStart sync hook and `doctor`.

**Node.js Built-in Dependencies:**
| Module | Import |
|--------|--------|
| `fs` | `existsSync, readdirSync, readFileSync, statSync` |
| `path` | `dirname, join` |

**Exports:**
- Functions: `onnxBindingPath`, `onnxBindingState`, `brokenSentinelPackages`, `nodeModulesIsHealthy`, `repairPlan`
- Constants: `JS_SENTINELS`, `ONNX_BINDING`, `DEP_SENTINELS`

---

### `src/derived-text.ts` - Remove the stored digest lines that cite a removed exchange.

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./sqlite.js` | `Database` | Import (type-only) |
| `./digest-db.js` | `citedExchangeIds` | Import |
| `./topic-format.js` | `dropStatementsCiting` | Import |
| `./topic-db.js` | `installTopicEdit` | Import |

**Exports:**
- Interfaces: `DerivedTextResult`
- Functions: `dropLinesCiting`, `removeDerivedText`

---

### `src/digest-compress.ts` - Options for `compressDigest`. Each field is optional and replaces its default.

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./sqlite.js` | `Database` | Import (type-only) |
| `./constants.js` | `envPositiveInt` | Import |
| `./summarizer.js` | `callDigestModel, digestModelLabel` | Import |
| `./deferral.js` | `deferralDetail` | Import |
| `./digest-prompts.js` | `buildCompressPrompt` | Import |
| `./digest-validate.js` | `parseCitedLines, redactEntryText` | Import |
| `./digest-db.js` | `insertDigestEntry, listActiveByTier, supersede, DigestEntry, DigestTier` | Import |

**Exports:**
- Interfaces: `CompressOptions`, `CompressResult`
- Functions: `compressDigest`

---

### `src/digest-db.ts` - One digest entry describes one project for one period.

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./sqlite.js` | `Database` | Import (type-only) |
| `./fts-query.js` | `toFtsQuery` | Import |

**Exports:**
- Interfaces: `DigestEntry`
- Types: `DigestTier`
- Functions: `ensureDigestSchema`, `insertDigestEntry`, `listActiveEntries`, `listActiveByTier`, `supersede`, `citedExchangeIds`, `hideCitedLines`, `searchDigest`

---

### `src/digest-inject.ts` - Returns the digest character limit from the `EPISODIC_MEMORY_DIGEST_MAX_CHARS` environment variable.

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./sqlite.js` | `Database` | Import (type-only) |
| `./digest-db.js` | `hideCitedLines, listActiveEntries, DigestEntry` | Import |

**Exports:**
- Functions: `projectKeyFromCwd`, `digestMaxChars`, `buildDigestText`
- Constants: `DEFAULT_DIGEST_MAX_CHARS`

---

### `src/digest-job.ts` - Return true when the digest feature is on.

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./sqlite.js` | `Database` | Import (type-only) |
| `./types.js` | `ConversationExchange` | Import (type-only) |
| `./reentrancy.js` | `shouldSkipReentrantSync` | Import |
| `./gpu-reservation.js` | `gpuReservationBlock` | Import |
| `./ollama-backend.js` | `summarizerBackend` | Import |
| `./deferral.js` | `deferralDetail` | Import |
| `./summarizer.js` | `callDigestModel, digestModelLabel, promptBudgetChars` | Import |
| `./digest-prompts.js` | `buildSessionPrompt` | Import |
| `./digest-validate.js` | `parseCitedLines, redactEntryText` | Import |
| `./digest-db.js` | `insertDigestEntry` | Import |
| `./digest-compress.js` | `compressDigest` | Import |

**Exports:**
- Interfaces: `DigestOptions`, `DigestResult`, `ExchangeRow`
- Functions: `digestEnabled`, `toExchange`, `sessionExchanges`, `isTrivial`, `runDigest`
- Constants: `QUIET_MS`

---

### `src/digest-phase.ts` - The digest step of a sync run.

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./sqlite.js` | `Database` | Import (type-only) |
| `./digest-job.js` | `digestEnabled, runDigest, DigestOptions, DigestResult` | Import |
| `./db.js` | `initDatabase` | Import |

**Exports:**
- Functions: `runDigestPhase`

---

### `src/digest-prompts.ts` - A summarizer prompt, with the numbers that the prompt uses.

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./constants.js` | `SUMMARIZER_CONTEXT_MARKER` | Import |
| `./types.js` | `ConversationExchange` | Import (type-only) |
| `./digest-db.js` | `DigestEntry` | Import (type-only) |
| `./digest-validate.js` | `redactEntryText` | Import |

**Exports:**
- Interfaces: `BuiltPrompt`
- Functions: `numberExchanges`, `buildSessionPrompt`, `buildCompressPrompt`

---

### `src/digest-tool.ts` - digest-tool module

**Node.js Built-in Dependencies:**
| Module | Import |
|--------|--------|
| `fs` | `default` |

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./db.js` | `initDatabase` | Import |
| `./paths.js` | `getDbPath` | Import |
| `./digest-db.js` | `insertDigestEntry, searchDigest` | Import |
| `./digest-inject.js` | `buildDigestText, digestMaxChars, projectKeyFromCwd` | Import |
| `./digest-validate.js` | `redactEntryText` | Import |
| `./mcp-schemas.js` | `DigestInput` | Import (type-only) |

**Exports:**
- Functions: `normalizeHandoff`, `digestToolText`

---

### `src/digest-validate.ts` - A run of mark groups inside the line, such as `[1]` or `[2][3]`. No word character and no `]` comes before

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./redact.js` | `redactSecrets` | Import |

**Exports:**
- Interfaces: `CitedLines`
- Functions: `parseCitedLines`, `redactEntryText`

---

### `src/doctor-cli.ts` - doctor-cli module

**Node.js Built-in Dependencies:**
| Module | Import |
|--------|--------|
| `child_process` | `spawnSync` |
| `fs` | `default` |
| `path` | `default` |

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./doctor.js` | `buildCodexDoctorReport, buildDoctorReport, collectDoctorSnapshot` | Import |
| `./paths.js` | `getCodexDir, getDbPath` | Import |
| `./logging.js` | `syncLogPath` | Import |
| `./win-command.js` | `commandInvocation` | Import |
| `./codex-hook-trust.js` | `detectCodexHookTrustState` | Import |

---

### `src/doctor-learn.ts` - The `learn` section of `episodic-memory doctor`.

**Node.js Built-in Dependencies:**
| Module | Import |
|--------|--------|
| `fs` | `default` |
| `path` | `default` |

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./sqlite.js` | `Database` | Import (type-only) |
| `./paths.js` | `superpowersDirPath, *` | Import |
| `./learn/knowledge-store.js` | `KnowledgeStore` | Import (type-only) |
| `./learn/types.js` | `KnowledgeKind, KnowledgeStatus` | Import (type-only) |
| `./sqlite.js` | `*` | Import |
| `./learn/knowledge-store.js` | `*` | Import |

**Exports:**
- Interfaces: `LearnEntryCounts`, `LearnLatestRunSummary`, `LearnDoctorSection`
- Functions: `emptyLearnSection`, `collectLearnDoctorSection`

---

### `src/doctor.ts` - The values that `buildCodexDoctorReport` checks.

**Node.js Built-in Dependencies:**
| Module | Import |
|--------|--------|
| `fs` | `default` |
| `path` | `default` |

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./codex-support.js` | `MIN_CODEX_VERSION, parseCodexCliVersion, versionMeetsMinimum` | Import |
| `./codex-hook-trust.js` | `CodexHookTrustState` | Import (type-only) |
| `./embedding-migration.js` | `EMBEDDING_VERSION, countStale` | Import |
| `./db.js` | `initDatabase` | Import |
| `./paths.js` | `archiveDirPath, getDbPath, indexDirPath, superpowersDirPath` | Import |
| `./logging.js` | `syncErrorsLogPath, syncLogPath` | Import |
| `./deps-health.js` | `nodeModulesIsHealthy` | Import |
| `./embedding-model.js` | `FETCH_FAILED_MARKER, modelDir, modelState` | Import |
| `./node-floor.js` | `assertNodeFloor` | Import |
| `./doctor-learn.js` | `LearnDoctorSection, collectLearnDoctorSection` | Import |

**Exports:**
- Interfaces: `CodexDoctorInputs`, `DoctorReport`, `ModelDoctorSection`, `DoctorInputs`, `StructuredDoctorReport`
- Functions: `buildCodexDoctorReport`, `readRecentLogErrors`, `collectDoctorSnapshot`, `formatSqliteLine`, `buildDoctorReport`

---

### `src/embedding-migration.ts` - Embedding migration.

**Node.js Built-in Dependencies:**
| Module | Import |
|--------|--------|
| `path` | `default` |

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./sqlite.js` | `Database` | Import |
| `./lockfile.js` | `acquireLock, releaseLock, LockHandle` | Import |
| `./embeddings.js` | `*` | Import |

**Exports:**
- Interfaces: `StaleRow`
- Types: `MigrationLockHandle`
- Functions: `acquireMigrationLock`, `releaseMigrationLock`, `pickStaleBatch`, `recordReembedded`, `countStale`, `getMigrationLockPath`, `runMigrationBatch`
- Constants: `EMBEDDING_VERSION`

---

### `src/embedding-model.ts` - The embedding model files: their pinned identity, their location, their check and their download.

**Node.js Built-in Dependencies:**
| Module | Import |
|--------|--------|
| `crypto` | `createHash, randomBytes` |
| `fs` | `closeSync, createWriteStream, existsSync, mkdirSync, openSync, readdirSync, readSync, rmSync, statSync, writeFileSync` |
| `path` | `dirname, join` |
| `stream` | `Readable` |
| `stream/promises` | `pipeline` |
| `stream/web` | `ReadableStream` |

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./paths.js` | `superpowersDirPath` | Import |
| `./fs-retry.js` | `renameWithRetry` | Import |

**Exports:**
- Classes: `EmbeddingsUnavailableError`
- Interfaces: `ModelFile`, `ModelSpec`, `ModelStateResult`, `EnsureModelOptions`
- Types: `RenameFn`
- Functions: `modelDir`, `modelState`, `ensureModel`, `fetchModelForSync`
- Constants: `EMBEDDING_MODEL`, `FETCH_COMMAND`, `FETCH_FAILED_MARKER`, `FETCH_RETRY_MS`

---

### `src/embedding-stack.ts` - The installed versions of the embedding stack, and the stamp that records them in the index.

**Node.js Built-in Dependencies:**
| Module | Import |
|--------|--------|
| `fs` | `existsSync, readFileSync` |
| `path` | `default` |
| `url` | `fileURLToPath` |

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./sqlite.js` | `Database` | Import (type-only) |
| `./embedding-model.js` | `EMBEDDING_MODEL` | Import |

**Exports:**
- Functions: `readEmbeddingStack`, `embeddingStamp`, `reconcileEmbeddingStack`, `stampEmptyIndex`
- Constants: `EMBEDDING_STACK_PACKAGES`

---

### `src/embeddings.ts` - The embedding model: bge-small-en-v1.5, from the Xenova ONNX export, with the `q8` data type.

**External Dependencies:**
| Package | Import |
|---------|--------|
| `onnxruntime-node` | `InferenceSession` |
| `@huggingface/tokenizers` | `Tokenizer` |

**Node.js Built-in Dependencies:**
| Module | Import |
|--------|--------|
| `fs` | `readFileSync` |
| `path` | `join` |

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./redact.js` | `maybeRedactSecrets` | Import |
| `./constants.js` | `truncateForIndex` | Import |
| `./embedding-model.js` | `EMBEDDING_MODEL, EmbeddingsUnavailableError, ensureModel, modelDir` | Import |

**Exports:**
- Functions: `initEmbeddings`, `generateEmbeddings`, `generateEmbedding`, `withQueryPrefix`, `generateQueryEmbedding`, `formatExchangeEmbeddingText`, `generateExchangeEmbedding`, `generateExchangeEmbeddings`
- Constants: `BGE_QUERY_PREFIX`

---

### `src/exclusion-marker.ts` - The exclusion-marker scan of a transcript.

**Node.js Built-in Dependencies:**
| Module | Import |
|--------|--------|
| `fs` | `default` |

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./constants.js` | `SUMMARIZER_CONTEXT_MARKER` | Import |
| `./content-text.js` | `extractContentText` | Import |

**Exports:**
- Functions: `shouldSkipConversation`, `scanExclusionMarkers`

---

### `src/fs-retry.ts` - Retry of the file operations that a Windows sharing violation stops for a moment.

**Node.js Built-in Dependencies:**
| Module | Import |
|--------|--------|
| `fs` | `default` |

**Exports:**
- Functions: `retryDelayMs`, `sleepSync`, `isSharingViolation`, `renameWithRetry`
- Constants: `RETRY_ATTEMPTS`

---

### `src/fts-query.ts` - Turn free text into an FTS5 query in which each word must match.

**Exports:**
- Functions: `toFtsQuery`

---

### `src/gpu-reservation.ts` - The fleet GPU reservation.

**Node.js Built-in Dependencies:**
| Module | Import |
|--------|--------|
| `fs` | `readFileSync` |

**Exports:**
- Interfaces: `GpuReservation`
- Functions: `reservationPath`, `readGpuReservation`, `gpuReservationBlock`

---

### `src/index-cli.ts` - Check the arguments before any work.

**Node.js Built-in Dependencies:**
| Module | Import |
|--------|--------|
| `fs` | `default` |
| `path` | `default` |

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./verify.js` | `verifyIndex, repairIndex` | Import |
| `./indexer.js` | `indexSession, indexUnprocessed, indexConversations` | Import |
| `./db.js` | `initDatabase, getFreelistInfo, vacuumDatabase` | Import |
| `./paths.js` | `getDbPath, getArchiveDir, getExcludedProjects, statIfExists` | Import |
| `./prune.js` | `pruneProjects` | Import |
| `./lockfile.js` | `acquireRefreshedLock, releaseLock` | Import |
| `./logging.js` | `getSyncLockPath` | Import |

---

### `src/indexer.ts` - Tell whether a listed transcript must stay out of the index and out of the summaries, and log the skip.

**Node.js Built-in Dependencies:**
| Module | Import |
|--------|--------|
| `fs` | `default` |
| `path` | `default` |
| `os` | `default` |
| `events` | `EventEmitter` |

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./sqlite.js` | `Database` | Import (type-only) |
| `./db.js` | `initDatabase, insertExchange, getMaxIndexedLine, deleteExchangesForArchive` | Import |
| `./derived-text.js` | `removeDerivedText` | Import |
| `./parser.js` | `parseConversation` | Import |
| `./embeddings.js` | `initEmbeddings, generateExchangeEmbedding, generateExchangeEmbeddings` | Import |
| `./summarizer.js` | `summarizeConversation` | Import |
| `./types.js` | `ConversationExchange` | Import |
| `./paths.js` | `getArchiveDir, getExcludedProjects, getConversationSourceDirs, findJsonlFiles, statIfExists` | Import |
| `./exclusion-marker.js` | `scanExclusionMarkers` | Import |
| `./summary-sentinel.js` | `writeNoExchangeSummary` | Import |

**Exports:**
- Functions: `indexConversations`, `indexSession`, `indexUnprocessed`

---

### `src/learn-cli.ts` - `episodic-memory learn` — the process entry point (`dist/learn-cli.js`).

**Node.js Built-in Dependencies:**
| Module | Import |
|--------|--------|
| `fs` | `default` |

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./reentrancy.js` | `shouldSkipReentrantSync` | Import |
| `./learn/learn-config.js` | `learnEnabled, LEARN_OFF_MESSAGE` | Import |
| `./learn/usage.js` | `LEARN_USAGE, learnOptionRefusal` | Import |
| `./gpu-reservation.js` | `gpuReservationBlock` | Import |
| `./priority.js` | `BACKGROUND_WORKER_ENV, lowerPriorityIfBackgroundWorker` | Import |
| `./logging.js` | `formatLogLine, getLearnLogPath` | Import |
| `./learn/cli-main.js` | `*` | Import |

---

### `src/lockfile.ts` - Generic cross-process file lock with PID-liveness + age-based stale recovery.

**Node.js Built-in Dependencies:**
| Module | Import |
|--------|--------|
| `fs` | `default` |
| `path` | `default` |

**Exports:**
- Interfaces: `LockHandle`
- Functions: `isProcessAlive`, `isLockHeld`, `acquireLock`, `keepLockFresh`, `acquireRefreshedLock`, `releaseLock`

---

### `src/logging.ts` - The severity label that a log line records.

**Node.js Built-in Dependencies:**
| Module | Import |
|--------|--------|
| `fs` | `default` |
| `path` | `default` |

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./paths.js` | `getSuperpowersDir, getIndexDir, superpowersDirPath` | Import |

**Exports:**
- Types: `LogLevel`
- Functions:

  ```text
  getLogDir, syncLogPath, syncErrorsLogPath, getSyncLogPath, getSyncErrorsLogPath, getLearnLogPath,
  getSyncLockPath, rotateSyncLogIfNeeded, formatLogLine, appendLogLine
  ```


---

### `src/markdown-html.ts` - Markdown to HTML renderer for the transcript viewer. Node built-ins only.

**Exports:**
- Functions: `escapeHtml`, `markdownToHtml`

---

### `src/mcp-auth.ts` - Optional MCP tool authorization.

**Node.js Built-in Dependencies:**
| Module | Import |
|--------|--------|
| `crypto` | `timingSafeEqual` |

**Exports:**
- Functions: `getRequiredMcpToken`, `tokensEqual`, `assertMcpAuthorized`

---

### `src/mcp-schemas.ts` - Zod schemas for the MCP tool inputs.

**External Dependencies:**
| Package | Import |
|---------|--------|
| `zod` | `z` |

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./topic-time.js` | `UNIT_ID_PATTERN, endOf, isValidTime, startOf` | Import |

**Exports:**
- Types: `SearchInput`, `ShowConversationInput`, `DigestInput`, `SkillsInput`, `TopicsInput`
- Functions: `handleMcpError`
- Constants: `SearchModeEnum`, `ResponseFormatEnum`, `SearchInputSchema`, `ShowConversationInputSchema`, `DigestInputSchema`, `SkillsInputSchema`, `TopicsActionEnum`, `TopicsInputSchema`

---

### `src/mcp-server.ts` - MCP Server for Episodic Memory.

**External Dependencies:**
| Package | Import |
|---------|--------|
| `@modelcontextprotocol/server` | `McpServer` |
| `@modelcontextprotocol/server/stdio` | `serveStdio` |

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./db.js` | `closeSharedReaderDatabase` | Import |
| `./mcp-tools.js` | `handleToolCall` | Import |
| `./mcp-schemas.js` | `SearchInputSchema, DigestInputSchema, ShowConversationInputSchema, SkillsInputSchema, TopicsInputSchema` | Import |

---

### `src/mcp-tools.ts` - MCP tool dispatch. Extracted from mcp-server.ts so tests can exercise

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./archive-path.js` | `resolveArchiveJsonlPath, readJsonlLines` | Import |
| `./redact.js` | `maybeRedactSecrets` | Import |
| `./learn/learn-config.js` | `LEARN_OFF_MESSAGE, learnEnabled` | Import |
| `./mcp-auth.js` | `assertMcpAuthorized` | Import |
| `./mcp-schemas.js` | `DigestInputSchema, SearchInputSchema, ShowConversationInputSchema, SkillsInputSchema, TopicsInputSchema, handleMcpError` | Import |
| `./search.js` | `*` | Import |
| `./show.js` | `*` | Import |
| `./digest-tool.js` | `*` | Import |
| `./learn/skills-tool.js` | `*` | Import |
| `./topic-tool.js` | `*` | Import |

**Exports:**
- Interfaces: `McpToolResult`
- Functions: `handleToolCall`

---

### `src/model-cli.ts` - The `episodic-memory model` subcommand: `fetch` downloads the embedding model, `status` reports its files.

**Node.js Built-in Dependencies:**
| Module | Import |
|--------|--------|
| `fs` | `existsSync, rmSync` |
| `path` | `join` |

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./embedding-model.js` | `EMBEDDING_MODEL, FETCH_COMMAND, FETCH_FAILED_MARKER, ensureModel, modelDir, modelState` | Import |

**Exports:**
- Functions: `main`

---

### `src/node-floor.ts` - Node version floor, enforced at launch — dependency-free so both entry points can import it

**Exports:**
- Functions: `assertNodeFloor`
- Constants: `NODE_FLOOR`

---

### `src/ollama-backend.ts` - Local-model summarizer backend (Ollama): the default. EPISODIC_MEMORY_SUMMARIZER_BACKEND=claude selects the Claude

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./api-endpoint.js` | `validateApiBaseUrl` | Import |
| `./gpu-reservation.js` | `gpuReservationBlock` | Import |
| `./constants.js` | `envPositiveInt, OLLAMA_MAX_PROMPT_CHARS_DEFAULT` | Import |

**Exports:**
- Classes: `OllamaModelMissingError`, `GpuReservedError`, `OllamaUnavailableError`
- Interfaces: `OllamaCallOptions`
- Functions: `ollamaOutageHost`, `ollamaModelName`, `summarizerBackend`, `stripThinking`, `ollamaMaxPromptChars`, `callOllama`
- Constants: `OLLAMA_UNAVAILABLE_PREFIX`

---

### `src/orphan-reaper.ts` - Reaps the process tree the summariser's SDK call leaves behind.

**Exports:**
- Interfaces: `ProcSnapshot`
- Functions: `selectOrphans`

---

### `src/parser.ts` - The id of a finished exchange, and its tool calls stamped with that id.

**Node.js Built-in Dependencies:**
| Module | Import |
|--------|--------|
| `fs` | `default` |
| `readline` | `default` |
| `path` | `default` |
| `crypto` | `default` |

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./types.js` | `ConversationExchange, ConversationHarness, ToolCall` | Import |
| `./content-text.js` | `extractContentText, safeParseJson` | Import |

**Exports:**
- Functions: `parseConversation`, `parseConversationFile`

---

### `src/paths.ts` - Ensure a directory exists, creating it if necessary.

**Node.js Built-in Dependencies:**
| Module | Import |
|--------|--------|
| `os` | `default` |
| `path` | `default` |
| `fs` | `default` |

**Exports:**
- Functions:

  ```text
  tryChmod, getClaudeDir, getCodexDir, getConversationSourceDirs, findJsonlFiles, statIfExists,
  getSuperpowersDir, superpowersDirPath, getArchiveDir, archiveDirPath, getIndexDir, indexDirPath,
  getDbPath, getLearnedDir, getKnowledgeDbPath, getLearningDbPath, getExcludeConfigPath,
  getExcludedProjects, getSummarizerCwd
  ```


---

### `src/priority.ts` - Drop this process to below-normal priority if it is the background sync worker.

**Node.js Built-in Dependencies:**
| Module | Import |
|--------|--------|
| `os` | `default` |

**Exports:**
- Functions: `isBackgroundWorker`, `lowerPriorityIfBackgroundWorker`
- Constants: `BACKGROUND_WORKER_ENV`

---

### `src/prune.ts` - Options for `pruneProjects`.

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./sqlite.js` | `Database` | Import |
| `./derived-text.js` | `removeDerivedText` | Import |

**Exports:**
- Interfaces: `PruneResult`, `PruneOptions`
- Functions: `pruneProjects`

---

### `src/redact.ts` - Secret redaction for ingested and returned conversation text.

**Exports:**
- Functions: `isSecretRedactionEnabled`, `redactSecrets`, `maybeRedactSecrets`, `redactJsonl`

---

### `src/reentrancy.ts` - Reentrancy guard for the SessionStart sync hook (#87) — deliberately

**Exports:**
- Functions: `shouldSkipReentrantSync`
- Constants: `SUMMARIZER_GUARD_ENV`

---

### `src/search-cli.ts` - Parse arguments

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./search.js` | `searchConversations, formatResults, searchMultipleConcepts, formatMultiConceptResults, SearchOptions` | Import |
| `./cli-usage.js` | `positiveIntegerOption, refuseUsage` | Import |

---

### `src/search.ts` - Returns the longest summary, in characters, that the results display.

**Node.js Built-in Dependencies:**
| Module | Import |
|--------|--------|
| `fs` | `default` |

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./sqlite.js` | `Database` | Import |
| `./db.js` | `initDatabase, getSharedReaderDatabase` | Import |
| `./embeddings.js` | `initEmbeddings, generateQueryEmbedding, EmbeddingsUnavailableError` | Import |
| `./types.js` | `SearchResult, ConversationExchange, MultiConceptResult` | Import |
| `./redact.js` | `maybeRedactSecrets` | Import |
| `./archive-path.js` | `safeArchiveSummaryPath` | Import |
| `./fts-query.js` | `toFtsQuery` | Import |

**Exports:**
- Interfaces: `SearchOptions`
- Functions:

  ```text
  includeSearchSummaries, maxSummaryDisplayChars, formatSummaryForDisplay, interleaveByRank,
  l2DistanceToCosineSimilarity, buildFtsMatchQuery, searchConversations, formatResults,
  searchMultipleConcepts, formatMultiConceptResults
  ```


---

### `src/show-cli.ts` - Parse arguments

**Node.js Built-in Dependencies:**
| Module | Import |
|--------|--------|
| `fs` | `readFileSync` |

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./show.js` | `formatConversationAsMarkdown, formatConversationAsHTML` | Import |
| `./cli-usage.js` | `refuseUsage` | Import |

---

### `src/show.ts` - Format a conversation transcript as Markdown.

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./content-text.js` | `extractContentText, safeParseJson` | Import |
| `./markdown-html.js` | `escapeHtml, markdownToHtml` | Import |

**Exports:**
- Functions: `formatConversationAsMarkdown`, `formatConversationAsHTML`

---

### `src/sqlite.ts` - A better-sqlite3-compatible subset over the node:sqlite built-in module.

**Node.js Built-in Dependencies:**
| Module | Import |
|--------|--------|
| `module` | `createRequire` |
| `sqlite` | `DatabaseSync, SQLInputValue, SQLOutputValue, StatementSync` |

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./node-floor.js` | `NODE_FLOOR, assertNodeFloor` | Import |

**Exports:**
- Classes: `Database`
- Interfaces: `RunResult`, `Statement`, `DatabaseOptions`, `PragmaOptions`, `SqlFunctionOptions`
- Types: `BindParams`, `Row`, `Transaction`
- Functions: `sqliteLoadError`, `requireTransactionState`

---

### `src/stats-cli.ts` - stats takes no argument. Without the check, a misspelled flag prints the full statistics and says nothing.

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./stats.js` | `getIndexStats, formatStats` | Import |
| `./cli-usage.js` | `refuseUsage` | Import |

---

### `src/stats.ts` - The counts and sizes that describe the conversation index.

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./sqlite.js` | `Database` | Import |
| `./paths.js` | `getDbPath` | Import |

**Exports:**
- Interfaces: `IndexStats`
- Functions: `getIndexStats`, `formatStats`

---

### `src/summarizer.ts` - Build the environment for a summarization subprocess.

**External Dependencies:**
| Package | Import |
|---------|--------|
| `@anthropic-ai/claude-agent-sdk` | `query` |

**Node.js Built-in Dependencies:**
| Module | Import |
|--------|--------|
| `child_process` | `spawn` |
| `readline` | `createInterface` |

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./types.js` | `ConversationExchange` | Import |
| `./constants.js` | `CLAUDE_MAX_PROMPT_CHARS, SUMMARIZER_CONTEXT_MARKER` | Import |
| `./reentrancy.js` | `SUMMARIZER_GUARD_ENV, shouldSkipReentrantSync` | Import |
| `./win-command.js` | `commandInvocation` | Import |
| `./codex-support.js` | `codexVersionRequirementMessage, parseCodexCliVersion, versionMeetsMinimum` | Import |
| `./api-endpoint.js` | `validateApiBaseUrl` | Import |
| `./ollama-backend.js` | `summarizerBackend, callOllama, GpuReservedError, ollamaModelName, ollamaMaxPromptChars, OllamaCallOptions` | Import |
| `./claude-bin.js` | `ClaudeBinError, claudeExecutableOption` | Import |
| `./deferral.js` | `ClaudeAuthError, deferralDetail, isClaudeAuthFailure` | Import |
| `./redact.js` | `redactSecrets` | Import |
| `./paths.js` | `getSummarizerCwd` | Import |
| `./credential-env.js` | `apiTokenWarning, isApiKeySource, withoutCredentials` | Import |

**Exports:**
- Interfaces: `CodexSummarizerCommand`, `CallClaudeOptions`
- Functions:

  ```text
  resetApiTokenWarningForTest, getApiEnv, formatConversationText, extractSummary,
  buildSummarizerQueryOptions, buildCodexSummaryPrompt, buildCodexSummarizerCommand, callDigestModel,
  digestModelLabel, promptBudgetChars, resolveLearnModels, callLearnModel, runCodexCommand,
  getCodexModel, summarizeConversation
  ```


---

### `src/summary-sentinel.ts` - Writes the record of a transcript that has no exchange: an empty summary file and a failure record

**Node.js Built-in Dependencies:**
| Module | Import |
|--------|--------|
| `fs` | `default` |

**Exports:**
- Functions: `summaryPathFor`, `summaryFailPathFor`, `writeNoExchangeSummary`

---

### `src/sync-banner.ts` - The counts that `syncHeadline` reads from one finished sync run.

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./credential-env.js` | `apiTokenWarning` | Import |

**Exports:**
- Interfaces: `SyncHeadlineTotals`
- Functions: `syncHeadline`, `outageWarningLine`, `apiTokenReportLines`

---

### `src/sync-cli.ts` - Only light, dependency-free imports at the top. The heavy native stack

**Node.js Built-in Dependencies:**
| Module | Import |
|--------|--------|
| `child_process` | `spawn` |
| `fs` | `default` |

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./paths.js` | `getArchiveDir, getConversationSourceDirs, getIndexDir` | Import |
| `./reentrancy.js` | `shouldSkipReentrantSync` | Import |
| `./constants.js` | `envPositiveInt` | Import |
| `./sync-banner.js` | `apiTokenReportLines, outageWarningLine, syncHeadline` | Import |
| `./lockfile.js` | `acquireRefreshedLock, releaseLock` | Import |
| `./priority.js` | `BACKGROUND_WORKER_ENV, lowerPriorityIfBackgroundWorker` | Import |
| `./logging.js` | `formatLogLine, getSyncErrorsLogPath, getSyncLogPath, getSyncLockPath, rotateSyncLogIfNeeded` | Import |
| `./sync.js` | `*` | Import |
| `./db.js` | `*` | Import |
| `./embeddings.js` | `*` | Import |
| `./embedding-migration.js` | `*` | Import |
| `./digest-phase.js` | `*` | Import |
| `./topic-phase.js` | `*` | Import |
| `./embedding-model.js` | `*` | Import |
| `./ollama-backend.js` | `*` | Import |
| `./embedding-stack.js` | `*` | Import |

---

### `src/sync.ts` - The counts and errors of one `syncConversations` run.

**Node.js Built-in Dependencies:**
| Module | Import |
|--------|--------|
| `fs` | `default` |
| `path` | `default` |

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./summary-sentinel.js` | `writeNoExchangeSummary` | Import |
| `./types.js` | `ConversationExchange` | Import (type-only) |
| `./exclusion-marker.js` | `scanExclusionMarkers, shouldSkipConversation` | Import |
| `./paths.js` | `getExcludedProjects, findJsonlFiles, statIfExists` | Import |
| `./gpu-reservation.js` | `gpuReservationBlock` | Import |
| `./ollama-backend.js` | `summarizerBackend` | Import |
| `./deferral.js` | `deferralDetail` | Import |
| `./fs-retry.js` | `renameWithRetry, isSharingViolation` | Import |
| `./redact.js` | `isSecretRedactionEnabled, redactJsonl` | Import |
| `./db.js` | `*` | Import |
| `./derived-text.js` | `*` | Import |
| `./embeddings.js` | `*` | Import |
| `./parser.js` | `*` | Import |
| `./summarizer.js` | `*` | Import |

**Exports:**
- Interfaces: `SyncResult`, `SyncOptions`
- Functions: `buildSyncOptionsFromEnv`, `isTerminalFailRecord`, `extractSessionIdFromPath`, `syncConversations`, `summarizeOneFile`
- Constants: `ARCHIVE_RENAME_ATTEMPTS`

---

### `src/topic-db.ts` - Install one edit and rebuild the derived tables of the project, in one transaction.

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./sqlite.js` | `Database` | Import (type-only) |
| `./fts-query.js` | `toFtsQuery` | Import |
| `./topic-format.js` | `footnoteStatements, parseTopicDoc` | Import |
| `./topic-time.js` | `endOf, isValidTime, startOf` | Import |

**Exports:**
- Interfaces: `TopicEdit`, `TopicSession`, `TopicUnitHit`, `TopicLinkedUnit`, `TopicEvent`, `TopicRange`
- Types: `TopicSessionStatus`
- Functions:

  ```text
  ensureTopicSchema, installTopicEdit, listTopicDocs, readTopicDoc, searchTopicUnits, topicLinks,
  topicTimeline, getTopicSession, setTopicSessionStatus, recordTopicFailedCall, getTopicMeta,
  setTopicMeta
  ```


---

### `src/topic-format.ts` - One step of the outline: a heading as written, a fenced code block kept verbatim,

**Node.js Built-in Dependencies:**
| Module | Import |
|--------|--------|
| `crypto` | `createHash` |

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./topic-time.js` | `UNIT_ID_PATTERN, isValidTime` | Import |

**Exports:**
- Interfaces: `TopicFootnote`, `TopicLink`, `TopicUnit`, `TopicDoc`
- Types: `TopicOutlineItem`, `FenceState`
- Functions: `parseTopicDoc`, `serializeTopicDoc`, `assignUnitIds`, `footnoteStatements`, `rewriteMarks`, `rewriteLinkSlugs`, `fenceStep`, `dropStatementsCiting`

---

### `src/topic-job.ts` - Return the `since` time. The first run stores it. EPISODIC_MEMORY_TOPICS_SINCE replaces `now` on that run,

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./sqlite.js` | `Database` | Import (type-only) |
| `./types.js` | `ConversationExchange` | Import (type-only) |
| `./reentrancy.js` | `shouldSkipReentrantSync` | Import |
| `./gpu-reservation.js` | `gpuReservationBlock` | Import |
| `./ollama-backend.js` | `summarizerBackend` | Import |
| `./deferral.js` | `deferralDetail` | Import |
| `./summarizer.js` | `callDigestModel, promptBudgetChars` | Import |
| `./digest-job.js` | `QUIET_MS, isTrivial, sessionExchanges` | Import |
| `./constants.js` | `TOPIC_DEFAULTS, envPositiveInt, topicsEnabled` | Import |
| `./topic-format.js` | `parseTopicDoc` | Import |
| `./topic-prompts.js` | `buildTopicPrompt, parseTopicAnswer, prepareTopicEdit, TopicPromptDoc` | Import |
| `./topic-validate.js` | `validateTopicEdit` | Import |
| `./topic-db.js` | `ensureTopicSchema, getTopicMeta, installTopicEdit, recordTopicFailedCall, setTopicMeta, setTopicSessionStatus` | Import |

**Exports:**
- Interfaces: `TopicOptions`, `TopicResult`
- Functions: `runTopics`

---

### `src/topic-phase.ts` - The topic step of a sync run.

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./sqlite.js` | `Database` | Import (type-only) |
| `./reentrancy.js` | `shouldSkipReentrantSync` | Import |
| `./constants.js` | `topicsEnabled` | Import |
| `./topic-job.js` | `TopicOptions, TopicResult` | Import (type-only) |
| `./topic-job.js` | `*` | Import |
| `./db.js` | `*` | Import |

**Exports:**
- Functions: `runTopicPhase`

---

### `src/topic-prompts.ts` - The rules with the per-document length limit, when one is given. Without the limit in the rules, the

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./constants.js` | `SUMMARIZER_CONTEXT_MARKER` | Import |
| `./types.js` | `ConversationExchange` | Import (type-only) |
| `./topic-validate.js` | `EXAMPLE_SLUG, TopicBlock` | Import |
| `./digest-prompts.js` | `numberExchanges` | Import |
| `./digest-validate.js` | `redactEntryText` | Import |
| `./topic-format.js` | `assignUnitIds, fenceStep, FenceState, parseTopicDoc, rewriteLinkSlugs, rewriteMarks, serializeTopicDoc` | Import |

**Exports:**
- Interfaces: `TopicPromptDoc`
- Functions: `buildTopicPrompt`, `parseTopicAnswer`, `prepareTopicEdit`

---

### `src/topic-time.ts` - Time and unit id rules of the topic memory. The module imports nothing, so the MCP schema

**Exports:**
- Functions: `isValidTime`, `startOf`, `endOf`
- Constants: `UNIT_ID_PATTERN`

---

### `src/topic-tool.ts` - The `topics` MCP tool: read the topic memory documents of a project.

**Node.js Built-in Dependencies:**
| Module | Import |
|--------|--------|
| `fs` | `default` |

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./db.js` | `openDatabaseReadonly` | Import |
| `./paths.js` | `getDbPath` | Import |
| `./topic-db.js` | `listTopicDocs, readTopicDoc, searchTopicUnits, topicLinks, topicTimeline, TopicLinkedUnit` | Import |
| `./digest-inject.js` | `projectKeyFromCwd` | Import |
| `./digest-validate.js` | `redactEntryText` | Import |
| `./mcp-schemas.js` | `TopicsInput` | Import (type-only) |

**Exports:**
- Functions: `topicsToolText`
- Constants: `NO_TOPICS_MESSAGE`

---

### `src/topic-validate.ts` - Check one staged edit against the project state after the edit.

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./topic-format.js` | `isValidTime, parseTopicDoc, UNIT_ID_PATTERN, TopicDoc` | Import |

**Exports:**
- Interfaces: `TopicEditInput`
- Types: `TopicBlock`
- Functions: `validateTopicEdit`
- Constants: `SLUG_PATTERN`, `EXAMPLE_SLUG`

---

### `src/types.ts` - One tool call that an agent made during an exchange.

**Exports:**
- Interfaces: `ToolCall`, `ConversationExchange`, `SearchResult`, `MultiConceptResult`
- Types: `ConversationHarness`

---

### `src/verify.ts` - The problems that `verifyIndex` found, grouped by kind.

**Node.js Built-in Dependencies:**
| Module | Import |
|--------|--------|
| `fs` | `default` |
| `path` | `default` |

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./parser.js` | `parseConversation, *` | Import |
| `./db.js` | `initDatabase, getAllExchanges, getFileLastIndexed, *` | Import |
| `./paths.js` | `getArchiveDir, getExcludedProjects, findJsonlFiles, statIfExists` | Import |
| `./exclusion-marker.js` | `scanExclusionMarkers, shouldSkipConversation` | Import |
| `./summary-sentinel.js` | `writeNoExchangeSummary` | Import |
| `./embeddings.js` | `*` | Import |
| `./summarizer.js` | `*` | Import |
| `./derived-text.js` | `*` | Import |

**Exports:**
- Interfaces: `VerificationResult`
- Functions: `verifyIndex`, `repairIndex`

---

### `src/win-command.ts` - Finds the file that Windows runs for `command`, or undefined.

**Node.js Built-in Dependencies:**
| Module | Import |
|--------|--------|
| `fs` | `default` |
| `path` | `default` |

**Exports:**
- Interfaces: `CommandInvocation`
- Functions: `findWindowsCommand`, `commandInvocation`

---

<a id="entry-dependencies"></a>

## Entry Dependencies

### `src/index.ts` - Public API for episodic-memory package

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./types.js` | `*` | Re-export |
| `./db.js` | `*` | Re-export |
| `./sqlite.js` | `*` | Re-export |
| `./embeddings.js` | `*` | Re-export |
| `./indexer.js` | `*` | Re-export |
| `./parser.js` | `*` | Re-export |
| `./search.js` | `*` | Re-export |
| `./summarizer.js` | `*` | Re-export |
| `./paths.js` | `*` | Re-export |

**Exports:**
- Re-exports:

  ```text
  * from ./types.js, * from ./db.js, * from ./sqlite.js, * from ./embeddings.js, * from ./indexer.js,
  * from ./parser.js, * from ./search.js, * from ./summarizer.js, * from ./paths.js
  ```


---

<a id="learn-dependencies"></a>

## Learn Dependencies

### `src/learn/agent-backend.ts` - The model backend of the learn agent calls, and the billing guard.

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `../api-endpoint.js` | `validateApiBaseUrl` | Import |
| `../gpu-reservation.js` | `gpuReservationBlock` | Import |
| `../credential-env.js` | `isApiKeySource, STRIPPED_CREDENTIAL_ENV, withoutCredentials` | Import |
| `./learn-config.js` | `learnConfig, LearnBackend` | Import |

**Exports:**
- Classes: `LearnStop`
- Functions:

  ```text
  ollamaBaseUrl, learnAgentEnv, learnAgentModel, assertGpuFree, callEstimateUsd, recordRefusal,
  assertNotRefused, announceBackend, resetAnnounceForTest
  ```

- Constants: `OLLAMA_PLACEHOLDER_TOKEN`

---

### `src/learn/agent-runner.ts` - The agent runner: one isolated Claude Agent SDK subprocess.

**External Dependencies:**
| Package | Import |
|---------|--------|
| `@anthropic-ai/claude-agent-sdk` | `query, McpSdkServerConfigWithInstance, SDKMessage` |

**Node.js Built-in Dependencies:**
| Module | Import |
|--------|--------|
| `child_process` | `execFile` |
| `util` | `promisify` |

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `../summarizer.js` | `getApiEnv` | Import |
| `../paths.js` | `getSummarizerCwd` | Import |
| `../claude-bin.js` | `claudeExecutableOption` | Import |
| `./learn-config.js` | `learnConfig, LearnBackend` | Import |
| `./agent-backend.js` | `announceBackend, assertGpuFree, assertNotRefused, recordRefusal, isApiKeySource, learnAgentEnv, learnAgentModel, LearnStop` | Import |
| `./types.js` | `AttemptOutcome, Cost, TraceStep` | Import (type-only) |
| `./sdk-tools.js` | `servedToolNames` | Import |

**Exports:**
- Interfaces: `PidRegistry`, `BuildAgentQueryOptionsArgs`, `ProcSnapshot`, `AgentRunOptions`, `AgentRunResult`
- Types: `ProcessLister`
- Functions: `buildAgentQueryOptions`, `isAgentSpawnTree`, `listAgentProcesses`, `addressFromResultText`, `looksKilled`, `runAgent`
- Constants: `READ_TURNS_HINT`, `DISALLOWED_TOOLS`

---

### `src/learn/bootstrap.ts` - Bootstrapping: map the archive's projects and propose the first knowledge.

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `../sqlite.js` | `Database` | Import (type-only) |
| `./learn-config.js` | `learnConfig, LearnConfig` | Import |
| `./learning-db.js` | `SIGNAL_KINDS, SIGNAL_TIERS, addRejection, attemptsExist, createRun, finishRun, listAttempts, listTasks, passRate, LearningTask, PassRate` | Import |
| `./knowledge-db.js` | `activate, createSnapshot, insertKnowledgeEntry, DuplicateEntry` | Import |
| `./knowledge-gate.js` | `gateEntry` | Import |
| `./cited-ids.js` | `IdCitationResolver, ResolvedExchange` | Import (type-only) |
| `./semaphore.js` | `createSemaphore, globalAgentSemaphore` | Import |
| `./solver.js` | `BudgetExhausted, CallBudget, callCostUsd, solveMany` | Import |
| `./agent-backend.js` | `callEstimateUsd, LearnStop` | Import |
| `./sdk-tools.js` | `buildLearnToolServer` | Import |
| `./agent-runner.js` | `runAgent, PidRegistry` | Import |
| `./prompts.js` | `BOOTSTRAP_SKILL_SLUGS, bootstrapperBrief, bootstrapperSystemPrompt, mergeInstructionPrompt, reflectPrompt` | Import |
| `./learned-block.js` | `writeLearnedBlocks` | Import |
| `./tasks.js` | `checkTasks, generateTasks, MIN_PER_PROJECT` | Import |
| `./types.js` | `KnowledgeEntry, LearnDbs, LearningKind, ProposedEntry, SourceRef, ValidationRecord` | Import (type-only) |
| `../summarizer.js` | `*` | Import |

**Exports:**
- Interfaces: `BootstrapOptions`, `BootstrapResult`, `ProjectStats`
- Functions: `eligibleProjects`, `indexExchangeResolver`, `bootstrapGain`, `runBootstrap`
- Constants: `BOOTSTRAP_INSTRUCTION_SLUG`, `BOOTSTRAP_REFLECTION_SLUG`

---

### `src/learn/cited-ids.ts` - Citation gate for model-written learned text.

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./types.js` | `SourceRef` | Import (type-only) |

**Exports:**
- Interfaces: `ResolvedExchange`, `IdCitationResolver`, `IdCitedLines`
- Types: `DropReason`
- Functions: `parseIdCitedLines`

---

### `src/learn/cli-main.ts` - The `learn` subcommands. Reached only from `src/learn-cli.ts`, which owns the

**Node.js Built-in Dependencies:**
| Module | Import |
|--------|--------|
| `path` | `default` |

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `../sqlite.js` | `Database` | Import (type-only) |
| `../paths.js` | `getSuperpowersDir` | Import |
| `../claude-bin.js` | `ClaudeBinError, claudeExecutableOption` | Import |
| `../ollama-backend.js` | `summarizerBackend` | Import |
| `./learn-lock.js` | `LearnLockHeld, withLearnLock, PidRegistry` | Import |
| `./learn-config.js` | `learnConfig, learnEnabled, LEARN_OFF_MESSAGE` | Import |
| `./tasks.js` | `generateTasks, checkTasks` | Import |
| `./learning-db.js` | `SIGNAL_KINDS, SIGNAL_TIERS, createRun, finishRun, getRun, latestRun, listAttempts, listTasks, passRate, LearningTask` | Import |
| `./knowledge-db.js` | `activate, createSnapshot, entryName, getBySlug, getEntry` | Import |
| `./export.js` | `exportSkills` | Import |
| `./learned-block.js` | `writeLearnedBlocks` | Import |
| `./report.js` | `latestRunId, buildReport, formatReport` | Import |
| `./types.js` | `isValidSlug, KnowledgeEntry, KnowledgeKind` | Import |
| `./solver.js` | `BudgetExhausted, CallBudget, solveMany, SolveOptions` | Import |
| `./learner.js` | `runLearn` | Import |
| `./usage.js` | `LEARN_USAGE, learnOptionRefusal` | Import |
| `./types.js` | `LearnDbs` | Import (type-only) |
| `./entry-order.js` | `compareByProject` | Import |
| `./knowledge-store.js` | `*` | Import |
| `./learning-store.js` | `*` | Import |
| `../db.js` | `*` | Import |
| `./bootstrap.js` | `*` | Import |

**Exports:**
- Interfaces: `LearnCliDeps`
- Functions: `baselineCallCount`, `baselineRefusal`, `unifiedDiff`, `runLearnCli`

---

### `src/learn/entry-order.ts` - The sort orders of learned entries. Imports nothing.

**Exports:**
- Interfaces: `ProjectSlug`, `ProjectKindSlug`
- Functions: `compareByProject`, `compareByProjectAndKind`

---

### `src/learn/export.ts` - Export the active skills as a tree of `SKILL.md` files.

**Node.js Built-in Dependencies:**
| Module | Import |
|--------|--------|
| `fs` | `default` |
| `path` | `default` |

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `../paths.js` | `getSuperpowersDir` | Import |
| `../fs-retry.js` | `renameWithRetry, retryDelayMs, sleepSync, RETRY_ATTEMPTS` | Import |
| `../redact.js` | `redactSecrets` | Import |
| `./learned-text-screen.js` | `screenLearnedText` | Import |
| `./learn-inject.js` | `redactKeepingMarks, RedactFn` | Import |
| `./types.js` | `isValidSlug, KnowledgeEntry, LearnDbs, SourceRef` | Import |
| `./entry-order.js` | `compareByProject` | Import |

**Exports:**
- Interfaces: `ExportResult`, `ExportOptions`
- Functions: `exportSkills`

---

### `src/learn/grade.ts` - Grading a solver's answer against a task's truth (spec §4.4).

**Node.js Built-in Dependencies:**
| Module | Import |
|--------|--------|
| `path` | `default` |

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `../redact.js` | `redactSecrets` | Import |
| `./types.js` | `SourceRef, TaskTruth` | Import (type-only) |

**Exports:**
- Interfaces: `AnswerLocation`, `ParsedAnswer`, `Grade`
- Functions: `parseSolverAnswer`, `samePath`, `namesSameFile`, `gradeLocate`, `gradeWhen`, `gradeMulti`, `parseJudgeScore`, `gradeRecall`

---

### `src/learn/knowledge-db.ts` - The `KnowledgeEntry` API over the knowledge store and the learning trace.

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `../sqlite.js` | `Database` | Import (type-only) |
| `./knowledge-store.js` | `entryName, procedureIdFor, rootName, KnowledgeStore` | Import |
| `./types.js` | `isValidSlug, KnowledgeEntry, KnowledgeKind, KnowledgeStatus, NewKnowledgeEntry, ValidationRecord` | Import |
| `./entry-order.js` | `compareByProjectAndKind` | Import |

**Exports:**
- Classes: `DuplicateEntry`, `InvalidEntryName`
- Functions:

  ```text
  insertKnowledgeEntry, activate, retire, listActive, listCandidates, getEntry, getBySlug,
  searchKnowledge, createSnapshot, getSnapshot
  ```

- Constants: `LIVE_STATUSES`

---

### `src/learn/knowledge-gate.ts` - The gate every proposal passes before it becomes stored knowledge.

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `../redact.js` | `redactSecrets` | Import |
| `./types.js` | `isValidSlug` | Import |
| `./types.js` | `Confidence, NewKnowledgeEntry, ProcedureStepSpec, ProposedEntry` | Import (type-only) |
| `./cited-ids.js` | `parseIdCitedLines, IdCitationResolver` | Import |
| `./learned-text-screen.js` | `screenLearnedText` | Import |
| `./learn-config.js` | `LearnConfig` | Import (type-only) |

**Exports:**
- Interfaces: `GateDeps`, `GateAccepted`
- Types: `GateResult`
- Functions: `redactLearnedText`, `gateEntry`

---

### `src/learn/knowledge-store.ts` - The knowledge store: learned entries, their citations and the records the

**Node.js Built-in Dependencies:**
| Module | Import |
|--------|--------|
| `fs` | `default` |
| `path` | `default` |
| `crypto` | `createHash, randomUUID` |

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `../sqlite.js` | `Database` | Import |
| `../paths.js` | `getKnowledgeDbPath` | Import |
| `./pii-redactor.js` | `redactPii` | Import |
| `./types.js` | `Confidence, KnowledgeEntry, KnowledgeKind, KnowledgeStatus, ProcedureStepSpec, SourceRef, TrustLevel, ValidationRecord` | Import (type-only) |

**Exports:**
- Classes: `KnowledgeStore`
- Interfaces:

  ```text
  SearchOptions, CreateReflectionInput, CreateReflectionResult, ProcedureMatchLike, RawEntityView,
  HeuristicView, DecisionView, ProcedureStep, ProcedureView, StoredEntity, OpenKnowledgeStoreOptions
  ```

- Functions: `parseEntity`, `entryName`, `rootName`, `procedureIdFor`, `openKnowledgeStore`

---

### `src/learn/leaf-learner.ts` - The leaf learner: diagnose a subset's failures, propose edits, validate them.

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./learn-config.js` | `learnConfig` | Import |
| `./bootstrap.js` | `indexExchangeResolver` | Import |
| `./knowledge-gate.js` | `gateEntry` | Import |
| `./cited-ids.js` | `IdCitationResolver` | Import (type-only) |
| `./knowledge-db.js` | `DuplicateEntry, createSnapshot, insertKnowledgeEntry, listActive` | Import |
| `./learning-db.js` | `SIGNAL_KINDS, SIGNAL_TIERS, addRejection, attemptsExist, listAttempts, listTasks, LearningTask` | Import |
| `./prompts.js` | `diagnosePrompt` | Import |
| `./sdk-tools.js` | `buildLearnToolServer` | Import |
| `./semaphore.js` | `globalAgentSemaphore` | Import |
| `./agent-runner.js` | `runAgent` | Import |
| `./solver.js` | `BudgetExhausted, CallBudget, callCostUsd, solveMany, solveTask, PidRegistry` | Import |
| `./agent-backend.js` | `callEstimateUsd, LearnStop` | Import |
| `./grade.js` | `parseSolverAnswer, samePath` | Import |
| `./validate.js` | `validateCandidate` | Import |
| `./types.js` | `AttemptRow, KnowledgeEntry, LearnDbs, ProposedEntry, TraceStep` | Import (type-only) |

**Exports:**
- Interfaces: `LeafResult`, `LeafLearnerOptions`
- Functions: `suspectTaskIds`, `runLeafLearner`
- Constants: `PROCEDURE_MATCH_THRESHOLD`, `NAVIGATION_SLUG`

---

### `src/learn/learn-config.ts` - The learned-knowledge feature switch and its settings.

**Exports:**
- Interfaces: `LearnConfig`
- Types: `LearnApproveMode`, `LearnBackend`
- Functions: `learnEnabled`, `learnConfig`
- Constants: `LEARN_OFF_MESSAGE`

---

### `src/learn/learn-handlers.ts` - The read-only handlers behind the solver's in-process `episodic-learn` server.

**Node.js Built-in Dependencies:**
| Module | Import |
|--------|--------|
| `path` | `default` |

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `../db.js` | `initDatabase` | Import |
| `../paths.js` | `getArchiveDir` | Import |
| `../mcp-auth.js` | `getRequiredMcpToken` | Import |
| `../mcp-tools.js` | `handleToolCall` | Import |
| `../digest-inject.js` | `buildDigestText, digestMaxChars` | Import |
| `../digest-db.js` | `searchDigest` | Import |
| `./skills-tool.js` | `skillsToolText, SkillsToolParams` | Import |
| `./learn-config.js` | `learnConfig` | Import |
| `../search.js` | `*` | Import |

**Exports:**
- Interfaces: `LearnSearchArgs`, `LearnReadArgs`, `LearnDigestArgs`, `LearnContext`, `LearnDigestContext`
- Functions: `formatLearnSearchResults`, `learnSearch`, `learnRead`, `learnDigest`, `learnSkills`
- Constants: `HIDDEN_EXPAND_MESSAGE`

---

### `src/learn/learn-inject.ts` - The learned block the SessionStart hook injects.

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `../sqlite.js` | `Database` | Import (type-only) |
| `./types.js` | `KnowledgeEntry, KnowledgeKind` | Import (type-only) |
| `./learned-text-screen.js` | `screenLearnedText` | Import |
| `../redact.js` | `redactSecrets` | Import |

**Exports:**
- Types: `ScreenFn`, `RedactFn`
- Functions: `redactPii`, `redactKeepingMarks`, `renderLearnedBlock`, `capLearnedBlock`, `readLearnedBlock`, `readLearnedBlockCapped`
- Constants: `LEARNED_FENCE_OPEN`, `LEARNED_NOTICE`, `LEARNED_SKILLS_HEADER`, `LEARNED_FENCE_CLOSE`

---

### `src/learn/learn-lock.ts` - One learning run at a time, and the PIDs that the run owns.

**Node.js Built-in Dependencies:**
| Module | Import |
|--------|--------|
| `fs` | `default` |
| `path` | `default` |

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `../lockfile.js` | `acquireRefreshedLock, isLockHeld, releaseLock` | Import |
| `../paths.js` | `getIndexDir` | Import |

**Exports:**
- Classes: `LearnLockHeld`
- Interfaces: `PidRegistry`
- Functions: `getLearnLockPath`, `getLearnPidsPath`, `readLearnPids`, `withLearnLock`
- Constants: `LEARN_LOCK_NAME`, `LEARN_PIDS_NAME`, `LEARN_LOCK_STALE_MS`

---

### `src/learn/learned-block.ts` - Render and persist the learned block for every project that has active

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `../sqlite.js` | `Database` | Import (type-only) |
| `../redact.js` | `redactSecrets` | Import |
| `./knowledge-store.js` | `KnowledgeStore` | Import (type-only) |
| `./learn-inject.js` | `redactPii, renderLearnedBlock, RedactFn, ScreenFn` | Import |
| `./types.js` | `KnowledgeEntry` | Import (type-only) |
| `./entry-order.js` | `compareByProjectAndKind` | Import |

**Exports:**
- Functions: `writeLearnedBlocks`

---

### `src/learn/learned-text-screen.ts` - The injection screen for learned text.

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `../redact.js` | `redactSecrets` | Import |

**Exports:**
- Interfaces: `ScreenOptions`
- Types: `ScreenKind`, `ScreenResult`
- Functions: `normalizeForScreen`, `screenLearnedText`

---

### `src/learn/learner.ts` - The recursive learner (spec §6.2, Algorithm 1).

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./learn-config.js` | `learnConfig` | Import |
| `./bootstrap.js` | `indexExchangeResolver` | Import |
| `./knowledge-gate.js` | `gateEntry` | Import |
| `./cited-ids.js` | `IdCitationResolver` | Import (type-only) |
| `./knowledge-db.js` | `DuplicateEntry, activate, createSnapshot, getEntry, insertKnowledgeEntry, retire` | Import |
| `./learning-db.js` | `SIGNAL_KINDS, SIGNAL_TIERS, addRejection, attemptsExist, createRun, finishRun, listAttempts, listTasks, passRate, LearningTask, PassRate` | Import |
| `./prompts.js` | `mergeEntriesPrompt, reflectPrompt, splitPrompt` | Import |
| `./semaphore.js` | `createSemaphore` | Import |
| `./agent-runner.js` | `runAgent, PidRegistry` | Import |
| `./solver.js` | `BudgetExhausted, CallBudget, solveMany, solveTask` | Import |
| `./leaf-learner.js` | `runLeafLearner` | Import |
| `./validate.js` | `sampleIds` | Import |
| `./learned-block.js` | `writeLearnedBlocks` | Import |
| `./types.js` | `AttemptRow, KnowledgeEntry, LearnDbs, ProposedEntry, SourceRef, ValidationRecord` | Import (type-only) |
| `../summarizer.js` | `*` | Import |

**Exports:**
- Interfaces: `MergeRecord`, `LearnResult`, `LearnOptions`, `LearnSubset`
- Functions: `parseAssignment`, `splitFailures`, `runLearn`
- Constants: `FAILURE_CATEGORIES`, `REFLECTION_SLUG_PREFIX`

---

### `src/learn/learning-db.ts` - The learning trace: runs, tasks and attempts, in `learning.sqlite`.

**Node.js Built-in Dependencies:**
| Module | Import |
|--------|--------|
| `crypto` | `randomBytes` |

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `../sqlite.js` | `Database` | Import (type-only) |
| `../redact.js` | `redactSecrets` | Import |
| `./types.js` | `AttemptOutcome, AttemptRow, Cost, LearningKind, LearningTier, TaskStatus, TaskTruth, TraceStep` | Import (type-only) |

**Exports:**
- Interfaces: `LearningTask`, `RunRejection`, `LearningRun`, `CreateRunInput`, `ListTasksOptions`, `ListAttemptsOptions`, `PassRate`
- Functions:

  ```text
  ensureLearningSchema, createRun, finishRun, addRejection, getRun, latestRun, insertTask, listTasks,
  markStale, insertAttempt, listAttempts, attemptsExist, passRate
  ```

- Constants: `SIGNAL_KINDS`, `SIGNAL_TIERS`, `MAX_ANSWER_CHARS`

---

### `src/learn/learning-store.ts` - The learning trace database: `<configDir>/learned/learning.sqlite`.

**Node.js Built-in Dependencies:**
| Module | Import |
|--------|--------|
| `fs` | `default` |
| `path` | `default` |

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `../sqlite.js` | `Database` | Import |
| `../paths.js` | `getLearningDbPath, tryChmod` | Import |
| `./learning-db.js` | `ensureLearningSchema` | Import |

**Exports:**
- Interfaces: `OpenLearningDbOptions`
- Functions: `migrateLearningSchema`, `openLearningDb`
- Constants: `LEARNING_TABLES`

---

### `src/learn/pii-redactor.ts` - PII redaction for learned text.

**Exports:**
- Functions: `redactPii`
- Constants: `PII_PATTERNS`

---

### `src/learn/prng.ts` - The seeded generator of the learn feature. Imports nothing.

**Exports:**
- Functions: `mulberry32`

---

### `src/learn/prompts.ts` - Prompts for every role a learning run uses.

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `../redact.js` | `redactSecrets` | Import |
| `./types.js` | `KnowledgeEntry, ProposedEntry, SourceRef, TraceStep` | Import (type-only) |
| `./types.js` | `LearningKind` | Import (type-only) |

**Exports:**
- Interfaces:

  ```text
  BootstrapStats, DiagnosisFailure, DiagnosePromptInput, EditBriefInput, SplitFailure,
  SplitPromptInput, MergeEntriesPromptInput, ReflectEvidence, ReflectPromptInput
  ```

- Functions:

  ```text
  solverSystemPrompt, bootstrapperSystemPrompt, bootstrapperBrief, mergeInstructionPrompt,
  diagnosePrompt, editBrief, splitPrompt, mergeEntriesPrompt, reflectPrompt
  ```

- Constants: `SOLVER_ANSWER_FORMAT`, `BOOTSTRAP_SKILL_SLUGS`

---

### `src/learn/report.ts` - `learn report`: what a run changed, what it cost, and what it refused.

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `../sqlite.js` | `Database` | Import (type-only) |
| `./learning-db.js` | `getRun, latestRun, listAttempts, passRate, LearningRun, PassRate` | Import |
| `./knowledge-db.js` | `listActive, listCandidates` | Import |
| `./types.js` | `KnowledgeEntry, LearnDbs` | Import (type-only) |

**Exports:**
- Interfaces: `ReportMerge`, `SplitReport`, `ReportModel`
- Functions: `buildReport`, `latestRunId`, `formatReport`

---

### `src/learn/sdk-tools.ts` - The in-process `episodic-learn` MCP server a solver or learner subprocess sees.

**External Dependencies:**
| Package | Import |
|---------|--------|
| `zod` | `z` |
| `@anthropic-ai/claude-agent-sdk` | `createSdkMcpServer, tool, McpSdkServerConfigWithInstance, SdkMcpToolDefinition` |

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./learn-handlers.js` | `learnDigest, learnRead, learnSearch, learnSkills, LearnDigestContext, LearnContext` | Import |
| `./types.js` | `ProposedEntry` | Import (type-only) |
| `./learn-config.js` | `learnConfig` | Import |

**Exports:**
- Interfaces: `LearnToolServerOptions`, `SearchGate`
- Functions: `servedToolNames`, `boundToolText`, `buildLearnToolServer`
- Constants: `SERVER_NAME`, `SERVED_TOOL_NAMES`, `PROPOSE_TOOL_NAME`, `PROPOSAL_RECEIVED_MESSAGE`, `SEARCH_BUDGET_SPENT_MESSAGE`

---

### `src/learn/semaphore.ts` - The one subprocess semaphore (spec §7 rule 10a).

**Node.js Built-in Dependencies:**
| Module | Import |
|--------|--------|
| `async_hooks` | `AsyncLocalStorage` |

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./learn-config.js` | `learnConfig` | Import |

**Exports:**
- Interfaces: `Semaphore`
- Functions: `createSemaphore`, `globalAgentSemaphore`

---

### `src/learn/skills-tool.ts` - The `skills` MCP tool: read active learned skills out of the knowledge store.

**Node.js Built-in Dependencies:**
| Module | Import |
|--------|--------|
| `fs` | `default` |
| `path` | `default` |

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `../redact.js` | `redactSecrets` | Import |
| `../paths.js` | `getSuperpowersDir` | Import |
| `../digest-inject.js` | `projectKeyFromCwd` | Import |
| `./learn-config.js` | `LEARN_OFF_MESSAGE, learnEnabled` | Import |
| `./learned-text-screen.js` | `screenLearnedText` | Import |
| `./learn-inject.js` | `redactKeepingMarks, RedactFn` | Import |
| `./knowledge-store.js` | `openKnowledgeStore, KnowledgeStore` | Import |
| `./types.js` | `KnowledgeEntry` | Import (type-only) |

**Exports:**
- Interfaces: `SkillsToolParams`
- Functions: `skillsToolText`
- Constants: `NO_SKILLS_MESSAGE`

---

### `src/learn/solver.ts` - The solver: answer one task with the knowledge a snapshot held.

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./grade.js` | `gradeLocate, gradeMulti, gradeRecall, gradeWhen, namesSameFile, parseSolverAnswer` | Import |
| `./knowledge-db.js` | `getEntry, getSnapshot` | Import |
| `./learning-db.js` | `insertAttempt, LearningTask` | Import |
| `./semaphore.js` | `globalAgentSemaphore` | Import |
| `./learn-config.js` | `learnConfig` | Import |
| `./types.js` | `AttemptOutcome, AttemptRow, Cost, KnowledgeEntry, LearnDbs, TraceStep` | Import (type-only) |
| `./sdk-tools.js` | `buildLearnToolServer` | Import |
| `./agent-runner.js` | `runAgent, PidRegistry` | Import |
| `./agent-backend.js` | `callEstimateUsd, LearnStop` | Import |
| `./prompts.js` | `solverSystemPrompt` | Import |
| `../summarizer.js` | `*` | Import |

**Exports:**
- Classes: `BudgetExhausted`, `CallBudget`
- Interfaces: `SolveOptions`, `SolveManyOptions`
- Functions: `callCostUsd`, `promptInputsForSnapshot`, `finalAnswerPrompt`, `readPathsOf`, `citesReadPath`, `solveTask`, `solveMany`

---

### `src/learn/tasks.ts` - Self-practice task generation and staleness checks (spec §4.4).

**Node.js Built-in Dependencies:**
| Module | Import |
|--------|--------|
| `path` | `default` |

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `../sqlite.js` | `Database` | Import (type-only) |
| `../types.js` | `ConversationExchange` | Import (type-only) |
| `../redact.js` | `redactSecrets` | Import |
| `./learned-text-screen.js` | `screenLearnedText` | Import |
| `./learning-db.js` | `insertTask, markStale, LearningTask` | Import |
| `./types.js` | `LearningKind, LearningTier, SourceRef` | Import (type-only) |
| `../summarizer.js` | `callLearnModel` | Import |
| `./prng.js` | `mulberry32` | Import |

**Exports:**
- Interfaces: `SelectSourceOptions`, `GenerateTasksOptions`, `GenerateTasksResult`
- Functions: `selectSourceExchanges`, `paraphrasePrompt`, `promptLeaksAnswerKey`, `parseParaphrase`, `generateTasks`, `checkTasks`
- Constants: `MIN_PER_PROJECT`, `MIN_USER_CHARS`, `MIN_ASSISTANT_CHARS`

---

### `src/learn/types.ts` - Shared types for the Recursa learned-knowledge store.

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `../sqlite.js` | `Database` | Import (type-only) |
| `./knowledge-store.js` | `KnowledgeStore` | Import (type-only) |

**Exports:**
- Interfaces:

  ```text
  SourceRef, ValidationRecord, ProcedureStepSpec, KnowledgeEntry, ProposedEntry, LearnDbs, TaskTruth,
  TraceStep, Cost, AttemptRow
  ```

- Types:

  ```text
  KnowledgeKind, KnowledgeStatus, Confidence, TrustLevel, NewKnowledgeEntry, LearningKind,
  LearningTier, TaskStatus, AttemptOutcome
  ```

- Functions: `isValidSlug`
- Constants: `SLUG_RE`

---

### `src/learn/usage.ts` - Help text for `episodic-memory learn`.

**Exports:**
- Functions: `learnOptionRefusal`
- Constants: `LEARN_USAGE`, `LEARN_OPTIONS_BY_COMMAND`

---

### `src/learn/validate.ts` - Validation: does a candidate edit actually earn its place?

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./learn-config.js` | `learnConfig` | Import |
| `./knowledge-db.js` | `activate, createSnapshot, getBySlug, getEntry, entryName` | Import |
| `./learning-db.js` | `listAttempts, listTasks` | Import |
| `./learned-block.js` | `writeLearnedBlocks` | Import |
| `./types.js` | `AttemptRow, KnowledgeEntry, LearnDbs, ValidationRecord` | Import (type-only) |
| `./solver.js` | `CallBudget, solveTask` | Import (type-only) |
| `./agent-runner.js` | `PidRegistry` | Import (type-only) |
| `./prng.js` | `mulberry32` | Import |

**Exports:**
- Interfaces: `ValidateOptions`
- Types: `ValidationResult`
- Functions: `sampleIds`, `validateCandidate`

---

<a id="dependency-matrix"></a>
## Dependency Matrix

### File Import/Export Matrix

| File | Imports From | Exports To |
|------|--------------|------------|
| `src/sqlite` | 1 file | 29 files |
| `src/paths` | 0 files | 27 files |
| `src/summarizer` | 12 files | 13 files |
| `src/learn/types` | 2 files | 22 files |
| `src/db` | 8 files | 15 files |
| `src/learn/cli-main` | 21 files | 1 file |
| `src/learn/bootstrap` | 16 files | 3 files |
| `src/redact` | 0 files | 17 files |
| `src/learn/leaf-learner` | 15 files | 1 file |
| `src/learn/learner` | 15 files | 1 file |
| `src/learn/solver` | 11 files | 5 files |
| `src/sync-cli` | 16 files | 0 files |
| `src/sync` | 14 files | 2 files |
| `src/learn/learn-config` | 0 files | 15 files |
| `src/topic-job` | 13 files | 1 file |
| `src/digest-job` | 11 files | 2 files |
| `src/indexer` | 10 files | 2 files |
| `src/learn/agent-runner` | 7 files | 5 files |
| `src/learn/learning-db` | 3 files | 9 files |
| `src/mcp-tools` | 10 files | 2 files |
| `src/types` | 0 files | 12 files |
| `src/constants` | 0 files | 11 files |
| `src/doctor` | 10 files | 1 file |
| `src/learn/knowledge-db` | 4 files | 7 files |
| `src/ollama-backend` | 3 files | 8 files |
| `src/search` | 7 files | 4 files |
| `src/digest-db` | 2 files | 8 files |
| `src/embeddings` | 3 files | 7 files |
| `src/learn/knowledge-store` | 4 files | 6 files |
| `src/learn/learn-handlers` | 9 files | 1 file |
| `src/learn/learned-block` | 6 files | 4 files |
| `src/learn/skills-tool` | 8 files | 2 files |
| `src/learn/tasks` | 8 files | 2 files |
| `src/learn/validate` | 8 files | 2 files |
| `src/index` | 9 files | 0 files |
| `src/verify` | 8 files | 1 file |
| `src/derived-text` | 4 files | 4 files |
| `src/digest-compress` | 7 files | 1 file |
| `src/learn/agent-backend` | 4 files | 4 files |
| `src/learn/export` | 7 files | 1 file |

---

<a id="circular-dependency-analysis"></a>
## Circular Dependency Analysis

**1 cyclic component detected** (strongly connected components of the import graph):

- **Runtime components**: 0 (0 files; require attention)
- **Type-only components**: 1 (2 files; a type-only import closes each cycle)

### Type-Only Cyclic Components

Each component needs a type-only import to close its cycle. Type imports are erased at runtime. Each line shows the shortest cycle through the first member:

- src/learn/knowledge-store.ts -> src/learn/types.ts -> src/learn/knowledge-store.ts
  - Members (2): `src/learn/knowledge-store.ts`, `src/learn/types.ts`

---

<a id="visual-dependency-graph"></a>
## Visual Dependency Graph

```mermaid
graph TD
    subgraph Cli
        N0[digest-hook.js]
        N1[ensure-deps.js]
        N2[episodic-memory.js]
        N3[forward-child.js]
        N4[index-conversations.js]
        N5[mcp-server-wrapper.js]
        N6[search-conversations.js]
        N7[sync-hook.js]
    end

    subgraph Root
        N8[api-endpoint]
        N9[archive-path]
        N10[backfill-cli]
        N11[backfill]
        N12[claude-bin]
        N13[cli-usage]
        N14[codex-hook-trust]
        N15[codex-support]
        N16[constants]
        N17[content-text]
        N18[...67 more]
    end

    subgraph Entry
        N19[index]
    end

    subgraph Learn
        N20[agent-backend]
        N21[agent-runner]
        N22[bootstrap]
        N23[cited-ids]
        N24[cli-main]
        N25[entry-order]
        N26[export]
        N27[grade]
        N28[knowledge-db]
        N29[knowledge-gate]
        N30[...23 more]
    end

    N2 --> N3
    N4 --> N3
    N5 --> N1
    N6 --> N3
    N7 --> N1
    N10 --> N13
    N10 --> N11
    N20 --> N8
    N21 --> N12
    N21 --> N20
    N22 --> N28
    N22 --> N29
    N22 --> N23
    N22 --> N20
    N22 --> N21
    N24 --> N12
    N24 --> N28
    N24 --> N26
    N24 --> N25
    N24 --> N22
    N26 --> N25
    N28 --> N25
    N29 --> N23
```

---

<a id="summary-statistics"></a>
## Summary Statistics

| Category | Count |
|----------|-------|
| Total Source Files | 337 |
| Subsystems | 4 |
| Total Lines of Code | 71913 |
| Total Exports | 800 |
| Total Re-exports | 9 |
| Total Classes | 15 |
| Total Interfaces | 166 |
| Total Functions | 460 |
| Total Type Guards | 15 |
| Total Enums | 0 |
| Type-only Imports | 118 |
| Runtime Cyclic Components | 0 |
| Type-only Cyclic Components | 1 |
| Files in Runtime Cycles | 0 |
| Files in Type-only Cycles | 2 |

---

*Version*: 1.15.2
