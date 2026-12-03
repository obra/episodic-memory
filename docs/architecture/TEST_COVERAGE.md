<!-- repo-map:no-verification -->
<!-- GENERATED FILE -- do not edit by hand.
     Regenerate with `repo-tools map`. -->

# Test Coverage Analysis

## Summary

| Metric | Count |
|--------|-------|
| Total Source Files | 119 |
| Total Test Files | 200 |
| Source Files with Tests | 96 |
| Source Files without Tests | 23 |
| Coverage (raw, direct-import) | **80.7%** |
---

## Source Files Not Imported By A Test

The following 23 source files are not directly imported by any test file:

### root/

- `cli/digest-hook.js`
- `cli/episodic-memory.js`
- `cli/forward-child.js`
- `cli/index-conversations.js`
- `cli/mcp-server-wrapper.js`
- `cli/search-conversations.js`
- `cli/sync-hook.js`
- `src/backfill-cli.ts`
- `src/credential-env.ts`
- `src/doctor-cli.ts`
- `src/fts-query.ts`
- `src/index-cli.ts`
- `src/index.ts`
- `src/learn-cli.ts`
- `src/mcp-server.ts`
- `src/model-cli.ts`
- `src/search-cli.ts`
- `src/show-cli.ts`
- `src/stats-cli.ts`
- `src/sync-cli.ts`
- `src/topic-time.ts`
- `src/topic-tool.ts`

### learn/

- `src/learn/pii-redactor.ts`

---

## Source Files Imported By A Test

