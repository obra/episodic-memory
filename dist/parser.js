import fs from 'fs';
import readline from 'readline';
import path from 'path';
import crypto from 'crypto';
import { extractContentText, safeParseJson } from './content-text.js';
/**
 * The id of a finished exchange, and its tool calls stamped with that id.
 *
 * Both readers use this function, so an exchange of either harness gets an id by one formula: the MD5 of the archive
 * path and the line range. `toolCalls` is `undefined` when the exchange made no tool call.
 */
function identifyExchange(archivePath, builder) {
    const id = crypto
        .createHash('md5')
        .update(`${archivePath}:${builder.userLine}-${builder.lastAssistantLine}`)
        .digest('hex');
    const toolCalls = builder.toolCalls.map(tc => ({ ...tc, exchangeId: id }));
    return { id, toolCalls: toolCalls.length > 0 ? toolCalls : undefined };
}
async function detectConversationHarness(filePath) {
    const fileStream = fs.createReadStream(filePath);
    const rl = readline.createInterface({
        input: fileStream,
        crlfDelay: Infinity
    });
    for await (const line of rl) {
        if (!line.trim())
            continue;
        try {
            const parsed = JSON.parse(line);
            if (parsed.payload &&
                (parsed.type === 'session_meta' ||
                    parsed.type === 'turn_context' ||
                    parsed.type === 'response_item' ||
                    parsed.type === 'event_msg' ||
                    parsed.type === 'compacted')) {
                return 'codex';
            }
            return 'claude';
        }
        catch {
            continue;
        }
    }
    return 'claude';
}
/**
 * Parse a conversation transcript into exchanges.
 *
 * The function reads the file to detect its format. A Codex transcript uses the Codex reader.
 * Every other transcript uses the Claude reader.
 *
 * @param filePath the transcript file to read
 * @param projectName the project name to store on each exchange
 * @param archivePath the archive path to store on each exchange
 */
