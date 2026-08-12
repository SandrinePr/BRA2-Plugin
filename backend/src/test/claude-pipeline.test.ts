import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ClaudePipelineError,
  mapAnthropicError,
  runClaudeToolPipeline,
} from '../services/claude/pipeline.js';

describe('Claude tool pipeline', () => {
  it('maps validation failures to JSON parse failed', async () => {
    const fakeClient = {
      messages: {
        create: async () => ({
          content: [
            {
              type: 'tool_use' as const,
              name: 'submit_test',
              input: { broken: true },
            },
          ],
        }),
      },
    };

    await assert.rejects(
      () =>
        runClaudeToolPipeline({
          logLabel: 'test',
          system: 'system',
          user: 'user',
          toolName: 'submit_test',
          toolDescription: 'test',
          toolInputSchema: {
            type: 'object',
            properties: {},
          },
          client: fakeClient,
          validate: () => {
            throw new Error('zod failed');
          },
          errors: {
            requestFailed: 'request failed',
            noToolResult: 'no tool',
            invalidFormat:
              'Het plan had een ongeldig formaat. Probeer het opnieuw.',
          },
        }),
      (error: unknown) => {
        assert.ok(error instanceof ClaudePipelineError);
        assert.equal(
          (error as ClaudePipelineError).message,
          'JSON parse failed: zod failed',
        );
        assert.equal((error as ClaudePipelineError).statusCode, 502);
        return true;
      },
    );
  });

  it('maps Anthropic HTTP statuses to specific errors', () => {
    assert.equal(
      mapAnthropicError({ status: 401, message: 'invalid x-api-key' }, 'fallback')
        .message,
      'Anthropic API 401: ongeldige of ontbrekende API-key.',
    );
    assert.equal(
      mapAnthropicError({ status: 429, message: 'rate_limit' }, 'fallback')
        .message,
      'Anthropic API 429: rate limit of quota overschreden.',
    );
    assert.equal(
      mapAnthropicError(
        { name: 'AbortError', message: 'aborted' },
        'fallback',
      ).message,
      'Network timeout bij Anthropic API.',
    );
    assert.equal(
      mapAnthropicError(
        { status: 404, message: 'model not found' },
        'fallback',
      ).message,
      'Invalid model: claude-sonnet-4-5',
    );
  });
});
