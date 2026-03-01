export type Category =
  | "job-interview"
  | "public-speaking"
  | "pitch"
  | "negotiation"
  | "difficult-conversation"
  | "custom";

export interface CategoryInfo {
  id: Category;
  label: string;
  description: string;
  icon: string;
  defaultVoice: string; // ElevenLabs voice ID
}

export const CATEGORIES: CategoryInfo[] = [
  {
    id: "job-interview",
    label: "Job Interview",
    description: "Practice with a realistic interviewer who pushes back and asks follow-ups",
    icon: "💼",
    defaultVoice: "JBFqnCBsd6RMkjVDRZzb", // George - professional male
  },
  {
    id: "public-speaking",
    label: "Public Speaking",
    description: "Rehearse your talk with an audience that asks tough questions",
    icon: "🎤",
    defaultVoice: "EXAVITQu4vr4xnSDxMaL", // Sarah - warm female
  },
  {
    id: "pitch",
    label: "Startup Pitch",
    description: "Pitch to a skeptical investor who challenges your assumptions",
    icon: "🚀",
    defaultVoice: "onwK4e9ZLuTAKqWW03F9", // Daniel - authoritative male
  },
  {
    id: "negotiation",
    label: "Negotiation",
    description: "Practice salary talks, deals, or conflict resolution",
    icon: "🤝",
    defaultVoice: "pFZP5JQG7iQjIQuC4Bku", // Lily - calm female
  },
  {
    id: "difficult-conversation",
    label: "Difficult Conversation",
    description: "Rehearse tough talks with a manager, coworker, or client",
    icon: "💬",
    defaultVoice: "TX3LPaxmHKxFdv7VOQHJ", // Liam - neutral male
  },
  {
    id: "custom",
    label: "Custom Scenario",
    description: "Describe any speaking situation — Kalam adapts to it",
    icon: "✨",
    defaultVoice: "JBFqnCBsd6RMkjVDRZzb", // George - professional male
  },
];

export interface SessionSetup {
  category: Category;
  context: string; // job description, talk topic, etc.
  userBackground: string; // resume, bio, etc.
}

export interface Message {
  role: "user" | "assistant";
  content: string;
  timestamp: number;
}

export interface SessionState {
  id: string;
  setup: SessionSetup;
  messages: Message[];
  characterName: string;
  characterRole: string;
  systemPrompt: string;
  maxTurns: number;
  currentTurn: number;
  status: "setup" | "active" | "evaluating" | "complete";
}

export interface ScoreCategory {
  name: string;
  score: number; // 1-10
  feedback: string;
}

export interface FillerWordResult {
  word: string;
  count: number;
}

export interface KeyMoment {
  quote: string;
  feedback: string;
  sentiment: "positive" | "negative" | "neutral";
}

export interface Scorecard {
  overallScore: number; // 1-10
  categories: ScoreCategory[];
  fillerWords: FillerWordResult[];
  totalFillerWords: number;
  keyMoments: KeyMoment[];
  tips: string[];
  summary: string;
}

export interface LanguageOption {
  code: string;       // BCP-47 code for Web Speech API
  elevenCode: string;  // ElevenLabs language code
  label: string;
  flag: string;
}

export const LANGUAGES: LanguageOption[] = [
  { code: "en-US", elevenCode: "eng", label: "English", flag: "🇺🇸" },
  { code: "es-ES", elevenCode: "spa", label: "Español", flag: "🇪🇸" },
  { code: "fr-FR", elevenCode: "fra", label: "Français", flag: "🇫🇷" },
  { code: "de-DE", elevenCode: "deu", label: "Deutsch", flag: "🇩🇪" },
  { code: "pt-BR", elevenCode: "por", label: "Português", flag: "🇧🇷" },
  { code: "hi-IN", elevenCode: "hin", label: "हिन्दी", flag: "🇮🇳" },
  { code: "ja-JP", elevenCode: "jpn", label: "日本語", flag: "🇯🇵" },
  { code: "zh-CN", elevenCode: "cmn", label: "中文", flag: "🇨🇳" },
  { code: "ar-SA", elevenCode: "arb", label: "العربية", flag: "🇸🇦" },
  { code: "ko-KR", elevenCode: "kor", label: "한국어", flag: "🇰🇷" },
];
