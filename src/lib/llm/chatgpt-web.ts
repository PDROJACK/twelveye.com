/**
 * ChatGPT adapter — Azure OpenAI deployment via chat completions.
 * Reflects what serious B2B buyers see on ChatGPT Plus.
 *
 * Requires AZURE_OPENAI_ENDPOINT, AZURE_OPENAI_API_KEY, AZURE_OPENAI_DEPLOYMENT.
 */
import OpenAI from "openai";
import type { LLMAdapter, LLMResponse } from "./types";

function getClient() {
  return new OpenAI({
    baseURL: process.env.AZURE_OPENAI_ENDPOINT,
    apiKey: process.env.AZURE_OPENAI_API_KEY,
  });
}

const DEPLOYMENT = process.env.AZURE_OPENAI_DEPLOYMENT ?? "gpt-4.1";

export const chatgptWebAdapter: LLMAdapter = {
  provider: "chatgpt",
  model: DEPLOYMENT,

  async call(prompt: string): Promise<LLMResponse> {
    const start = Date.now();

    const response = await getClient().chat.completions.create({
      model: DEPLOYMENT,
      messages: [{ role: "user", content: prompt }],
    });

    const rawText = response.choices[0].message.content ?? "";

    return {
      provider: "chatgpt",
      model: DEPLOYMENT,
      modelVersion: response.model ?? null,
      rawText,
      cleanText: rawText,
      latencyMs: Date.now() - start,
    };
  },
};
