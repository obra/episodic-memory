/**
 * The in-process `episodic-learn` MCP server a solver or learner subprocess sees.
 *
 * One of the two learn modules allowed to import the Claude Agent SDK (the other
 * is `agent-runner.ts`). Everything the server exposes is read-only except
 * `propose_entry`, which hands a proposal to the orchestrator and writes nothing:
 * validation and storage happen in Node, never in the model (spec §4.2, §7 rule 9).
 *
 * The handlers it registers are the ones in `learn-handlers.ts`; this module is
 * only the SDK surface, so a test can exercise the handlers without an SDK.
 */

import { z } from 'zod';
import {
  createSdkMcpServer,
  tool,
  type McpSdkServerConfigWithInstance,
  type SdkMcpToolDefinition,
} from '@anthropic-ai/claude-agent-sdk';
import {
  learnDigest,
  learnRead,
  learnSearch,
  learnSkills,
  type LearnDigestContext,
  type LearnContext,
} from './learn-handlers.js';
import type { ProposedEntry } from './types.js';
import { learnConfig } from './learn-config.js';

/** The name of the in-process MCP server. The tool names below include the server name, as `mcp__episodic-learn__`. */
export const SERVER_NAME = 'episodic-learn';

/** The four tools every agent gets, fully qualified as an SDK `allowedTools` entry. */
export const SERVED_TOOL_NAMES = [
  'mcp__episodic-learn__search',
  'mcp__episodic-learn__read',
  'mcp__episodic-learn__digest',
  'mcp__episodic-learn__skills',
] as const;

/** The write-shaped exception: learners and bootstrappers only. The write-shaped exception stores nothing. */
export const PROPOSE_TOOL_NAME = 'mcp__episodic-learn__propose_entry';

/** The exact tool list that a run's agent can see. */
export function servedToolNames(allowPropose: boolean): string[] {
  return allowPropose ? [...SERVED_TOOL_NAMES, PROPOSE_TOOL_NAME] : [...SERVED_TOOL_NAMES];
}

/** What the server says when a caller hands over a proposal, or drops one, without writing. */
export const PROPOSAL_RECEIVED_MESSAGE =
  'Proposal received. The orchestrator validates it; nothing was written by this tool.';

/**
 * The settings that `buildLearnToolServer` needs for one agent.
 */
export interface LearnToolServerOptions {
  /** The project key whose digest and skills this agent sees. */
  project: string;
  /** Exchange ids that must never appear in any tool output (the task's answer). */
  hideExchangeIds: string[];
  /** Register `propose_entry` at all. */
  allowPropose: boolean;
  /** Called once per valid proposal. Never awaited for storage. */
  onPropose?: (proposal: ProposedEntry) => void;
  /**
   * The search budget of a solver call. After turn `searchTurns`, `search`, `digest` and `skills`
   * refuse with {@link SEARCH_BUDGET_SPENT_MESSAGE}, so the last turns go to `read`.
   */
  searchGate?: SearchGate;
}

/** The search budget of one solver call: the last turn that may search, and the current turn. */
export interface SearchGate {
  searchTurns: number;
  currentTurn: () => number;
}

/** What `search`, `digest` and `skills` answer after the search turns. */
export const SEARCH_BUDGET_SPENT_MESSAGE =
  'The search turns are spent. Do not search again. Read the top 2 candidate paths with read, then answer with a path that you read.';

/**
 * `text` cut to `maxChars` characters, with one line that states how much was cut.
 * Every tool result stays in the prompt of every later turn, so a long result costs again on each turn.
 */
export function boundToolText(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  return `${text.slice(0, maxChars)}
[result cut: ${maxChars} of ${text.length} characters shown]`;
}

/** A successful MCP tool result, bounded to `EPISODIC_MEMORY_LEARN_TOOL_RESULT_MAX_CHARS`. */
function ok(text: string): { content: Array<{ type: 'text'; text: string }> } {
  return { content: [{ type: 'text', text: boundToolText(text, learnConfig().toolResultMaxChars) }] };
}

/** A failed MCP tool result, bounded the same way. Errors are text, not thrown, so the model can react. */
function fail(text: string): { content: Array<{ type: 'text'; text: string }>; isError: true } {
  return { content: [{ type: 'text', text: boundToolText(text, learnConfig().toolResultMaxChars) }], isError: true };
}

/** True when a solver call is past its search turns. */
function searchSpent(gate: SearchGate | undefined): boolean {
  return gate !== undefined && gate.currentTurn() > gate.searchTurns;
}

function errorText(error: unknown): string {
  return `Error: ${error instanceof Error ? error.message : String(error)}`;
}

const procedureStepSchema = z.object({
  action: z.enum(['search', 'read', 'digest', 'skills', 'check']),
  parameters: z.record(z.string(), z.string()),
});

/**
 * The proposal shape, validated here so a malformed proposal is a model-visible
 * error rather than an exception inside the orchestrator's callback.
 */
const proposalShape = {
  kind: z.enum(['instruction', 'skill', 'reflection']),
  project: z.string().min(1),
  slug: z.string().min(1),
  title: z.string().min(1),
  description: z.string().min(1),
  body: z.string().min(1),
  scope: z.string().min(1),
  confidence: z.enum(['low', 'medium', 'high']),
  steps: z.array(procedureStepSchema).optional(),
  targets: z.array(z.number().int()).optional(),
};

