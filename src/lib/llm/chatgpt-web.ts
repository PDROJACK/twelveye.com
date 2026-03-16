/**
 * ChatGPT Web adapter — uses OpenAI Responses API with web_search_preview.
 * This is functionally identical to consumer ChatGPT (GPT-4o + live web search).
 * Scales to any number of customers with no session management.
 *
 * Requires OPENAI_API_KEY (direct OpenAI, not Azure — Responses API is not on Azure yet).
 */
import OpenAI from "openai";
import type { LLMAdapter, LLMResponse } from "./types";

function getClient() {
  return new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
}

export const chatgptWebAdapter: LLMAdapter = {
  provider: "chatgpt-consumer",
  model: "gpt-4o",

  async call(prompt: string): Promise<LLMResponse> {
    const response = await getClient().responses.create({
      model: "gpt-4o",
      tools: [{ type: "web_search_preview" }],
      input: prompt,
    });

    const rawText = response.output_text ?? "";
    const modelVersion = response.model ?? null;

    return {
      provider: "chatgpt-consumer",
      model: "gpt-4o",
      modelVersion,
      rawText,
    };
  },
};
