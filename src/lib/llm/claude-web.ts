/**
 * Claude adapter — claude-sonnet-4-6 via messages API (training data, no web search).
 * Reflects what most Claude.ai free users see (broadest consumer base).
 *
 * Requires ANTHROPIC_API_KEY.
 */
import Anthropic from "@anthropic-ai/sdk";
import type { LLMAdapter, LLMResponse } from "./types";

function getClient() {
  return new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
}

export const claudeWebAdapter: LLMAdapter = {
  provider: "claude",
  model: "claude-sonnet-4-6",

  async call(prompt: string): Promise<LLMResponse> {
    const start = Date.now();

    const response = await getClient().messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 1024,
      messages: [{ role: "user", content: prompt }],
    });

    const rawText =
      response.content[0].type === "text" ? response.content[0].text : "";

    return {
      provider: "claude",
      model: "claude-sonnet-4-6",
      modelVersion: response.model ?? null,
      rawText,
      cleanText: rawText, // Claude output is clean — no preprocessing needed
      latencyMs: Date.now() - start,
    };
  },
};
