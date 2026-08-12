import type { Tool } from '@anthropic-ai/sdk/resources/messages';
import { config } from '../../config.js';
import { getAnthropicClient } from './client.js';

export class ClaudePipelineError extends Error {
  readonly statusCode: number;

  constructor(message: string, statusCode = 502) {
    super(message);
    this.name = 'ClaudePipelineError';
    this.statusCode = statusCode;
  }
}

type ClaudeMessagesClient = {
  messages: {
    create: (params: unknown) => Promise<{
      content: Array<{ type: string; name?: string; input?: unknown }>;
    }>;
  };
};

export type ClaudeUserContent =
  | string
  | Array<
      | { type: 'text'; text: string }
      | {
          type: 'image';
          source: {
            type: 'base64';
            media_type: 'image/jpeg' | 'image/png' | 'image/webp' | 'image/gif';
            data: string;
          };
        }
    >;

export type ClaudeToolPipelineOptions<TResult> = {
  /** Short label for safe server logs (no secrets). */
  logLabel: string;
  system: string;
  /** Plain text or multimodal content blocks (images + text). */
  user: ClaudeUserContent;
  toolName: string;
  toolDescription: string;
  toolInputSchema: Tool.InputSchema;
  maxTokens?: number;
  validate: (toolInput: unknown) => TResult;
  errors: {
    requestFailed: string;
    noToolResult: string;
    invalidFormat: string;
  };
  /** When true, validation failures surface only invalidFormat (no Zod/JSON details). */
  sanitizeValidationErrors?: boolean;
  /**
   * When true (default outside production), log full tool JSON before/after
   * validation plus Zod details. Production keeps only short logs.
   */
  verboseLogging?: boolean;
  /** Optional override for tests (avoids real Anthropic calls). */
  client?: ClaudeMessagesClient;
};

function isVerboseClaudeLogging(explicit?: boolean): boolean {
  if (explicit != null) return explicit;
  return process.env.NODE_ENV !== 'production';
}

/**
 * Shared Claude tool_use → validate → typed result pipeline.
 * Feature-specific prompts, schemas, and error copy stay in callers.
 */
export async function runClaudeToolPipeline<TResult>(
  options: ClaudeToolPipelineOptions<TResult>,
): Promise<TResult> {
  if (!config.anthropicApiKey?.trim()) {
    throw new ClaudePipelineError('Missing API key (ANTHROPIC_API_KEY).', 500);
  }

  const client = options.client ?? getAnthropicClient();
  const maxTokens = options.maxTokens ?? 4096;
  const contentStats = summarizeUserContent(options.user);
  const promptLength = options.system.length + contentStats.textLength;
  const estimatedTokens =
    Math.ceil(promptLength / 4) + contentStats.imageCount * 1600;
  const startedAt = Date.now();

  console.log(`[Claude ${options.logLabel}] request start`, {
    model: config.claudeModel,
    promptLength,
    estimatedTokens,
    maxTokens,
    systemLength: options.system.length,
    userTextLength: contentStats.textLength,
    imageCount: contentStats.imageCount,
    imageBytesApprox: contentStats.imageBytesApprox,
  });

  let response;
  try {
    response = await client.messages.create({
      model: config.claudeModel,
      max_tokens: maxTokens,
      system: options.system,
      messages: [
        {
          role: 'user',
          content: options.user,
        },
      ],
      tools: [
        {
          name: options.toolName,
          description: options.toolDescription,
          input_schema: options.toolInputSchema,
        },
      ],
      tool_choice: { type: 'tool', name: options.toolName },
    });
  } catch (error) {
    const durationMs = Date.now() - startedAt;
    logClaudeFailure(options.logLabel, error, {
      model: config.claudeModel,
      promptLength,
      estimatedTokens,
      durationMs,
      imageCount: contentStats.imageCount,
    });
    throw mapAnthropicError(error, options.errors.requestFailed);
  }

  const durationMs = Date.now() - startedAt;
  console.log(`[Claude ${options.logLabel}] request ok`, {
    model: config.claudeModel,
    durationMs,
    contentBlocks: response.content.length,
  });

  const toolBlock = response.content.find(
    (block) => block.type === 'tool_use' && block.name === options.toolName,
  );

  if (!toolBlock || toolBlock.type !== 'tool_use') {
    throw new ClaudePipelineError(options.errors.noToolResult, 502);
  }

  const verbose = isVerboseClaudeLogging(options.verboseLogging);
  if (verbose) {
    console.log(`[Claude ${options.logLabel}] tool input BEFORE validation`, {
      toolName: options.toolName,
      inputJson: JSON.stringify(toolBlock.input, null, 2),
    });
  }

  try {
    const validated = options.validate(toolBlock.input);
    if (verbose) {
      console.log(`[Claude ${options.logLabel}] tool input AFTER validation`, {
        toolName: options.toolName,
        validatedJson: JSON.stringify(validated, null, 2),
      });
    }
    return validated;
  } catch (error) {
    console.error(`[Claude ${options.logLabel}] JSON/schema parse failed.`, {
      model: config.claudeModel,
      durationMs,
      errorName: error instanceof Error ? error.name : 'unknown',
      message:
        error instanceof Error
          ? sanitizeErrorMessage(error.message)
          : undefined,
      stack: error instanceof Error ? error.stack : undefined,
      zodIssues:
        error &&
        typeof error === 'object' &&
        'issues' in error &&
        Array.isArray((error as { issues: unknown }).issues)
          ? (error as { issues: unknown }).issues
          : undefined,
      rawInputPreview: verbose
        ? JSON.stringify(toolBlock.input, null, 2)
        : undefined,
    });
    throw new ClaudePipelineError(
      options.sanitizeValidationErrors
        ? options.errors.invalidFormat
        : `JSON parse failed: ${
            error instanceof Error
              ? sanitizeErrorMessage(error.message) ||
                options.errors.invalidFormat
              : options.errors.invalidFormat
          }`,
      502,
    );
  }
}