export async function parseConversation(filePath, projectName, archivePath) {
    const harness = await detectConversationHarness(filePath);
    if (harness === 'codex') {
        return parseCodexConversation(filePath, projectName, archivePath);
    }
    return parseClaudeConversation(filePath, projectName, archivePath);
}
async function parseClaudeConversation(filePath, projectName, archivePath) {
    const exchanges = [];
    const fileStream = fs.createReadStream(filePath);
    const rl = readline.createInterface({
        input: fileStream,
        crlfDelay: Infinity
    });
    let lineNumber = 0;
    let currentExchange = null;
    const toolCallsByUseId = new Map();
    const finalizeExchange = () => {
        if (currentExchange && currentExchange.assistantMessages.length > 0) {
            const { id: exchangeId, toolCalls } = identifyExchange(archivePath, currentExchange);
            const exchange = {
                id: exchangeId,
                project: currentExchange.project,
                timestamp: currentExchange.timestamp,
                userMessage: currentExchange.userMessage,
                assistantMessage: currentExchange.assistantMessages.join('\n\n'),
                archivePath,
                lineStart: currentExchange.userLine,
                lineEnd: currentExchange.lastAssistantLine,
                parentUuid: currentExchange.parentUuid,
                isSidechain: currentExchange.isSidechain,
                harness: currentExchange.harness,
                sessionId: currentExchange.sessionId,
                cwd: currentExchange.cwd,
                gitBranch: currentExchange.gitBranch,
                claudeVersion: currentExchange.claudeVersion,
                agentVersion: currentExchange.agentVersion,
                model: currentExchange.model,
                modelProvider: currentExchange.modelProvider,
                thinkingLevel: currentExchange.thinkingLevel,
                thinkingDisabled: currentExchange.thinkingDisabled,
                thinkingTriggers: currentExchange.thinkingTriggers,
                toolCalls
            };
            exchanges.push(exchange);
        }
    };
    for await (const line of rl) {
        lineNumber++;
        try {
            const parsed = JSON.parse(line);
            // Skip non-message types
            if (parsed.type !== 'user' && parsed.type !== 'assistant') {
                continue;
            }
            if (!parsed.message) {
                continue;
            }
            // Extract text from message content
            let text = '';
            const toolCalls = [];
            if (typeof parsed.message.content === 'string') {
                text = parsed.message.content;
            }
            else if (Array.isArray(parsed.message.content)) {
                // Extract text blocks
                const textBlocks = parsed.message.content
                    .filter(block => block.type === 'text' && block.text)
                    .map(block => block.text);
                text = textBlocks.join('\n');
                // Extract tool use blocks
                if (parsed.message.role === 'assistant') {
                    for (const block of parsed.message.content) {
                        if (block.type === 'tool_use') {
                            const useId = typeof block.id === 'string' && block.id
                                ? block.id
                                : crypto.randomUUID();
                            const toolCall = {
                                id: useId,
                                exchangeId: '', // The parser sets this after it knows the exchange ID.
                                toolName: block.name || 'unknown',
                                toolInput: block.input,
                                isError: false,
                                timestamp: parsed.timestamp || new Date().toISOString()
                            };
                            toolCalls.push(toolCall);
                            toolCallsByUseId.set(useId, toolCall);
                        }
                    }
                }
                // Match tool_result blocks to earlier tool_use via tool_use_id
                if (parsed.message.role === 'user') {
                    for (const block of parsed.message.content) {
                        if (block.type === 'tool_result') {
                            const useId = block.tool_use_id;
                            if (typeof useId !== 'string' || !useId)
                                continue;
                            const existing = toolCallsByUseId.get(useId);
                            if (!existing)
                                continue;
                            const output = stringifyToolOutput(block.content);
                            if (output !== undefined) {
                                existing.toolResult = output;
                            }
                            existing.isError = Boolean(block.is_error);
                        }
                    }
                }
            }
            // Skip empty messages
            if (!text.trim() && toolCalls.length === 0) {
                continue;
            }
            if (parsed.message.role === 'user') {
                // Finalize previous exchange before starting new one
                finalizeExchange();
                // Start new exchange
                currentExchange = {
                    project: projectName,
                    userMessage: text || '(tool results only)',
                    userLine: lineNumber,
                    assistantMessages: [],
                    lastAssistantLine: lineNumber,
                    timestamp: parsed.timestamp || new Date().toISOString(),
                    parentUuid: parsed.parentUuid,
                    isSidechain: parsed.isSidechain,
                    harness: 'claude',
                    sessionId: parsed.sessionId,
                    cwd: parsed.cwd,
                    gitBranch: parsed.gitBranch,
                    claudeVersion: parsed.version,
                    agentVersion: parsed.version,
                    model: parsed.message.model,
                    thinkingLevel: parsed.thinkingMetadata?.level,
                    thinkingDisabled: parsed.thinkingMetadata?.disabled,
                    thinkingTriggers: parsed.thinkingMetadata?.triggers ? JSON.stringify(parsed.thinkingMetadata.triggers) : undefined,
                    toolCalls: []
                };
            }
            else if (parsed.message.role === 'assistant' && currentExchange) {
                // Accumulate assistant messages
                if (text.trim()) {
                    currentExchange.assistantMessages.push(text);
                }
                currentExchange.lastAssistantLine = lineNumber;
                // Add tool calls to current exchange
                if (toolCalls.length > 0) {
                    currentExchange.toolCalls.push(...toolCalls);
                }
                // Update timestamp to last assistant message
                if (parsed.timestamp) {
                    currentExchange.timestamp = parsed.timestamp;
                }
                // Update metadata from assistant messages (use most recent)
                if (parsed.sessionId)
                    currentExchange.sessionId = parsed.sessionId;
                if (parsed.cwd)
                    currentExchange.cwd = parsed.cwd;
                if (parsed.gitBranch)
                    currentExchange.gitBranch = parsed.gitBranch;
                if (parsed.version) {
                    currentExchange.claudeVersion = parsed.version;
                    currentExchange.agentVersion = parsed.version;
                }
                if (parsed.message.model)
                    currentExchange.model = parsed.message.model;
            }
        }
        catch (error) {
            // Skip malformed JSON lines
            continue;
        }
    }
    // Finalize last exchange
    finalizeExchange();
    return exchanges;
}
function stringifyToolOutput(output) {
    if (output === undefined || output === null) {
        return undefined;
    }
    if (typeof output === 'string') {
        return output;
    }
    const text = extractContentText(output);
    if (text.trim()) {
        return text;
    }
    return JSON.stringify(output);
}
function projectFromCwd(cwd) {
    if (!cwd) {
        return undefined;
    }
    const project = path.basename(cwd);
    return project || undefined;
}
async function parseCodexConversation(filePath, projectName, archivePath) {
    const exchanges = [];
    const fileStream = fs.createReadStream(filePath);
    const rl = readline.createInterface({
        input: fileStream,
        crlfDelay: Infinity
    });
    let lineNumber = 0;
    let sessionId;
    let cwd;
    let gitBranch;
    let agentVersion;
    let model;
    let modelProvider;
    let currentExchange = null;
    const toolCallsByCallId = new Map();
    const currentProject = () => projectFromCwd(cwd) || projectName;
    const applyMetadataToCurrentExchange = () => {
        if (!currentExchange) {
            return;
        }
        currentExchange.project = currentProject();
        currentExchange.sessionId = sessionId;
        currentExchange.cwd = cwd;
        currentExchange.gitBranch = gitBranch;
        currentExchange.agentVersion = agentVersion;
        currentExchange.model = model;
        currentExchange.modelProvider = modelProvider;
    };
    const finalizeExchange = () => {
        if (currentExchange && currentExchange.assistantMessages.length > 0) {
            applyMetadataToCurrentExchange();
            const { id: exchangeId, toolCalls } = identifyExchange(archivePath, currentExchange);
            exchanges.push({
                id: exchangeId,
                project: currentExchange.project,
                timestamp: currentExchange.timestamp,
                userMessage: currentExchange.userMessage,
                assistantMessage: currentExchange.assistantMessages.join('\n\n'),
                archivePath,
                lineStart: currentExchange.userLine,
                lineEnd: currentExchange.lastAssistantLine,
                harness: 'codex',
                sessionId: currentExchange.sessionId,
                cwd: currentExchange.cwd,
                gitBranch: currentExchange.gitBranch,
                agentVersion: currentExchange.agentVersion,
                model: currentExchange.model,
                modelProvider: currentExchange.modelProvider,
                toolCalls
            });
        }
        currentExchange = null;
        toolCallsByCallId.clear();
    };
    const startExchange = (text, timestamp) => {
        finalizeExchange();
        currentExchange = {
            project: currentProject(),
            userMessage: text,
            userLine: lineNumber,
            assistantMessages: [],
            lastAssistantLine: lineNumber,
            timestamp,
            harness: 'codex',
            sessionId,
            cwd,
            gitBranch,
            agentVersion,
            model,
            modelProvider,
            toolCalls: []
        };
    };
    const appendToolCall = (payload, timestamp) => {
        if (!currentExchange) {
            return;
        }
        const callId = payload.call_id || crypto.randomUUID();
        let toolInput = payload.arguments;
        if (typeof toolInput === 'string') {
            toolInput = safeParseJson(toolInput);
        }
        else if (payload.input !== undefined) {
            toolInput = payload.input;
        }
        else if (payload.action !== undefined) {
            toolInput = payload.action;
        }
        const toolCall = {
            id: callId,
            exchangeId: '',
            toolName: payload.name || payload.namespace || payload.type || 'unknown',
            toolInput,
            isError: false,
            timestamp
        };
        currentExchange.toolCalls.push(toolCall);
        toolCallsByCallId.set(callId, toolCall);
        currentExchange.lastAssistantLine = lineNumber;
    };
    const appendToolResult = (payload) => {
        const callId = payload.call_id;
        if (!callId) {
            return;
        }
        const toolCall = toolCallsByCallId.get(callId);
        if (!toolCall) {
            return;
        }
        const output = stringifyToolOutput(payload.output);
        if (output !== undefined) {
            toolCall.toolResult = output;
        }
        currentExchange.lastAssistantLine = lineNumber;
    };
    for await (const line of rl) {
        lineNumber++;
        if (!line.trim()) {
            continue;
        }
        try {
            const parsed = JSON.parse(line);
            const payload = parsed.payload;
            const timestamp = parsed.timestamp || new Date().toISOString();
            if (parsed.type === 'session_meta' && payload) {
                sessionId = payload.id || sessionId;
                cwd = payload.cwd || cwd;
                gitBranch = payload.git?.branch || gitBranch;
                agentVersion = payload.cli_version || agentVersion;
                modelProvider = payload.model_provider || modelProvider;
                applyMetadataToCurrentExchange();
                continue;
            }
            if (parsed.type === 'turn_context' && payload) {
                cwd = payload.cwd || cwd;
                model = payload.model || model;
                applyMetadataToCurrentExchange();
                continue;
            }
            if (parsed.type !== 'response_item' || !payload) {
                continue;
            }
            if (payload.type === 'message') {
                const text = extractContentText(payload.content);
                if (!text.trim()) {
                    continue;
                }
                if (payload.role === 'user') {
                    startExchange(text, timestamp);
                }
                else if (payload.role === 'assistant') {
                    const exchange = currentExchange;
                    if (exchange) {
                        exchange.assistantMessages.push(text);
                        exchange.lastAssistantLine = lineNumber;
                        exchange.timestamp = timestamp;
                    }
                }
            }
            else if (payload.type === 'function_call' || payload.type === 'custom_tool_call' || payload.type === 'tool_search_call' || payload.type === 'local_shell_call') {
                appendToolCall(payload, timestamp);
            }
            else if (payload.type === 'function_call_output' || payload.type === 'custom_tool_call_output' || payload.type === 'tool_search_output' || payload.type === 'local_shell_call_output') {
                appendToolResult(payload);
            }
        }
        catch {
            // Skip malformed JSON lines
            continue;
        }
    }
    finalizeExchange();
    return exchanges;
}
/**
 * Parse a conversation file and name its project.
 *
 * The project name is the name of the folder that holds the file, or `unknown` when that name is empty.
 * The archive path of each exchange is the file path.
 */
export async function parseConversationFile(filePath) {
    // Extract project name from path (directory name before the .jsonl file).
    // path.dirname and path.basename handle both POSIX (/) and Windows (\) separators.
    const parentDir = path.basename(path.dirname(filePath));
    const project = parentDir || 'unknown';
    const exchanges = await parseConversation(filePath, project, filePath);
    return {
        project,
        exchanges
    };
}
