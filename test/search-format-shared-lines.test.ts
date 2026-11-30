import { describe, it, expect } from 'vitest';
import { formatResults, formatMultiConceptResults } from '../src/search.js';
import type { ConversationExchange, MultiConceptResult, SearchResult } from '../src/types.js';

// The two formatters print the same tool line and the same archive line. These tests pin the exact text, so the
// shared lines stay equal in both formatters.

const base: ConversationExchange = {
  id: 'ex-1',
  project: 'demo',
  timestamp: '2026-08-30T12:00:00.000Z',
  userMessage: 'u',
  assistantMessage: 'a',
  archivePath: '/tmp/em-missing-archive.jsonl',
  lineStart: 3,
  lineEnd: 9,
};

const withTools: ConversationExchange = {
  ...base,
  toolCalls: [
    { id: 't1', exchangeId: 'ex-1', toolName: 'Read', toolInput: {}, isError: false, timestamp: base.timestamp },
    { id: 't2', exchangeId: 'ex-1', toolName: 'Edit', toolInput: {}, isError: false, timestamp: base.timestamp },
    { id: 't3', exchangeId: 'ex-1', toolName: 'Read', toolInput: {}, isError: false, timestamp: base.timestamp },
  ],
} as ConversationExchange;

const TOOLS = '   Tools: Read(2), Edit(1)\n';
const ARCHIVE = '   Lines 3-9 in /tmp/em-missing-archive.jsonl (0KB, ≥9 lines)\n\n';

describe('the shared lines of the result formatters', () => {
  it('formatResults prints the tool line and the archive line', async () => {
    const r: SearchResult = { exchange: withTools, similarity: 0.5, snippet: 'snip' };
    expect(await formatResults([r])).toBe(
      `Found 1 relevant conversation:\n\n1. [demo, 2026-08-30] - 50% match\n   "snip"\n${TOOLS}${ARCHIVE}`,
    );
  });

  it('formatMultiConceptResults prints the same tool line and archive line', async () => {
    const r: MultiConceptResult = { exchange: withTools, similarity: 0.5, snippet: 'snip', conceptSimilarities: [0.4, 0.6], averageSimilarity: 0.5 };
    expect(await formatMultiConceptResults([r], ['a', 'b'])).toBe(
      `Found 1 conversation matching all concepts [a + b]:\n\n1. [demo, 2026-08-30] - 50% avg match\n   Concepts: a: 40%, b: 60%\n   "snip"\n${TOOLS}${ARCHIVE}`,
    );
  });

  it('both print no tool line when the exchange has no tool calls', async () => {
    const single = await formatResults([{ exchange: base, snippet: 's' } as SearchResult]);
    const multi = await formatMultiConceptResults(
      [{ exchange: base, snippet: 's', conceptSimilarities: [1], averageSimilarity: 1 } as MultiConceptResult],
      ['a'],
    );
    expect(single).not.toContain('Tools:');
    expect(multi).not.toContain('Tools:');
    expect(single.endsWith(ARCHIVE)).toBe(true);
    expect(multi.endsWith(ARCHIVE)).toBe(true);
  });
});
