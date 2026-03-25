import OpenAI from "openai";

/**
 * lib/openai/client.ts
 * Singleton OpenAI client — instantiated once per process.
 * Add OPENAI_API_KEY to .env.local.
 */
let _client: OpenAI | null = null;

export function getOpenAIClient(): OpenAI {
  if (!_client) {
    if (!process.env.OPENAI_API_KEY) {
      throw new Error("Missing OPENAI_API_KEY environment variable");
    }
    _client = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
    });
  }
  return _client;
}