| Source File | Test Files |
|-------------|------------|
| `cli/ensure-deps.js` | `ensure-deps-prune.test.ts`, `ensure-deps-repair.test.ts`, `runtime-imports.test.ts` |
| `src/api-endpoint.ts` | `security-speed-helpers.test.ts` |
| `src/archive-path.ts` | `archive-path-edges.test.ts`, `archive-path.test.ts` |
| `src/backfill.ts` | `backfill-gpu-reservation.test.ts`, `backfill.test.ts` |
| `src/claude-bin.ts` | `claude-bin-deferral.test.ts`, `claude-bin.test.ts`, `digest-gpu-reservation.test.ts`, `agent-runner.test.ts`, `learn-cli.test.ts`, `topic-job.test.ts` |
| `src/cli-usage.ts` | `cli-usage.test.ts` |
| `src/codex-hook-trust.ts` | `app-server-stdin-error.test.ts`, `codex-doctor.test.ts`, `codex-hook-trust.test.ts` |
| `src/codex-support.ts` | `codex-support-extra.test.ts`, `codex-support.test.ts` |
| `src/constants.ts` | `constants.test.ts`, `digest-prompts.test.ts`, `embeddings-format.test.ts`, `oversized-message-guard.test.ts`, `sync-helpers.test.ts`, `topic-prompts.test.ts` |
| `src/content-text.ts` | `content-text.test.ts` |
| `src/db.ts` | `codex-transcripts.test.ts`, `cross-harness-recall.test.ts`, `db-helpers.test.ts`, `db.test.ts`, `digest-db.test.ts`, `digest-gpu-reservation.test.ts`, `digest-hook.test.ts`, `digest-job.test.ts`, `digest-mcp.test.ts`, `digest-model-label.test.ts`, `digest-prompt-budget.test.ts`, `doctor.test.ts`, `embedding-migration-helpers.test.ts`, `embedding-stack.test.ts`, `exchange-vectors.test.ts`, `index-honours-marker.test.ts`, `indexer-db-close.test.ts`, `integration.test.ts`, `learn-handlers.test.ts`, `mcp-tools.test.ts`, `oversized-message-guard.test.ts`, `prune.test.ts`, `search-embeddings-unavailable.test.ts`, `search-text-row-similarity.test.ts`, `sync-incremental-and-db.test.ts`, `sync-marker-scan.test.ts`, `text-search-multiword.test.ts`, `tool-calls-cascade.test.ts`, `topic-job.test.ts`, `topic-phase.test.ts`, `topic-tool.test.ts`, `vector-search-filters.test.ts`, `verify.test.ts` |
| `src/deferral.ts` | `claude-auth-deferral.test.ts`, `claude-bin-deferral.test.ts`, `ollama-backend.test.ts`, `ollama-unavailable.test.ts`, `summarizer-claude-path.test.ts` |
| `src/deps-health.ts` | `deps-health.test.ts`, `ensure-deps-repair.test.ts` |
| `src/derived-text.ts` | `derived-text.test.ts` |
| `src/digest-compress.ts` | `digest-compress.test.ts`, `digest-gpu-reservation.test.ts` |
| `src/digest-db.ts` | `derived-text.test.ts`, `digest-compress.test.ts`, `digest-db.test.ts`, `digest-gpu-reservation.test.ts`, `digest-hook.test.ts`, `digest-inject.test.ts`, `digest-job.test.ts`, `digest-mcp.test.ts`, `digest-model-label.test.ts`, `digest-prompts.test.ts`, `learn-handlers.test.ts`, `prune.test.ts` |
| `src/digest-inject.ts` | `digest-hook.test.ts`, `digest-inject.test.ts`, `learn-handlers.test.ts`, `skills-tool.test.ts`, `topic-tool.test.ts` |
| `src/digest-job.ts` | `digest-gpu-reservation.test.ts`, `digest-job.test.ts`, `digest-model-label.test.ts`, `digest-prompt-budget.test.ts` |
| `src/digest-phase.ts` | `digest-mcp.test.ts` |
| `src/digest-prompts.ts` | `digest-prompt-budget.test.ts`, `digest-prompts.test.ts`, `smoke.test.ts`, `topic-prompts.test.ts` |
| `src/digest-tool.ts` | `digest-mcp.test.ts` |
| `src/digest-validate.ts` | `digest-validate.test.ts` |
| `src/doctor-learn.ts` | `doctor.test.ts` |
| `src/doctor.ts` | `codex-doctor.test.ts`, `doctor.test.ts` |
| `src/embedding-migration.ts` | `embedding-migration-helpers.test.ts`, `embedding-migration.test.ts`, `exchange-vectors.test.ts` |
| `src/embedding-model.ts` | `embedding-model.test.ts`, `global-setup.test.ts` |
| `src/embedding-stack.ts` | `install-versions.test.ts`, `embedding-stack.test.ts` |
| `src/embeddings.ts` | `embedding-migration.test.ts`, `embedding-model.test.ts`, `embedding-parity.test.ts`, `embeddings-format.test.ts`, `embeddings-unavailable.test.ts`, `index-honours-marker.test.ts`, `indexer-db-close.test.ts`, `integration.test.ts`, `multi-concept.test.ts`, `query-prefix.test.ts`, `search-embeddings-unavailable.test.ts`, `search-text-row-similarity.test.ts`, `sync-embeddings-unavailable.test.ts`, `sync-marker-scan.test.ts`, `vector-search-filters.test.ts`, `verify.test.ts` |
| `src/exclusion-marker.ts` | `sync-marker-scan.test.ts` |
| `src/fs-retry.ts` | `sync-copy-retry.test.ts` |
| `src/gpu-reservation.ts` | `gpu-reservation.test.ts` |
| `src/indexer.ts` | `dangling-project-link.test.ts`, `exclude-nested.test.ts`, `incremental-indexing.test.ts`, `index-honours-marker.test.ts`, `indexer-db-close.test.ts`, `learn-handlers.test.ts`, `search-metadata-filters.test.ts`, `vanished-transcript.test.ts` |
| `learn/agent-backend.ts` | `agent-backend.test.ts` |
| `learn/agent-runner.ts` | `agent-backend.test.ts`, `agent-runner.test.ts` |
| `learn/bootstrap.ts` | `bootstrap.test.ts`, `relay-task7-findings.test.ts` |
| `learn/cited-ids.ts` | `cited-ids.test.ts`, `relay-challenger.test.ts` |
| `learn/cli-main.ts` | `export.test.ts`, `learn-cli.test.ts`, `relay-task6-findings.test.ts` |
| `learn/entry-order.ts` | `entry-order.test.ts` |
| `learn/export.ts` | `export.test.ts` |
| `learn/grade.ts` | `grade.test.ts`, `relay-task4-findings.test.ts` |
| `learn/knowledge-db.ts` | `doctor.test.ts`, `env-learn-topics.test.ts`, `learn.test.ts`, `mcp.test.ts`, `export.test.ts`, `knowledge-db.test.ts`, `knowledge-store.test.ts`, `leaf-learner.test.ts`, `learn-cli.test.ts`, `learned-block.test.ts`, `learner.test.ts`, `relay-task8-challenger.test.ts`, `relay-task9-findings.test.ts`, `report.test.ts`, `skills-tool.test.ts`, `solver.test.ts`, `validate.test.ts` |
| `learn/knowledge-gate.ts` | `knowledge-gate.test.ts`, `relay-challenger.test.ts` |
| `learn/knowledge-store.ts` | `doctor.test.ts`, `env-learn-topics.test.ts`, `learn.test.ts`, `mcp.test.ts`, `bootstrap.test.ts`, `export.test.ts`, `knowledge-db.test.ts`, `knowledge-store-write-lock.test.ts`, `knowledge-store.test.ts`, `leaf-learner.test.ts`, `learn-cli.test.ts`, `learned-block.test.ts`, `learner.test.ts`, `learning-store.test.ts`, `relay-task6-findings.test.ts`, `relay-task8-challenger.test.ts`, `relay-task9-findings.test.ts`, `report.test.ts`, `skills-tool.test.ts`, `solver.test.ts`, `validate.test.ts` |
| `learn/leaf-learner.ts` | `leaf-learner.test.ts`, `relay-task8-challenger.test.ts` |
| `learn/learn-config.ts` | `env-learn-topics.test.ts`, `agent-backend.test.ts`, `knowledge-gate.test.ts`, `learn-config.test.ts`, `learn-handlers.test.ts` |
| `learn/learn-handlers.ts` | `learn-handlers.test.ts` |
| `learn/learn-inject.ts` | `digest-hook.test.ts`, `learn-inject.test.ts`, `relay-findings.test.ts` |
| `learn/learn-lock.ts` | `learn-cli.test.ts`, `learn-lock.test.ts` |
| `learn/learned-block.ts` | `learned-block.test.ts`, `relay-findings.test.ts` |
| `learn/learned-text-screen.ts` | `learn-inject.test.ts`, `learned-text-screen.test.ts` |
| `learn/learner.ts` | `learner.test.ts`, `relay-task9-findings.test.ts` |
| `learn/learning-db.ts` | `doctor.test.ts`, `bootstrap.test.ts`, `leaf-learner.test.ts`, `learn-cli.test.ts`, `learner.test.ts`, `learning-db.test.ts`, `relay-task4-findings.test.ts`, `relay-task6-findings.test.ts`, `relay-task8-challenger.test.ts`, `relay-task9-findings.test.ts`, `report.test.ts`, `solver.test.ts`, `tasks.test.ts`, `validate.test.ts` |
| `learn/learning-store.ts` | `digest-hook.test.ts`, `doctor.test.ts`, `bootstrap.test.ts`, `export.test.ts`, `knowledge-db.test.ts`, `leaf-learner.test.ts`, `learn-cli.test.ts`, `learn-inject.test.ts`, `learned-block.test.ts`, `learner.test.ts`, `learning-db.test.ts`, `learning-store.test.ts`, `relay-task4-findings.test.ts`, `relay-task6-findings.test.ts`, `relay-task8-challenger.test.ts`, `relay-task9-findings.test.ts`, `report.test.ts`, `solver.test.ts`, `tasks.test.ts`, `validate.test.ts` |
| `learn/prng.ts` | `prng.test.ts` |
| `learn/prompts.ts` | `prompts.test.ts` |
| `learn/report.ts` | `report.test.ts` |
| `learn/sdk-tools.ts` | `agent-backend.test.ts`, `agent-runner.test.ts`, `bootstrap.test.ts`, `sdk-tools.test.ts` |
| `learn/semaphore.ts` | `relay-task5-findings.test.ts`, `semaphore.test.ts` |
| `learn/skills-tool.ts` | `skills-tool.test.ts` |
| `learn/solver.ts` | `bootstrap.test.ts`, `leaf-learner.test.ts`, `learner.test.ts`, `relay-task8-challenger.test.ts`, `relay-task9-findings.test.ts`, `solver.test.ts`, `validate.test.ts` |
| `learn/tasks.ts` | `relay-task4-findings.test.ts`, `tasks.test.ts` |
| `learn/types.ts` | `doctor.test.ts`, `bootstrap.test.ts`, `cited-ids.test.ts`, `export.test.ts`, `grade.test.ts`, `knowledge-db.test.ts`, `knowledge-gate.test.ts`, `knowledge-store.test.ts`, `leaf-learner.test.ts`, `learn-cli.test.ts`, `learn-inject.test.ts`, `learned-block.test.ts`, `learner.test.ts`, `learning-db.test.ts`, `prompts.test.ts`, `relay-findings.test.ts`, `relay-task6-findings.test.ts`, `relay-task8-challenger.test.ts`, `relay-task9-findings.test.ts`, `report.test.ts`, `sdk-tools.test.ts`, `skills-tool.test.ts`, `solver.test.ts`, `validate.test.ts` |
| `learn/usage.ts` | `learn-option-refusal.test.ts` |
| `learn/validate.ts` | `validate.test.ts` |
| `src/lockfile.ts` | `index-cli-sync-lock.test.ts`, `learn-cli.test.ts`, `lockfile.test.ts` |
| `src/logging.ts` | `doctor.test.ts`, `logging-append.test.ts`, `logging.test.ts`, `paths-no-create.test.ts`, `sync-cli-disable-auto-sync.test.ts`, `sync-cli-lock.test.ts`, `sync-hook-logging.test.ts` |
| `src/markdown-html.ts` | `markdown-html.test.ts` |
| `src/mcp-auth.ts` | `mcp-auth.test.ts` |
| `src/mcp-schemas.ts` | `mcp-schemas.test.ts`, `topic-tool.test.ts` |
| `src/mcp-tools.ts` | `digest-mcp.test.ts`, `learn-handlers.test.ts`, `mcp-tools.test.ts`, `search-embeddings-unavailable.test.ts`, `topic-tool.test.ts` |
| `src/node-floor.ts` | `node-floor.test.ts`, `sqlite-adapter.test.ts` |
| `src/ollama-backend.ts` | `backfill-gpu-reservation.test.ts`, `claude-bin-deferral.test.ts`, `digest-gpu-reservation.test.ts`, `gpu-reservation.test.ts`, `ollama-backend.test.ts`, `ollama-plain-reply.test.ts`, `ollama-unavailable.test.ts`, `summarizer-gpu-reservation.test.ts`, `summarizer-ollama-fallback.test.ts`, `summarizer-prompt-budget.test.ts`, `sync-banner.test.ts`, `sync-gpu-reservation.test.ts`, `topic-job.test.ts` |
| `src/orphan-reaper.ts` | `orphan-reaper.test.ts` |
| `src/parser.ts` | `codex-transcripts.test.ts`, `index-honours-marker.test.ts`, `integration.test.ts`, `parser-exchange-id.test.ts`, `parser-tool-result.test.ts`, `parser.test.ts` |
| `src/paths.ts` | `codex-transcripts.test.ts`, `dangling-project-link.test.ts`, `knowledge-db.test.ts`, `knowledge-store.test.ts`, `learn-cli.test.ts`, `learn-handlers.test.ts`, `learn-lock.test.ts`, `learning-store.test.ts`, `skills-tool.test.ts`, `solver.test.ts`, `paths-no-create.test.ts`, `paths.test.ts`, `vanished-transcript.test.ts` |
| `src/priority.ts` | `priority.test.ts` |
| `src/prune.ts` | `exchange-vectors.test.ts`, `prune.test.ts` |
| `src/redact.ts` | `ingest-redaction.test.ts`, `mcp-read-redaction.test.ts`, `redact-patterns.test.ts`, `security-speed-helpers.test.ts` |
| `src/reentrancy.ts` | `backfill-cli-gpu-reservation.test.ts`, `digest-gpu-reservation.test.ts`, `digest-job.test.ts`, `digest-prompt-budget.test.ts`, `agent-runner.test.ts`, `reentrancy.test.ts`, `summarizer-api-env.test.ts`, `topic-job.test.ts`, `topic-phase.test.ts` |
| `src/search.ts` | `cosine-similarity.test.ts`, `cross-harness-recall.test.ts`, `integration.test.ts`, `multi-concept.test.ts`, `search-embeddings-unavailable.test.ts`, `search-format-shared-lines.test.ts`, `search-interleave.test.ts`, `search-metadata-filters.test.ts`, `search-text-row-similarity.test.ts`, `search-with-summary.test.ts`, `security-speed-helpers.test.ts`, `sync-incremental-and-db.test.ts`, `text-search-multiword.test.ts`, `vector-search-filters.test.ts` |
| `src/show.ts` | `markdown-html.test.ts`, `mcp-read-redaction.test.ts`, `show.test.ts` |
| `src/sqlite.ts` | `codex-transcripts.test.ts`, `dangling-project-link.test.ts`, `db.test.ts`, `derived-text.test.ts`, `digest-compress.test.ts`, `digest-db.test.ts`, `digest-gpu-reservation.test.ts`, `digest-inject.test.ts`, `digest-job.test.ts`, `digest-model-label.test.ts`, `digest-prompt-budget.test.ts`, `doctor.test.ts`, `embedding-migration.test.ts`, `embedding-stack.test.ts`, `exchange-vectors.test.ts`, `exclude-nested.test.ts`, `incremental-indexing.test.ts`, `index-honours-marker.test.ts`, `indexer-db-close.test.ts`, `integration.test.ts`, `bootstrap.test.ts`, `export.test.ts`, `knowledge-store.test.ts`, `leaf-learner.test.ts`, `learn-cli.test.ts`, `learned-block.test.ts`, `learner.test.ts`, `learning-db.test.ts`, `learning-store.test.ts`, `relay-task4-findings.test.ts`, `relay-task6-findings.test.ts`, `relay-task8-challenger.test.ts`, `relay-task9-findings.test.ts`, `report.test.ts`, `solver.test.ts`, `tasks.test.ts`, `validate.test.ts`, `oversized-message-guard.test.ts`, `prune.test.ts`, `search-metadata-filters.test.ts`, `sqlite-adapter.test.ts`, `stats.test.ts`, `sync-embeddings-unavailable.test.ts`, `sync-incremental-and-db.test.ts`, `sync-marker-scan.test.ts`, `sync.test.ts`, `text-search-multiword.test.ts`, `tool-calls-cascade.test.ts`, `topic-db.test.ts`, `topic-job.test.ts`, `topic-phase.test.ts`, `topic-tool.test.ts`, `vanished-transcript.test.ts` |
| `src/stats.ts` | `stats-format.test.ts`, `stats.test.ts` |
| `src/summarizer.ts` | `app-server-stdin-error.test.ts`, `claude-auth-deferral.test.ts`, `claude-bin-deferral.test.ts`, `digest-model-label.test.ts`, `index-honours-marker.test.ts`, `ollama-plain-reply.test.ts`, `ollama-unavailable.test.ts`, `real-sdk-guard.test.ts`, `summarizer-all-chunks-fail.test.ts`, `summarizer-api-env.test.ts`, `summarizer-claude-path.test.ts`, `summarizer-gpu-reservation.test.ts`, `summarizer-ollama-fallback.test.ts`, `summarizer-options.test.ts`, `summarizer-prompt-budget.test.ts`, `summarizer-text.test.ts`, `topic-job.test.ts`, `verify.test.ts` |
| `src/summary-sentinel.ts` | `summary-sentinel.test.ts` |
| `src/sync-banner.ts` | `sync-banner.test.ts` |
| `src/sync.ts` | `claude-auth-deferral.test.ts`, `claude-bin-deferral.test.ts`, `dangling-project-link.test.ts`, `exclude-nested.test.ts`, `ingest-redaction.test.ts`, `ollama-unavailable.test.ts`, `sync-copy-retry.test.ts`, `sync-embeddings-unavailable.test.ts`, `sync-empty-summary-audit.test.ts`, `sync-gpu-reservation.test.ts`, `sync-helpers.test.ts`, `sync-incremental-and-db.test.ts`, `sync-marker-scan.test.ts`, `sync-pending-and-legacy-retry.test.ts`, `sync-session-id.test.ts`, `sync-skip-summaries.test.ts`, `sync-summary-retry.test.ts`, `sync.test.ts` |
| `src/topic-db.ts` | `derived-text.test.ts`, `topic-db.test.ts`, `topic-job.test.ts`, `topic-tool.test.ts` |
| `src/topic-format.ts` | `derived-text.test.ts`, `topic-format.test.ts`, `topic-prompts.test.ts` |
| `src/topic-job.ts` | `topic-job.test.ts` |
| `src/topic-phase.ts` | `topic-phase.test.ts` |
| `src/topic-prompts.ts` | `topic-prompts.test.ts` |
| `src/topic-validate.ts` | `topic-prompts.test.ts`, `topic-validate.test.ts` |
| `src/types.ts` | `claude-auth-deferral.test.ts`, `claude-bin-deferral.test.ts`, `codex-transcripts.test.ts`, `cross-harness-recall.test.ts`, `db-helpers.test.ts`, `db.test.ts`, `digest-prompt-budget.test.ts`, `digest-prompts.test.ts`, `embedding-migration-helpers.test.ts`, `exchange-vectors.test.ts`, `oversized-message-guard.test.ts`, `prune.test.ts`, `search-embeddings-unavailable.test.ts`, `search-format-shared-lines.test.ts`, `search-text-row-similarity.test.ts`, `search-with-summary.test.ts`, `summarizer-all-chunks-fail.test.ts`, `summarizer-claude-path.test.ts`, `summarizer-gpu-reservation.test.ts`, `summarizer-text.test.ts`, `sync-incremental-and-db.test.ts`, `text-search-multiword.test.ts`, `topic-prompts.test.ts`, `vector-search-filters.test.ts`, `verify.test.ts` |
| `src/verify.ts` | `dangling-project-link.test.ts`, `index-honours-marker.test.ts`, `verify.test.ts` |
| `src/win-command.ts` | `win-command.test.ts` |

