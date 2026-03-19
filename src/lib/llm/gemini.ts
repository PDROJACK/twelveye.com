/**
 * Gemini adapter — gemini-2.5-flash with Google Search grounding.
 * Grounding = consumer Gemini app behavior (live web search).
 * Strips **bold** markdown before returning cleanText.
 *
 * Requires GEMINI_API_KEY from aistudio.google.com (NOT Vertex AI).
 */
import { GoogleGenerativeAI } from "@google/generative-ai";
import type { LLMAdapter, LLMResponse } from "./types";

function getClient() {
  return new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);
}

export const geminiAdapter: LLMAdapter = {
  provider: "gemini",
  model: "gemini-2.5-flash",

  async call(prompt: string): Promise<LLMResponse> {
    const start = Date.now();

    const model = getClient().getGenerativeModel({ model: "gemini-2.5-flash" });

    const result = await model.generateContent({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      // @ts-ignore — googleSearch grounding not yet typed in @google/generative-ai
      tools: [{ googleSearch: {} }], // enables web search = consumer app behavior
    });

    const rawText = result.response.text();

    // Gemini responses may include **bold** markdown — strip before indexOf guard
    const cleanText = rawText.replace(/\*\*/g, "");

    // Extract grounding metadata (GEO signal — which URLs Gemini trusts)
    const groundingMetadata =
      result.response.candidates?.[0]?.groundingMetadata;
    const citations = (groundingMetadata?.groundingChunks ?? [])
      .map((chunk: { web?: { uri?: string } }) => chunk.web?.uri)
      .filter((uri): uri is string => Boolean(uri));
    const searchQueries: string[] =
      groundingMetadata?.webSearchQueries ?? [];

    return {
      provider: "gemini",
      model: "gemini-2.5-flash",
      modelVersion: null,
      rawText,
      cleanText,
      citations,
      searchQueries,
      latencyMs: Date.now() - start,
    };
  },
};
