import OpenAI from "openai";
import type { LLMAdapter, LLMResponse } from "./types";

function getClient() {
  return new OpenAI({
    baseURL: process.env.AZURE_OPENAI_ENDPOINT,
    apiKey: process.env.AZURE_OPENAI_API_KEY,
  });
}

export const openaiAdapter: LLMAdapter = {
  provider: "openai",
  model: process.env.AZURE_OPENAI_DEPLOYMENT ?? "gpt-4.1",

  async call(prompt: string): Promise<LLMResponse> {
    const start = Date.now();
    const deployment = process.env.AZURE_OPENAI_DEPLOYMENT ?? "gpt-4.1";
    const response = await getClient().chat.completions.create({
      model: deployment,
      messages: [{ role: "user", content: prompt }],
      temperature: 0.3,
    });

    const rawText = response.choices[0]?.message?.content ?? "";
    const modelVersion = response.model ?? null;

    return {
      provider: "openai",
      model: deployment,
      modelVersion,
      rawText,
      cleanText: rawText,
      latencyMs: Date.now() - start,
    };
  },
};