---

## Test File Details

| Test File | Imports from Source |
|-----------|---------------------|
| `test/agent-sdk-floor.test.ts` | 0 files |
| `test/allow-scripts-pin.test.ts` | 0 files |
| `test/app-server-stdin-error.test.ts` | 2 files |
| `test/archive-path-edges.test.ts` | 1 files |
| `test/archive-path.test.ts` | 1 files |
| `test/backfill-cli-gpu-reservation.test.ts` | 1 files |
| `test/backfill-gpu-reservation.test.ts` | 2 files |
| `test/backfill.test.ts` | 1 files |
| `test/claude-auth-deferral.test.ts` | 4 files |
| `test/claude-bin-deferral.test.ts` | 6 files |
| `test/claude-bin.test.ts` | 1 files |
| `test/claude-e2e-script.test.ts` | 0 files |
| `test/cli-forward.test.ts` | 0 files |
| `test/cli-usage.test.ts` | 1 files |
| `test/codex-doctor.test.ts` | 2 files |
| `test/codex-e2e-script.test.ts` | 0 files |
| `test/codex-hook-trust.test.ts` | 1 files |
| `test/codex-plugin.test.ts` | 0 files |
| `test/codex-skills.test.ts` | 0 files |
| `test/codex-support-extra.test.ts` | 1 files |
| `test/codex-support.test.ts` | 1 files |
| `test/codex-transcripts.test.ts` | 5 files |
| `test/constants.test.ts` | 1 files |
| `test/content-text.test.ts` | 1 files |
| `test/cosine-similarity.test.ts` | 1 files |
| `test/cpu-class.test.ts` | 0 files |
| `test/cross-harness-recall.test.ts` | 3 files |
| `test/dangling-project-link.test.ts` | 5 files |
| `test/db-helpers.test.ts` | 2 files |
| `test/db.test.ts` | 3 files |
| `test/deps-health.test.ts` | 1 files |
| `test/derived-text.test.ts` | 5 files |
| `test/digest-compress.test.ts` | 3 files |
| `test/digest-db.test.ts` | 3 files |
| `test/digest-gpu-reservation.test.ts` | 8 files |
| `test/digest-hook.test.ts` | 5 files |
| `test/digest-inject.test.ts` | 3 files |
| `test/digest-job.test.ts` | 5 files |
| `test/digest-mcp.test.ts` | 5 files |
| `test/digest-model-label.test.ts` | 5 files |
| `test/digest-prompt-budget.test.ts` | 6 files |
| `test/digest-prompts.test.ts` | 4 files |
| `test/digest-validate.test.ts` | 1 files |
| `test/doctor.test.ts` | 10 files |
| `e2e/cli-flags.test.ts` | 0 files |
| `e2e/coverage.test.ts` | 0 files |
| `e2e/env-flags.test.ts` | 0 files |
| `e2e/env-learn-topics.test.ts` | 3 files |
| `e2e/hooks.test.ts` | 0 files |
| `e2e/install-versions.test.ts` | 1 files |
| `e2e/learn.test.ts` | 2 files |
| `e2e/lifecycle.test.ts` | 0 files |
| `e2e/mcp.test.ts` | 2 files |
| `e2e/smoke.test.ts` | 1 files |
| `test/embedding-migration-helpers.test.ts` | 3 files |
| `test/embedding-migration.test.ts` | 3 files |
| `test/embedding-model.test.ts` | 2 files |
| `test/embedding-parity.test.ts` | 1 files |
| `test/embedding-stack.test.ts` | 3 files |
| `test/embeddings-format.test.ts` | 2 files |
| `test/embeddings-unavailable.test.ts` | 1 files |
| `test/ensure-deps-prune.test.ts` | 1 files |
| `test/ensure-deps-repair.test.ts` | 2 files |
| `test/exchange-vectors.test.ts` | 5 files |
| `test/exclude-nested.test.ts` | 3 files |
| `test/global-setup.test.ts` | 1 files |
| `test/gpu-reservation.test.ts` | 2 files |
| `test/hooks.test.ts` | 0 files |
| `test/incremental-indexing.test.ts` | 2 files |
| `test/index-cli-args.test.ts` | 0 files |
| `test/index-cli-sync-lock.test.ts` | 1 files |
| `test/index-honours-marker.test.ts` | 7 files |
| `test/indexer-db-close.test.ts` | 4 files |
| `test/ingest-redaction.test.ts` | 2 files |
| `test/integration.test.ts` | 5 files |
| `learn/agent-backend.test.ts` | 4 files |
| `learn/agent-runner.test.ts` | 4 files |
| `learn/bootstrap.test.ts` | 8 files |
| `learn/cited-ids.test.ts` | 2 files |
| `learn/entry-order.test.ts` | 1 files |
| `learn/export.test.ts` | 7 files |
| `learn/grade.test.ts` | 2 files |
| `learn/knowledge-db.test.ts` | 5 files |
| `learn/knowledge-gate.test.ts` | 3 files |
| `learn/knowledge-store-write-lock.test.ts` | 1 files |
| `learn/knowledge-store.test.ts` | 5 files |
| `learn/leaf-learner.test.ts` | 8 files |
| `learn/learn-cli.test.ts` | 11 files |
| `learn/learn-config.test.ts` | 1 files |
| `learn/learn-handlers.test.ts` | 8 files |
| `learn/learn-inject.test.ts` | 4 files |
| `learn/learn-lock.test.ts` | 2 files |
| `learn/learn-option-refusal.test.ts` | 1 files |
| `learn/learned-block.test.ts` | 6 files |
| `learn/learned-text-screen.test.ts` | 1 files |
| `learn/learner.test.ts` | 8 files |
| `learn/learning-db.test.ts` | 4 files |
| `learn/learning-store.test.ts` | 4 files |
| `learn/prng.test.ts` | 1 files |
| `learn/prompts.test.ts` | 2 files |
| `learn/relay-challenger.test.ts` | 2 files |
| `learn/relay-findings.test.ts` | 3 files |
| `learn/relay-task4-findings.test.ts` | 5 files |
| `learn/relay-task5-findings.test.ts` | 1 files |
| `learn/relay-task6-findings.test.ts` | 6 files |
| `learn/relay-task7-findings.test.ts` | 1 files |
| `learn/relay-task8-challenger.test.ts` | 8 files |
| `learn/relay-task9-findings.test.ts` | 8 files |
| `learn/report.test.ts` | 7 files |
| `learn/sdk-tools.test.ts` | 2 files |
| `learn/semaphore.test.ts` | 1 files |
| `learn/skills-tool.test.ts` | 6 files |
| `learn/solver.test.ts` | 8 files |
| `learn/tasks.test.ts` | 4 files |
| `learn/validate.test.ts` | 8 files |
| `test/lockfile.test.ts` | 1 files |
| `test/logging-append.test.ts` | 1 files |
| `test/logging.test.ts` | 1 files |
| `test/markdown-html.test.ts` | 2 files |
| `test/mcp-auth.test.ts` | 1 files |
| `test/mcp-protocol.test.ts` | 0 files |
| `test/mcp-read-redaction.test.ts` | 2 files |
| `test/mcp-schemas.test.ts` | 1 files |
| `test/mcp-tools.test.ts` | 2 files |
| `test/multi-concept.test.ts` | 2 files |
| `test/no-native-sqlite.test.ts` | 0 files |
| `test/node-floor.test.ts` | 1 files |
| `test/ollama-backend.test.ts` | 2 files |
| `test/ollama-plain-reply.test.ts` | 2 files |
| `test/ollama-unavailable.test.ts` | 4 files |
| `test/orphan-reaper.test.ts` | 1 files |
| `test/oversized-message-guard.test.ts` | 4 files |
| `test/parser-exchange-id.test.ts` | 1 files |
| `test/parser-tool-result.test.ts` | 1 files |
| `test/parser.test.ts` | 1 files |
| `test/paths-no-create.test.ts` | 2 files |
| `test/paths.test.ts` | 1 files |
| `test/priority.test.ts` | 1 files |
| `test/prune.test.ts` | 5 files |
| `test/query-prefix.test.ts` | 1 files |
| `test/real-sdk-guard.test.ts` | 1 files |
| `test/redact-patterns.test.ts` | 1 files |
| `test/reentrancy.test.ts` | 1 files |
| `test/runtime-imports.test.ts` | 1 files |
| `test/search-agent-template.test.ts` | 0 files |
| `test/search-embeddings-unavailable.test.ts` | 5 files |
| `test/search-format-shared-lines.test.ts` | 2 files |
| `test/search-interleave.test.ts` | 1 files |
| `test/search-metadata-filters.test.ts` | 3 files |
| `test/search-text-row-similarity.test.ts` | 4 files |
| `test/search-with-summary.test.ts` | 2 files |
| `test/security-speed-helpers.test.ts` | 3 files |
| `test/show.test.ts` | 1 files |
| `test/sqlite-adapter.test.ts` | 2 files |
| `test/stats-format.test.ts` | 1 files |
| `test/stats.test.ts` | 2 files |
| `test/summarizer-all-chunks-fail.test.ts` | 2 files |
| `test/summarizer-api-env.test.ts` | 2 files |
| `test/summarizer-claude-path.test.ts` | 3 files |
| `test/summarizer-gpu-reservation.test.ts` | 3 files |
| `test/summarizer-ollama-fallback.test.ts` | 2 files |
| `test/summarizer-options.test.ts` | 1 files |
| `test/summarizer-prompt-budget.test.ts` | 2 files |
| `test/summarizer-text.test.ts` | 2 files |
| `test/summary-sentinel.test.ts` | 1 files |
| `test/sync-banner.test.ts` | 2 files |
| `test/sync-cli-args.test.ts` | 0 files |
| `test/sync-cli-disable-auto-sync.test.ts` | 1 files |
| `test/sync-cli-lock.test.ts` | 1 files |
| `test/sync-cli-reentrancy.test.ts` | 0 files |
| `test/sync-copy-retry.test.ts` | 2 files |
| `test/sync-embeddings-unavailable.test.ts` | 3 files |
| `test/sync-empty-summary-audit.test.ts` | 1 files |
| `test/sync-gpu-reservation.test.ts` | 2 files |
| `test/sync-helpers.test.ts` | 2 files |
| `test/sync-hook-gpu-reservation.test.ts` | 0 files |
| `test/sync-hook-learn-pids.test.ts` | 0 files |
| `test/sync-hook-logging.test.ts` | 1 files |
| `test/sync-incremental-and-db.test.ts` | 5 files |
| `test/sync-marker-scan.test.ts` | 5 files |
| `test/sync-pending-and-legacy-retry.test.ts` | 1 files |
| `test/sync-session-id.test.ts` | 1 files |
| `test/sync-skip-summaries.test.ts` | 1 files |
| `test/sync-summary-retry.test.ts` | 1 files |
| `test/sync.test.ts` | 2 files |
| `test/test-env.test.ts` | 0 files |
| `test/text-search-multiword.test.ts` | 4 files |
| `test/tool-calls-cascade.test.ts` | 2 files |
| `test/topic-db.test.ts` | 2 files |
| `test/topic-format.test.ts` | 1 files |
| `test/topic-job.test.ts` | 8 files |
| `test/topic-phase.test.ts` | 4 files |
| `test/topic-prompts.test.ts` | 6 files |
| `test/topic-tool.test.ts` | 6 files |
| `test/topic-validate.test.ts` | 1 files |
| `test/vanished-transcript.test.ts` | 3 files |
| `test/vector-search-filters.test.ts` | 4 files |
| `test/verify.test.ts` | 5 files |
| `test/version-consistency.test.ts` | 0 files |
| `test/win-command.test.ts` | 1 files |
