// LLMAdapter interface — 4 LLMs in MVP: chatgpt, gemini, claude, perplexity
// Grok, Mistral, Llama deferred to V2. Add new adapters without touching the runner.
// Shared retry/backoff logic lives in the runner, not here.

export interface LLMResponse {
  provider: string;          // "chatgpt" | "gemini" | "claude" | "perplexity"
  model: string;             // exact model string used
  modelVersion: string | null;
  rawText: string;           // immutable — store in llm_raw_responses
  cleanText: string;         // after adapter preprocessing — used by parser + hallucination guard
  citations?: string[];      // source URLs (Perplexity, grounded Gemini)
  searchQueries?: string[];  // what the LLM searched (Gemini grounding metadata)
  latencyMs: number;
}

export interface LLMAdapter {
  provider: string;
  model: string;
  call(prompt: string): Promise<LLMResponse>;
}
