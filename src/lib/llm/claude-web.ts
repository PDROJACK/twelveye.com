/**
 * Claude Web adapter — uses Anthropic API with built-in web_search tool.
 * Simulates what a user sees on claude.ai (web-grounded responses).
 *
 * Requires ANTHROPIC_API_KEY.
 */
import Anthropic from "@anthropic-ai/sdk";
import type { LLMAdapter, LLMResponse } from "./types";

function getClient() {
  return new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
}

export const claudeWebAdapter: LLMAdapter = {
  provider: "claude-consumer",
  model: "claude-opus-4-5",

  async call(prompt: string): Promise<LLMResponse> {
    const response = await getClient().messages.create({
      model: "claude-opus-4-5",
      max_tokens: 1024,
      tools: [{ type: "web_search_20250305", name: "web_search" }],
      messages: [{ role: "user", content: prompt }],
    });

    // Extract all text blocks from the response (web search results are inline)
    const rawText = response.content
      .filter((block): block is Anthropic.TextBlock => block.type === "text")
      .map((block) => block.text)
      .join("\n")
      .trim();

    return {
      provider: "claude-consumer",
      model: "claude-opus-4-5",
      modelVersion: response.model ?? null,
      rawText,
    };
  },
};
