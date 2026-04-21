import OpenAI from "openai";
import Anthropic from "@anthropic-ai/sdk";
import { GoogleGenerativeAI } from "@google/generative-ai";

// ── Types ─────────────────────────────────────────────────────────────────────

export interface ParsedMention {
  brandMentioned: boolean;
  hallucinationOverride: boolean;
  sentiment: "positive" | "neutral" | "negative" | null;
  position: number | null;
  quote: string | null;
  competitorMentions: Array<{ name: string; position: number | null }>;
}

interface ParserLLMOutput {
  brand_mentioned: boolean;
  sentiment: "positive" | "neutral" | "negative" | null;
  position: number | null;
  quote: string | null;
  competitor_mentions: Array<{ name: string; position: number | null }>;
}

// ── Analyser selection ────────────────────────────────────────────────────────

type AnalyserProvider = "openai" | "anthropic" | "gemini";

/**
 * Resolve which analyser AI to use.
 *
 * Priority:
 *  1. ANALYSER_AI env var (explicit override)
 *  2. First provider for which an API key is present (openai → anthropic → gemini)
 *
 * Throws if no usable provider is found.
 */
function resolveAnalyser(): AnalyserProvider {
  const explicit = process.env.ANALYSER_AI?.toLowerCase().trim();

  if (explicit) {
    if (explicit !== "openai" && explicit !== "anthropic" && explicit !== "gemini") {
      throw new Error(
        `[parser] ANALYSER_AI="${explicit}" is not valid. Must be one of: openai, anthropic, gemini`
      );
    }

    // Validate the key exists for the chosen provider
    if (explicit === "openai" && !process.env.AZURE_OPENAI_API_KEY) {
      throw new Error(
        `[parser] ANALYSER_AI=openai but AZURE_OPENAI_API_KEY is not set`
      );
    }
    if (explicit === "anthropic" && !process.env.ANTHROPIC_API_KEY) {
      throw new Error(
        `[parser] ANALYSER_AI=anthropic but ANTHROPIC_API_KEY is not set`
      );
    }
    if (explicit === "gemini" && !process.env.GEMINI_API_KEY) {
      throw new Error(
        `[parser] ANALYSER_AI=gemini but GEMINI_API_KEY is not set`
      );
    }

    return explicit;
  }

  // Auto-detect: first provider with a key
  if (process.env.AZURE_OPENAI_API_KEY) return "openai";
  if (process.env.ANTHROPIC_API_KEY)    return "anthropic";
  if (process.env.GEMINI_API_KEY)       return "gemini";

  throw new Error(
    `[parser] No analyser AI available. Set ANALYSER_AI and provide the matching API key ` +
    `(AZURE_OPENAI_API_KEY, ANTHROPIC_API_KEY, or GEMINI_API_KEY).`
  );
}

// ── Analyser backends ─────────────────────────────────────────────────────────

async function analyseWithOpenAI(prompt: string): Promise<string> {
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

async function analyseWithAnthropic(prompt: string): Promise<string> {
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  const res = await client.messages.create({
    model: process.env.ANALYSER_ANTHROPIC_MODEL ?? "claude-haiku-4-5-20251001",
    max_tokens: 1024,
    messages: [{ role: "user", content: prompt }],
  });
  const block = res.content[0];
  return block?.type === "text" ? block.text : "{}";
}

async function analyseWithGemini(prompt: string): Promise<string> {
  const genai = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);
  const model = genai.getGenerativeModel({
    model: process.env.ANALYSER_GEMINI_MODEL ?? "gemini-2.0-flash",
    generationConfig: { responseMimeType: "application/json", temperature: 0 },
  });
  const res = await model.generateContent(prompt);
  return res.response.text();
}

async function callAnalyser(prompt: string): Promise<string> {
  const provider = resolveAnalyser();
  console.log(`[parser] using analyser: ${provider}`);
  switch (provider) {
    case "openai":    return analyseWithOpenAI(prompt);
    case "anthropic": return analyseWithAnthropic(prompt);
    case "gemini":    return analyseWithGemini(prompt);
  }
}

// ── Hallucination guard ───────────────────────────────────────────────────────

function applyHallucinationGuard(
  parserOutput: ParserLLMOutput,
  cleanText: string,
  brandName: string
): { brandMentioned: boolean; hallucinationOverride: boolean } {
  if (!parserOutput.brand_mentioned) {
    return { brandMentioned: false, hallucinationOverride: false };
  }
  const mentioned = cleanText.toLowerCase().includes(brandName.toLowerCase());
  if (!mentioned) {
    console.warn("[parser] hallucination_detected", { brandName });
    return { brandMentioned: false, hallucinationOverride: true };
  }
  return { brandMentioned: true, hallucinationOverride: false };
}

// ── Main export ───────────────────────────────────────────────────────────────

export async function extractMentions(
  rawText: string,
  cleanText: string,
  brandName: string,
  competitorNames: string[]
): Promise<ParsedMention> {
  const prompt = `You are analyzing an LLM response to check if a brand is mentioned.

Brand to check: "${brandName}"
Competitors to check: ${competitorNames.length > 0 ? competitorNames.map((c) => `"${c}"`).join(", ") : "none"}

LLM response text:
---
${rawText}
---

Return a JSON object (no markdown, no explanation) with exactly these fields:
{
  "brand_mentioned": boolean,
  "sentiment": "positive" | "neutral" | "negative" | null,
  "position": number | null,
  "quote": string | null,
  "competitor_mentions": [{ "name": string, "position": number | null }]
}`;

  let content: string;
  try {
    content = await callAnalyser(prompt);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[parser] analyser call failed:", msg);
    throw err; // propagate — run/route.ts will catch and log
  }

  // Strip markdown code fences if any model wraps its JSON
  const jsonMatch = content.match(/\{[\s\S]*\}/);
  let parserOutput: ParserLLMOutput;
  try {
    parserOutput = JSON.parse(jsonMatch?.[0] ?? content) as ParserLLMOutput;
  } catch {
    console.error("[parser] failed to parse analyser output", { content });
    parserOutput = { brand_mentioned: false, sentiment: null, position: null, quote: null, competitor_mentions: [] };
  }

  const { brandMentioned, hallucinationOverride } = applyHallucinationGuard(parserOutput, cleanText, brandName);

  return {
    brandMentioned,
    hallucinationOverride,
    sentiment:           brandMentioned ? (parserOutput.sentiment ?? null) : null,
    position:            brandMentioned ? (parserOutput.position ?? null)  : null,
    quote:               brandMentioned ? (parserOutput.quote ?? null)     : null,
    competitorMentions:  parserOutput.competitor_mentions ?? [],
  };
}
