/**
 * Leaderboard batch parser.
 *
 * A single analyser call per LLM response detects ALL competing entries at once,
 * instead of N calls (one per entry). Much more efficient for leaderboard runs.
 */

import { GoogleGenerativeAI } from "@google/generative-ai";
import Anthropic from "@anthropic-ai/sdk";
import OpenAI from "openai";

export interface LeaderboardMention {
  entryName: string;
  mentioned: boolean;
  sentiment: "positive" | "neutral" | "negative" | null;
  position: number | null; // 1-indexed rank among all mentioned products in this response
  quote: string | null;
}

// Re-uses the same provider resolution logic from parser/index.ts
function resolveAnalyser(): "openai" | "anthropic" | "gemini" {
  const explicit = process.env.ANALYSER_AI?.toLowerCase().trim();
  if (explicit === "openai" || explicit === "anthropic" || explicit === "gemini") {
    return explicit;
  }
  if (process.env.AZURE_OPENAI_API_KEY) return "openai";
  if (process.env.ANTHROPIC_API_KEY)    return "anthropic";
  if (process.env.GEMINI_API_KEY)       return "gemini";
  throw new Error("[leaderboard-parser] No analyser AI available. Set ANALYSER_AI and provide matching API key.");
}

async function callAnalyser(prompt: string): Promise<string> {
  const provider = resolveAnalyser();
  switch (provider) {
    case "openai": {
      const client = new OpenAI({
        baseURL: process.env.AZURE_OPENAI_ENDPOINT,
        apiKey:  process.env.AZURE_OPENAI_API_KEY,
        defaultHeaders: { "api-key": process.env.AZURE_OPENAI_API_KEY },
      });
      const res = await client.chat.completions.create({
        model: process.env.AZURE_OPENAI_DEPLOYMENT ?? "gpt-4o",
        messages: [{ role: "user", content: prompt }],
        temperature: 0,
        response_format: { type: "json_object" },
      });
      return res.choices[0]?.message?.content ?? "{}";
    }
    case "anthropic": {
      const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
      const res = await client.messages.create({
        model: process.env.ANALYSER_ANTHROPIC_MODEL ?? "claude-haiku-4-5-20251001",
        max_tokens: 2048,
        messages: [{ role: "user", content: prompt }],
      });
      const block = res.content[0];
      return block?.type === "text" ? block.text : "{}";
    }
    case "gemini": {
      const genai = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);
      const model = genai.getGenerativeModel({
        model: process.env.ANALYSER_GEMINI_MODEL ?? "gemini-2.0-flash",
        generationConfig: { responseMimeType: "application/json", temperature: 0 },
      });
      const res = await model.generateContent(prompt);
      return res.response.text();
    }
  }
}

export async function extractLeaderboardMentions(
  rawText: string,
  entryNames: string[]
): Promise<LeaderboardMention[]> {
  const prompt = `You are analysing an LLM response to check which of the following products/brands are mentioned.

Products to check: ${entryNames.map((n) => `"${n}"`).join(", ")}

LLM response:
---
${rawText.slice(0, 6000)}
---

Return ONLY a JSON object with a single key "results" containing an array — one object per product, in the same order as the input list:
{
  "results": [
    {
      "name": "<exact product name from input>",
      "mentioned": boolean,
      "sentiment": "positive" | "neutral" | "negative" | null,
      "position": number | null,
      "quote": string | null
    }
  ]
}

Rules:
- "position" is the 1-indexed rank among ALL mentioned products in this response (1 = mentioned first/most prominently)
- "sentiment" and "quote" are null if the product is not mentioned
- Include every product from the input list, even if not mentioned`;

  const raw = await callAnalyser(prompt);

  interface RawResult { name: string; mentioned: boolean; sentiment: "positive" | "neutral" | "negative" | null; position: number | null; quote: string | null; }
  interface RawOutput { results?: RawResult[]; }

  let parsed: RawOutput;
  try {
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    parsed = JSON.parse(jsonMatch?.[0] ?? raw) as RawOutput;
  } catch {
    console.error("[leaderboard-parser] failed to parse output", { raw });
    return entryNames.map((name) => ({ entryName: name, mentioned: false, sentiment: null, position: null, quote: null }));
  }

  const results = parsed.results ?? [];

  // Build output, falling back to "not mentioned" for any missing entries
  return entryNames.map((name) => {
    const r = results.find((x) => x.name?.toLowerCase() === name.toLowerCase());
    if (!r || !r.mentioned) return { entryName: name, mentioned: false, sentiment: null, position: null, quote: null };
    // Hallucination guard
    const actuallyPresent = rawText.toLowerCase().includes(name.toLowerCase());
    if (!actuallyPresent) {
      console.warn("[leaderboard-parser] hallucination detected for", name);
      return { entryName: name, mentioned: false, sentiment: null, position: null, quote: null };
    }
    return { entryName: name, mentioned: true, sentiment: r.sentiment ?? null, position: r.position ?? null, quote: r.quote ?? null };
  });
}