/**
 * Build the server.
 *
 * `tool()` takes a raw Zod shape (`{ query: z.string() }`), not a `z.object`.
 * So the schemas below are plain shape objects.
 */
export function buildLearnToolServer(
  options: LearnToolServerOptions
): McpSdkServerConfigWithInstance {
  const searchCtx: LearnContext = { hideExchangeIds: options.hideExchangeIds };
  const digestCtx: LearnDigestContext = {
    project: options.project,
    hideExchangeIds: options.hideExchangeIds,
  };

  const tools: Array<SdkMcpToolDefinition<any>> = [
    tool(
      'search',
      'Search past conversations. Summaries are off and the task\'s own source exchanges are excluded.',
      {
        query: z.union([z.string().min(2), z.array(z.string().min(2)).min(2).max(5)]),
        mode: z.enum(['vector', 'text', 'both']).optional(),
        limit: z.number().int().min(1).max(50).optional(),
        after: z.string().optional(),
        before: z.string().optional(),
        project: z.string().min(1).optional(),
        session_id: z.string().min(1).optional(),
        git_branch: z.string().min(1).optional(),
      },
      async args => {
        if (searchSpent(options.searchGate)) return fail(SEARCH_BUDGET_SPENT_MESSAGE);
        try {
          return ok(await learnSearch(args, searchCtx));
        } catch (error) {
          return fail(errorText(error));
        }
      }
    ),
    tool(
      'read',
      'Read a conversation JSONL by archive path and optional line range.',
      {
        path: z.string().min(1),
        startLine: z.number().int().min(1).optional(),
        endLine: z.number().int().min(1).optional(),
      },
      async args => {
        try {
          return ok(await learnRead(args));
        } catch (error) {
          return fail(errorText(error));
        }
      }
    ),
    tool(
      'digest',
      'The project digest, read-only. Lines citing the task\'s source exchanges are removed and their ids cannot be expanded.',
      {
        query: z.string().min(1).optional(),
        expand: z.string().min(1).optional(),
        limit: z.number().int().min(1).max(50).optional(),
      },
      async args => {
        if (searchSpent(options.searchGate)) return fail(SEARCH_BUDGET_SPENT_MESSAGE);
        try {
          return ok(await learnDigest(args, digestCtx));
        } catch (error) {
          return fail(errorText(error));
        }
      }
    ),
    tool(
      'skills',
      'List, load or search learned skills. Read-only.',
      {
        get: z.string().min(1).optional(),
        query: z.string().min(1).optional(),
        project: z.string().min(1).optional(),
        limit: z.number().int().min(1).max(50).optional(),
      },
      async args => {
        if (searchSpent(options.searchGate)) return fail(SEARCH_BUDGET_SPENT_MESSAGE);
        try {
          return ok(await learnSkills(args));
        } catch (error) {
          return fail(errorText(error));
        }
      }
    ),
  ];

  if (options.allowPropose) {
    tools.push(
      tool(
        'propose_entry',
        'Propose a learned entry for this run. The orchestrator validates, grades and stores it; this tool writes nothing.',
        proposalShape,
        async args => {
          const parsed = z.object(proposalShape).safeParse(args);
          if (!parsed.success) {
            const detail = parsed.error.issues
              .map(issue => `${issue.path.join('.') || 'proposal'}: ${issue.message}`)
              .join('; ');
            return fail(`Invalid proposal: ${detail}`);
          }
          const proposal: ProposedEntry = { ...(parsed.data as ProposedEntry) };
          try {
            options.onPropose?.(proposal);
          } catch (error) {
            return fail(errorText(error));
          }
          return ok(PROPOSAL_RECEIVED_MESSAGE);
        }
      )
    );
  }

  const server = createSdkMcpServer({ name: SERVER_NAME, version: '1.0.0', tools });
  assertRegisteredToolsMatchServedList(server, options.allowPropose);
  return server;
}

/**
 * `allowedTools` is a wildcard (`mcp__episodic-learn__*`).
 * The wildcard would grant a tool registered here but missing from {@link SERVED_TOOL_NAMES}.
 * The grant applies wherever `canUseTool` is not the only gate. Fail at build time
 * instead of discovering the drift from a solver transcript.
 */
function assertRegisteredToolsMatchServedList(
  server: McpSdkServerConfigWithInstance,
  allowPropose: boolean
): void {
  const instance = server.instance as unknown as {
    _registeredTools?: Record<string, unknown>;
  };
  const registered = Object.keys(instance._registeredTools ?? {}).sort();
  const prefix = `mcp__${SERVER_NAME}__`;
  const expected = servedToolNames(allowPropose)
    .map(name => (name.startsWith(prefix) ? name.slice(prefix.length) : name))
    .sort();
  if (registered.join('\0') !== expected.join('\0')) {
    throw new Error(
      `episodic-learn tool registration drifted from the served list ` +
        `(registered: ${registered.join(', ') || 'none'}; ` +
        `served: ${expected.join(', ') || 'none'}). ` +
        `allowedTools uses a wildcard, so an unlisted registration must not pass silently.`
    );
  }
}
