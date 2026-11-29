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
import { type McpSdkServerConfigWithInstance } from '@anthropic-ai/claude-agent-sdk';
import type { ProposedEntry } from './types.js';
/** The name of the in-process MCP server. The tool names below include the server name, as `mcp__episodic-learn__`. */
export declare const SERVER_NAME = "episodic-learn";
/** The four tools every agent gets, fully qualified as an SDK `allowedTools` entry. */
export declare const SERVED_TOOL_NAMES: readonly ["mcp__episodic-learn__search", "mcp__episodic-learn__read", "mcp__episodic-learn__digest", "mcp__episodic-learn__skills"];
/** The write-shaped exception: learners and bootstrappers only. The write-shaped exception stores nothing. */
export declare const PROPOSE_TOOL_NAME = "mcp__episodic-learn__propose_entry";
/** The exact tool list that a run's agent can see. */
export declare function servedToolNames(allowPropose: boolean): string[];
/** What the server says when a caller hands over a proposal, or drops one, without writing. */
export declare const PROPOSAL_RECEIVED_MESSAGE = "Proposal received. The orchestrator validates it; nothing was written by this tool.";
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
export declare const SEARCH_BUDGET_SPENT_MESSAGE = "The search turns are spent. Do not search again. Read the top 2 candidate paths with read, then answer with a path that you read.";
/**
 * `text` cut to `maxChars` characters, with one line that states how much was cut.
 * Every tool result stays in the prompt of every later turn, so a long result costs again on each turn.
 */
export declare function boundToolText(text: string, maxChars: number): string;
/**
 * Build the server.
 *
 * `tool()` takes a raw Zod shape (`{ query: z.string() }`), not a `z.object`.
 * So the schemas below are plain shape objects.
 */
export declare function buildLearnToolServer(options: LearnToolServerOptions): McpSdkServerConfigWithInstance;
