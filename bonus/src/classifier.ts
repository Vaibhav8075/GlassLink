// Voice Intent Classifier for GlassLink G1
// Supports English, Hindi (Devanagari + Roman), Telugu (script + Roman)
//
// Approach: weighted keyword matching with normalization.
// Chose this over ML because: zero latency, no model download, works offline,
// fully explainable, and the intent space is small + well-defined.
// Tradeoff: won't handle typos or totally novel phrasings well.

export type Intent = "capture" | "exit" | "wake" | "chat" | "none";

export interface ClassificationResult {
  intent: Intent;
  confidence: number; // 0-1
  matchedKeywords: string[];
  language: "en" | "hi" | "te" | "unknown";
}

interface IntentRule {
  keywords: string[];
  weight: number; // how strongly each match counts
}

// keyword rules per intent per language
const rules: Record<Intent, Record<string, IntentRule[]>> = {
  capture: {
    en: [
      { keywords: ["take photo", "snap", "capture", "shoot", "photograph", "click photo", "photo"], weight: 1.0 },
      { keywords: ["picture", "image", "record", "screenshot"], weight: 0.7 },
    ],
    hi: [
      // Devanagari
      { keywords: ["फोटो लो", "फ़ोटो खींचो", "तस्वीर लो", "कैप्चर करो", "फोटो"], weight: 1.0 },
      // Roman transliteration (common)
      { keywords: ["photo lo", "photo khicho", "tasveer lo", "capture karo", "foto lo", "pic lo"], weight: 0.9 },
    ],
    te: [
      // Telugu script
      { keywords: ["ఫోటో తీయి", "చిత్రం తీయి", "క్యాప్చర్ చేయి"], weight: 1.0 },
      // Roman transliteration
      { keywords: ["photo teeyi", "chithram teeyi", "capture cheyi", "pic teeyandi"], weight: 0.9 },
    ],
  },

  exit: {
    en: [
      { keywords: ["exit", "quit", "close", "stop", "shut down", "turn off", "goodbye", "bye"], weight: 1.0 },
      { keywords: ["end", "finish", "done", "cancel"], weight: 0.7 },
    ],
    hi: [
      { keywords: ["बंद करो", "बाहर जाओ", "रुको", "बंद", "बंद करें"], weight: 1.0 },
      { keywords: ["band karo", "bahar jao", "ruko", "band karo", "band kare", "bye", "alvida"], weight: 0.9 },
    ],
    te: [
      { keywords: ["మూసివేయి", "ఆపు", "నిలిపివేయి", "బయటికి వెళ్ళు"], weight: 1.0 },
      { keywords: ["musivayi", "aapu", "nilipivaayi", "bayatiki vellu", "close cheyi"], weight: 0.9 },
    ],
  },

  wake: {
    en: [
      { keywords: ["hey glass", "ok glass", "glass", "wake up", "hey glasslink", "activate"], weight: 1.0 },
      { keywords: ["hello", "hi glass", "start listening"], weight: 0.6 },
    ],
    hi: [
      { keywords: ["ग्लास सुनो", "जागो", "चालू करो", "ग्लास"], weight: 1.0 },
      { keywords: ["glass suno", "jaago", "chalu karo", "hey glass", "suno"], weight: 0.9 },
    ],
    te: [
      { keywords: ["గ్లాస్ వినండి", "మేల్కొను", "గ్లాస్"], weight: 1.0 },
      { keywords: ["glass vinandi", "melkonu", "glass start cheyi", "hey glass"], weight: 0.9 },
    ],
  },

  chat: {
    en: [
      { keywords: ["what is", "tell me", "describe", "explain", "who is", "how do", "what are", "help me"], weight: 1.0 },
      { keywords: ["question", "ask", "info", "information", "details", "read this", "translate"], weight: 0.7 },
    ],
    hi: [
      { keywords: ["बताओ", "क्या है", "समझाओ", "मदद करो", "कौन है", "कैसे", "पढ़ो"], weight: 1.0 },
      { keywords: ["batao", "kya hai", "samjhao", "madad karo", "kaun hai", "kaise", "padho"], weight: 0.9 },
    ],
    te: [
      { keywords: ["చెప్పు", "ఏమిటి", "వివరించు", "సహాయం చేయి", "ఎలా", "చదువు"], weight: 1.0 },
      { keywords: ["cheppu", "emiti", "vivarinchu", "sahayam cheeyi", "ela", "padavu"], weight: 0.9 },
    ],
  },

  none: {
    en: [],
    hi: [],
    te: [],
  },
};

// Simple language detector based on Unicode ranges
function detectLanguage(text: string): "en" | "hi" | "te" | "unknown" {
  const devanagariCount = (text.match(/[\u0900-\u097F]/g) || []).length;
  const teluguCount = (text.match(/[\u0C00-\u0C7F]/g) || []).length;

  if (teluguCount > 2) return "te";
  if (devanagariCount > 2) return "hi";

  // Roman-script Hindi/Telugu heuristics
  const hiRomanMarkers = /\b(karo|kare|hai|hain|mein|tumhara|aap|nahi|kya|batao|photo lo|band)\b/i;
  const teRomanMarkers = /\b(cheyi|teeyi|vinandi|cheppu|emiti|ela|gaa|lendi|andi)\b/i;

  if (teRomanMarkers.test(text)) return "te";
  if (hiRomanMarkers.test(text)) return "hi";

  return "en";
}

function normalize(text: string): string {
  return text.toLowerCase().trim().replace(/\s+/g, " ");
}

export function classifyIntent(rawInput: string): ClassificationResult {
  if (!rawInput || rawInput.trim().length === 0) {
    return { intent: "none", confidence: 0, matchedKeywords: [], language: "unknown" };
  }

  const input = normalize(rawInput);
  const language = detectLanguage(input);

  const scores: Record<Intent, number> = {
    capture: 0, exit: 0, wake: 0, chat: 0, none: 0,
  };
  const matched: Record<Intent, string[]> = {
    capture: [], exit: [], wake: [], chat: [], none: [],
  };

  // Score against all intents, checking both detected language and English
  // (people often mix English words in)
  const langsToCheck = language === "en" ? ["en"] : [language, "en"];

  for (const intent of Object.keys(rules) as Intent[]) {
    if (intent === "none") continue;
    for (const lang of langsToCheck) {
      const langRules = rules[intent][lang] ?? [];
      for (const rule of langRules) {
        for (const kw of rule.keywords) {
          if (input.includes(normalize(kw))) {
            scores[intent] += rule.weight;
            matched[intent].push(kw);
          }
        }
      }
    }
  }

  // Find the best scoring intent. If a wake word appears with a concrete
  // command ("hey glass take a photo"), treat wake as activation context.
  const commandIntents: Intent[] = ["capture", "exit", "chat"];
  const bestCommand = commandIntents.reduce(
    (best, intent) => (scores[intent] > scores[best] ? intent : best),
    commandIntents[0]
  );

  if (scores[bestCommand] > 0) {
    scores.wake = 0;
  }

  let bestIntent: Intent = "none";
  let bestScore = 0;
  for (const [intent, score] of Object.entries(scores) as [Intent, number][]) {
    if (score > bestScore) {
      bestScore = score;
      bestIntent = intent;
    }
  }

  // Normalize confidence to 0-1 (cap at ~3.0 as practical max score)
  const confidence = bestScore === 0 ? 0 : Math.min(1, bestScore / 2.5);

  return {
    intent: bestIntent,
    confidence: parseFloat(confidence.toFixed(2)),
    matchedKeywords: matched[bestIntent],
    language,
  };
}