export function mapAnthropicError(
  error: unknown,
  fallbackMessage: string,
): ClaudePipelineError {
  if (error instanceof ClaudePipelineError) {
    return error;
  }

  const status = readStatus(error);
  const rawMessage = readErrorMessage(error);
  const errorType = readErrorType(error);
  const combined = `${rawMessage ?? ''} ${errorType ?? ''}`.toLowerCase();

  if (isAbortOrTimeout(error) || /timeout|timed out|etimedout|econnreset/i.test(combined)) {
    return new ClaudePipelineError('Network timeout bij Anthropic API.', 504);
  }

  if (status === 401 || /authentication|invalid.*api.?key|unauthorized/i.test(combined)) {
    return new ClaudePipelineError('Anthropic API 401: ongeldige of ontbrekende API-key.', 401);
  }

  if (status === 403) {
    return new ClaudePipelineError(
      `Anthropic API 403: ${sanitizeErrorMessage(rawMessage) || 'toegang geweigerd.'}`,
      403,
    );
  }

  if (status === 429 || /rate.?limit|overloaded/i.test(combined)) {
    return new ClaudePipelineError(
      'Anthropic API 429: rate limit of quota overschreden.',
      429,
    );
  }

  if (
    status === 400 &&
    /model|not_found_error|invalid_request/i.test(combined)
  ) {
    if (/model/i.test(combined)) {
      return new ClaudePipelineError(
        `Invalid model: ${config.claudeModel}`,
        400,
      );
    }
  }

  if (status === 404 || /not_found.*model|model.*not.?found/i.test(combined)) {
    return new ClaudePipelineError(`Invalid model: ${config.claudeModel}`, 404);
  }

  if (
    /context.?window|too.?many.?tokens|prompt.?is.?too.?long|maximum.?context|max_tokens/i.test(
      combined,
    )
  ) {
    return new ClaudePipelineError('Prompt exceeds context window.', 413);
  }

  if (status && status >= 400) {
    return new ClaudePipelineError(
      `Anthropic API ${status}: ${
        sanitizeErrorMessage(rawMessage) || fallbackMessage
      }`,
      status >= 500 ? 502 : status,
    );
  }

  return new ClaudePipelineError(
    sanitizeErrorMessage(rawMessage) || fallbackMessage,
    502,
  );
}

function summarizeUserContent(user: ClaudeUserContent): {
  textLength: number;
  imageCount: number;
  imageBytesApprox: number;
} {
  if (typeof user === 'string') {
    return { textLength: user.length, imageCount: 0, imageBytesApprox: 0 };
  }

  let textLength = 0;
  let imageCount = 0;
  let imageBytesApprox = 0;

  for (const block of user) {
    if (block.type === 'text') {
      textLength += block.text.length;
    } else if (block.type === 'image') {
      imageCount += 1;
      // base64 is ~4/3 of binary size
      imageBytesApprox += Math.floor((block.source.data.length * 3) / 4);
    }
  }

  return { textLength, imageCount, imageBytesApprox };
}

function logClaudeFailure(
  logLabel: string,
  error: unknown,
  meta: {
    model: string;
    promptLength: number;
    estimatedTokens: number;
    durationMs: number;
    imageCount?: number;
  },
): void {
  console.error(`[Claude ${logLabel}] request failed`, {
    ...meta,
    status: readStatus(error),
    type: readErrorType(error),
    message: sanitizeErrorMessage(readErrorMessage(error)),
    stack: error instanceof Error ? error.stack : undefined,
  });
}

function readStatus(error: unknown): number | undefined {
  if (!error || typeof error !== 'object') {
    return undefined;
  }
  const status = (error as { status?: unknown }).status;
  return typeof status === 'number' ? status : undefined;
}

function readErrorType(error: unknown): string | undefined {
  if (!error || typeof error !== 'object') {
    return undefined;
  }
  const nested = (error as { error?: { type?: unknown } }).error;
  return nested && typeof nested.type === 'string' ? nested.type : undefined;
}

function readErrorMessage(error: unknown): string | undefined {
  if (!error || typeof error !== 'object') {
    return undefined;
  }
  const message = (error as { message?: unknown }).message;
  return typeof message === 'string' ? message : undefined;
}

function isAbortOrTimeout(error: unknown): boolean {
  if (!error || typeof error !== 'object') {
    return false;
  }
  const name = (error as { name?: unknown }).name;
  const code = (error as { code?: unknown }).code;
  return (
    name === 'AbortError' ||
    code === 'ETIMEDOUT' ||
    code === 'ECONNRESET' ||
    code === 'ENOTFOUND'
  );
}

function sanitizeErrorMessage(message: string | undefined): string | undefined {
  if (!message) {
    return undefined;
  }
  return message.replace(/sk-ant-[A-Za-z0-9_-]+/g, '[redacted]');
}
