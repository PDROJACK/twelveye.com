import { NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";

const client = new OpenAI({
  apiKey: process.env.AZURE_OPENAI_API_KEY,
  baseURL: process.env.AZURE_OPENAI_ENDPOINT,
  defaultHeaders: { "api-key": process.env.AZURE_OPENAI_API_KEY },
});

function extractPageContent(html: string): string {
  let text = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ");

  const titleMatch = text.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? titleMatch[1].replace(/<[^>]+>/g, "").trim() : "";

  const metaDescMatch =
    text.match(/<meta[^>]*name=["']description["'][^>]*content=["']([^"']*)["']/i) ||
    text.match(/<meta[^>]*content=["']([^"']*)["'][^>]*name=["']description["']/i);
  const metaDesc = metaDescMatch ? metaDescMatch[1].trim() : "";

  const headings: string[] = [];
  let m: RegExpExecArray | null;
  const hRe = /<h[1-4][^>]*>([\s\S]*?)<\/h[1-4]>/gi;
  while ((m = hRe.exec(text)) !== null) {
    const h = m[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    if (h.length > 3) headings.push(h);
  }

  const paras: string[] = [];
  const pRe = /<p[^>]*>([\s\S]*?)<\/p>/gi;
  while ((m = pRe.exec(text)) !== null) {
    const p = m[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    if (p.length > 40) paras.push(p);
  }

  const parts = [
    title && `TITLE: ${title}`,
    metaDesc && `META DESCRIPTION: ${metaDesc}`,
    headings.length > 0 && `HEADINGS:\n${headings.slice(0, 20).join("\n")}`,
    paras.length > 0 && `CONTENT:\n${paras.slice(0, 15).join("\n\n")}`,
  ].filter(Boolean);

  return parts.join("\n\n").slice(0, 5000);
}

export async function POST(req: NextRequest) {
  try {
    const { url } = (await req.json()) as { url: string };
    if (!url) return NextResponse.json({ error: "URL required" }, { status: 400 });

    let fetchUrl = url.trim();
    if (!fetchUrl.startsWith("http://") && !fetchUrl.startsWith("https://")) {
      fetchUrl = `https://${fetchUrl}`;
    }

    let html: string;
    try {
      const res = await fetch(fetchUrl, {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (compatible; Twelveye/1.0; +https://twelveye.com)",
        },
        signal: AbortSignal.timeout(12000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      html = await res.text();
    } catch {
      return NextResponse.json(
        { error: "Could not fetch the website. Check the URL and try again." },
        { status: 422 }
      );
    }

    const content = extractPageContent(html);
    if (!content.trim()) {
      return NextResponse.json(
        { error: "Could not extract content from the website." },
        { status: 422 }
      );
    }

    const message = await client.chat.completions.create({
      model: process.env.AZURE_OPENAI_DEPLOYMENT ?? "gpt-4.1",
      max_tokens: 1536,
      messages: [
        {
          role: "user",
          content: `You are an AI visibility strategist. Analyze the following website content and:
1. Generate the 5 most valuable questions this business should monitor in LLM responses (ChatGPT, Claude, Perplexity, Gemini, etc.)
2. Identify up to 5 direct competitors — companies in the same space that LLMs would likely recommend alongside or instead of this business

Good questions to monitor are:
- Queries real potential customers ask AI assistants before making a purchase decision
- Questions where this business would ideally be mentioned or recommended
- A mix of best-in-category, use-case-specific, comparison, and problem-solving queries
- Specific and natural — the way people actually phrase questions to AI

For competitors: infer from the business category, product type, and any competitor names mentioned on the page. Return only company/product names (not domains).

Website content:
---
${content}
---

Respond with ONLY a JSON object in this exact format, no markdown:
{
  "businessSummary": "One sentence describing what this business does and who it serves",
  "questions": [
    "Question 1",
    "Question 2",
    "Question 3",
    "Question 4",
    "Question 5"
  ],
  "competitors": [
    "Competitor Name 1",
    "Competitor Name 2",
    "Competitor Name 3"
  ]
}`,
        },
      ],
    });

    const responseText = message.choices[0]?.message?.content ?? "";

    const jsonMatch = responseText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return NextResponse.json(
        { error: "Failed to generate questions." },
        { status: 500 }
      );
    }

    const parsed = JSON.parse(jsonMatch[0]) as {
      businessSummary: string;
      questions: string[];
      competitors: string[];
    };

    return NextResponse.json(parsed);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[suggest-questions]", msg, err);
    return NextResponse.json({ error: "Internal server error", detail: msg }, { status: 500 });
  }
}
