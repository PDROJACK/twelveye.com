// LLMAdapter interface — all 7 LLMs implement this
// Shared retry/backoff logic lives in the runner, not here

export interface LLMResponse {
  provider: string;
  model: string;
  modelVersion: string | null;
  rawText: string;
}

export interface LLMAdapter {
  provider: string;
  model: string;
  call(prompt: string): Promise<LLMResponse>;
}
