/**
 * One-shot Anthropic auth probe. Never prints the API key.
 */
import Anthropic from '@anthropic-ai/sdk';
import { config } from '../src/config.ts';

const apiKey = config.anthropicApiKey?.trim();
console.log('[probe] key fingerprint', {
  present: Boolean(apiKey),
  length: apiKey?.length ?? 0,
  prefix: apiKey?.slice(0, 7) ?? null,
  suffix: apiKey?.slice(-4) ?? null,
  model: config.claudeModel,
});

const client = new Anthropic({ apiKey });

try {
  const started = Date.now();
  const response = await client.messages.create({
    model: config.claudeModel,
    max_tokens: 16,
    messages: [{ role: 'user', content: 'Reply with OK only.' }],
  });
  console.log(
    JSON.stringify({
      ok: true,
      httpStatus: 200,
      durationMs: Date.now() - started,
      model: response.model,
      stopReason: response.stop_reason,
      contentPreview:
        response.content[0]?.type === 'text'
          ? response.content[0].text.slice(0, 40)
          : response.content[0]?.type,
    }),
  );
} catch (error) {
  const status =
    error && typeof error === 'object' && 'status' in error
      ? Number(error.status)
      : null;
  const message =
    error instanceof Error
      ? error.message.replace(/sk-ant-[A-Za-z0-9_-]+/g, '[redacted]')
      : String(error);
  console.log(
    JSON.stringify({
      ok: false,
      httpStatus: status,
      message,
    }),
  );
  process.exitCode = 1;
}
