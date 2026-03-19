import OpenAI from "openai";

function getClient() {
  return new OpenAI({
    baseURL: process.env.AZURE_OPENAI_ENDPOINT,
    apiKey: process.env.AZURE_OPENAI_API_KEY
  });
}

export interface ParsedMention {
  brandMentioned: boolean;
  hallucinationOverride: boolean; // true = parser said yes but indexOf guard said no
  sentiment: "positive" | "neutral" | "negative" | null;
  position: number | null; // 1-indexed rank, null if not mentioned
  quote: string | null; // exact sentence(s) mentioning the brand
  competitorMentions: Array<{ name: string; position: number | null }>;
}

interface ParserLLMOutput {
  brand_mentioned: boolean;
  sentiment: "positive" | "neutral" | "negative" | null;
  position: number | null;
  quote: string | null;
  competitor_mentions: Array<{ name: string; position: number | null }>;
}

// Hallucination guard: always verify brand_mentioned=true against raw text.
// If indexOf fails, override to false and log a warning.
// This is the final step — runs after the parser LLM responds.
function applyHallucinationGuard(
  parserOutput: ParserLLMOutput,
  cleanText: string, // preprocessed by adapter (citations stripped, markdown stripped)
  brandName: string
): { brandMentioned: boolean; hallucinationOverride: boolean } {
  if (!parserOutput.brand_mentioned) {
    return { brandMentioned: false, hallucinationOverride: false };
  }

  const mentionedInRaw = cleanText
    .toLowerCase()
    .includes(brandName.toLowerCase());

  if (!mentionedInRaw) {
    console.warn("[parser] hallucination_detected", {
      brandName,
      parserSaidMentioned: true,
      indexOfResult: false,
    });
    return { brandMentioned: false, hallucinationOverride: true };
  }

  return { brandMentioned: true, hallucinationOverride: false };
}

export async function extractMentions(
  rawText: string,
  cleanText: string, // preprocessed by adapter — used for hallucination guard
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
  "position": number | null,  // 1-indexed rank where brand appears among mentioned entities; null if not mentioned
  "quote": string | null,     // exact sentence(s) mentioning the brand; null if not mentioned
  "competitor_mentions": [{ "name": string, "position": number | null }]  // only competitors that appear
}`;

  const response = await getClient().chat.completions.create({
    model: process.env.AZURE_OPENAI_DEPLOYMENT ?? "gpt-4.1",
    messages: [{ role: "user", content: prompt }],
    temperature: 0,
    response_format: { type: "json_object" },
  });

  const content = response.choices[0]?.message?.content ?? "{}";
  let parserOutput: ParserLLMOutput;

  try {
    parserOutput = JSON.parse(content) as ParserLLMOutput;
  } catch {
    console.error("[parser] failed to parse LLM output", { content });
    parserOutput = {
      brand_mentioned: false,
      sentiment: null,
      position: null,
      quote: null,
      competitor_mentions: [],
    };
  }

  // Apply hallucination guard as the final step before returning
  const { brandMentioned, hallucinationOverride } = applyHallucinationGuard(
    parserOutput,
    cleanText,
    brandName
  );

  return {
    brandMentioned,
    hallucinationOverride,
    sentiment: brandMentioned ? (parserOutput.sentiment ?? null) : null,
    position: brandMentioned ? (parserOutput.position ?? null) : null,
    quote: brandMentioned ? (parserOutput.quote ?? null) : null,
    competitorMentions: parserOutput.competitor_mentions ?? [],
  };
}
