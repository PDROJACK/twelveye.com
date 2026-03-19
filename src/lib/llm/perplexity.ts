/**
 * Perplexity adapter — sonar-pro (Pro Search, multiple search rounds).
 * Perplexity always searches the web. Inline citations [1][2] must be stripped
 * before the hallucination guard — otherwise indexOf produces false negatives.
 *
 * Requires PERPLEXITY_API_KEY from perplexity.ai/settings/api.
 * Uses OpenAI SDK with Perplexity base URL (OpenAI-compatible API).
 */
import OpenAI from "openai";
import type { LLMAdapter, LLMResponse } from "./types";

function getClient() {
  return new OpenAI({
    apiKey: process.env.PERPLEXITY_API_KEY,
    baseURL: "https://api.perplexity.ai",
  });
}

function stripCitations(text: string): string {
  return text
    .replace(/\[\d+\]/g, "") // inline [1], [2], [3]
    .replace(/\^\w+/g, "")   // ^Source style
    .trim();
}

export const perplexityAdapter: LLMAdapter = {
  provider: "perplexity",
  model: "sonar-pro",

  async call(prompt: string): Promise<LLMResponse> {
    const start = Date.now();

    const response = await getClient().chat.completions.create({
      model: "sonar-pro",
      messages: [
        { role: "system", content: "Be precise and concise." },
        { role: "user", content: prompt },
      ],
      // @ts-ignore — Perplexity-specific extensions not in OpenAI types
      search_recency_filter: "month",
      return_related_questions: false,
      return_images: false,
    });

    const rawText = response.choices[0].message.content ?? "";
    const cleanText = stripCitations(rawText);

    // Perplexity-specific fields
    const citations: string[] = (response as any).citations ?? [];

    return {
      provider: "perplexity",
      model: "sonar-pro",
      modelVersion: null,
      rawText,
      cleanText,
      citations,
      latencyMs: Date.now() - start,
    };
  },
};
