import type { ParsedMention } from "@/lib/parser";

// Visibility score formula v1
// score = mention_rate×0.40 + sentiment_score×0.30 + position_score×0.20 + share_of_voice×0.10
// All components are 0-100. Final score is 0-100.
export const SCORE_FORMULA_VERSION = 1;

const WEIGHTS = {
  mentionRate: 0.4,
  sentiment: 0.3,
  position: 0.2,
  shareOfVoice: 0.1,
} as const;

function sentimentToScore(sentiment: ParsedMention["sentiment"]): number {
  if (sentiment === "positive") return 100;
  if (sentiment === "neutral") return 50;
  if (sentiment === "negative") return 0;
  return 0;
}

// position 1 = 100, position 2 = 75, position 3 = 50, position 4+ = 25, null = 0
function positionToScore(position: number | null): number {
  if (position === null) return 0;
  if (position === 1) return 100;
  if (position === 2) return 75;
  if (position === 3) return 50;
  return 25;
}

export interface ScoreComponents {
  score: number;
  mentionRate: number;
  sentimentScore: number;
  positionScore: number;
  shareOfVoice: number;
  llmCount: number;
}

export function calculateScore(mentions: ParsedMention[]): ScoreComponents {
  const llmCount = mentions.length;
  if (llmCount === 0) {
    return {
      score: 0,
      mentionRate: 0,
      sentimentScore: 0,
      positionScore: 0,
      shareOfVoice: 0,
      llmCount: 0,
    };
  }

  // Mention rate: % of LLMs that mentioned the brand
  const mentionedCount = mentions.filter((m) => m.brandMentioned).length;
  const mentionRate = (mentionedCount / llmCount) * 100;

  // Sentiment score: avg sentiment of LLMs that mentioned the brand
  const mentionedMentions = mentions.filter((m) => m.brandMentioned);
  const sentimentScore =
    mentionedMentions.length === 0
      ? 0
      : mentionedMentions.reduce(
          (sum, m) => sum + sentimentToScore(m.sentiment),
          0
        ) / mentionedMentions.length;

  // Position score: avg position score of LLMs that mentioned the brand
  const positionScore =
    mentionedMentions.length === 0
      ? 0
      : mentionedMentions.reduce(
          (sum, m) => sum + positionToScore(m.position),
          0
        ) / mentionedMentions.length;

  // Share of voice: brand mentions / (brand + all competitor mentions) across all LLMs
  const totalCompetitorMentions = mentions.reduce(
    (sum, m) => sum + m.competitorMentions.length,
    0
  );
  const totalMentions = mentionedCount + totalCompetitorMentions;
  const shareOfVoice =
    totalMentions === 0 ? 0 : (mentionedCount / totalMentions) * 100;

  const score =
    mentionRate * WEIGHTS.mentionRate +
    sentimentScore * WEIGHTS.sentiment +
    positionScore * WEIGHTS.position +
    shareOfVoice * WEIGHTS.shareOfVoice;

  return {
    score: Math.round(score * 100) / 100,
    mentionRate: Math.round(mentionRate * 100) / 100,
    sentimentScore: Math.round(sentimentScore * 100) / 100,
    positionScore: Math.round(positionScore * 100) / 100,
    shareOfVoice: Math.round(shareOfVoice * 100) / 100,
    llmCount,
  };
}
