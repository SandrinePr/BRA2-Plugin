import Anthropic from '@anthropic-ai/sdk';
import { config } from '../../config.js';

let client: Anthropic | null = null;

export function getAnthropicClient(): Anthropic {
  if (!client) {
    const apiKey = config.anthropicApiKey?.trim();
    client = new Anthropic({
      apiKey,
    });
  }

  return client;
}
