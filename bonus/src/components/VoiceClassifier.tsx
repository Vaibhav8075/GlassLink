import { useState } from "react";
import { classifyIntent, type Intent, type ClassificationResult } from "../classifier";

const INTENT_COLORS: Record<Intent, string> = {
  capture: "text-cyan-300 border-cyan-800 bg-cyan-950/40",
  exit: "text-red-300 border-red-800 bg-red-950/40",
  wake: "text-emerald-300 border-emerald-800 bg-emerald-950/40",
  chat: "text-yellow-300 border-yellow-800 bg-yellow-950/40",
  none: "text-slate-400 border-slate-700 bg-slate-900/40",
};

const INTENT_ICONS: Record<Intent, string> = {
  capture: "📸",
  exit: "🚪",
  wake: "👁️",
  chat: "💬",
  none: "—",
};

const EXAMPLE_PHRASES = [
  { lang: "en", text: "Hey glass, take a photo" },
  { lang: "en", text: "What is the building in front of me?" },
  { lang: "en", text: "Exit and shut down" },
  { lang: "hi", text: "फोटो लो" },
  { lang: "hi", text: "बताओ यह क्या है" },
  { lang: "hi", text: "band karo" },
  { lang: "te", text: "photo teeyi" },
  { lang: "te", text: "cheppu idi emiti" },
  { lang: "te", text: "musivayi" },
];

export function VoiceClassifier() {
  const [input, setInput] = useState("");
  const [result, setResult] = useState<ClassificationResult | null>(null);
  const [history, setHistory] = useState<Array<{ input: string; result: ClassificationResult }>>([]);

  function classify() {
    if (!input.trim()) return;
    const r = classifyIntent(input);
    setResult(r);
    setHistory((prev) => [{ input, result: r }, ...prev.slice(0, 9)]);
  }

  function handleKey(e: React.KeyboardEvent) {
    if (e.key === "Enter") classify();
  }

  function useExample(text: string) {
    setInput(text);
    const r = classifyIntent(text);
    setResult(r);
    setHistory((prev) => [{ input: text, result: r }, ...prev.slice(0, 9)]);
  }

  const confidenceBar = result ? Math.round(result.confidence * 100) : 0;

  return (
    <div className="min-h-screen bg-[#0a0a0f] text-slate-200 p-6">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1
            className="text-2xl font-bold text-slate-100 mb-1"
            style={{ fontFamily: "'Syne', sans-serif" }}
          >
            Voice Intent Classifier
          </h1>
          <p className="text-sm text-slate-500 mono">
            GlassLink G1 · English / हिन्दी / తెలుగు
          </p>
        </div>

        {/* Input */}
        <div className="mb-4">
          <div className="flex gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKey}
              placeholder='Try "Hey glass take a photo" or "फोटो लो"'
              className="flex-1 bg-[#111120] border border-[#2a2a48] rounded-lg px-4 py-3 text-sm
                         text-slate-200 placeholder-slate-600 outline-none mono
                         focus:border-violet-600 transition-colors"
            />
            <button
              onClick={classify}
              className="px-5 py-3 bg-violet-700 hover:bg-violet-600 active:scale-95
                         rounded-lg text-sm font-medium transition-all"
            >
              Classify
            </button>
          </div>
        </div>

        {/* Example phrases */}
        <div className="mb-6">
          <p className="text-xs mono text-slate-600 mb-2">examples:</p>
          <div className="flex flex-wrap gap-1.5">
            {EXAMPLE_PHRASES.map((ex) => (
              <button
                key={ex.text}
                onClick={() => useExample(ex.text)}
                className="text-xs mono px-2.5 py-1 bg-[#141428] border border-[#2a2a48]
                           rounded-full text-slate-400 hover:text-slate-200 hover:border-[#3a3a68]
                           transition-colors"
              >
                <span className="text-slate-600 mr-1">[{ex.lang}]</span>
                {ex.text}
              </button>
            ))}
          </div>
        </div>

        {/* Result */}
        {result && (
          <div
            className={`rounded-xl border p-5 mb-6 ${INTENT_COLORS[result.intent]}`}
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <span className="text-3xl">{INTENT_ICONS[result.intent]}</span>
                <div>
                  <p className="text-xl font-bold capitalize mono">{result.intent}</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    language: <span className="text-slate-400">{result.language}</span>
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-2xl font-bold mono">{confidenceBar}%</p>
                <p className="text-xs text-slate-500">confidence</p>
              </div>
            </div>

            {/* Confidence bar */}
            <div className="w-full h-1.5 bg-black/30 rounded-full overflow-hidden mb-3">
              <div
                className="h-full rounded-full transition-all duration-500 bg-current opacity-60"
                style={{ width: `${confidenceBar}%` }}
              />
            </div>

            {/* Matched keywords */}
            {result.matchedKeywords.length > 0 && (
              <div>
                <p className="text-xs text-slate-500 mb-1.5">matched keywords:</p>
                <div className="flex flex-wrap gap-1">
                  {result.matchedKeywords.map((kw) => (
                    <span
                      key={kw}
                      className="text-xs mono px-2 py-0.5 bg-black/20 rounded border border-current border-opacity-30"
                    >
                      {kw}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* History */}
        {history.length > 1 && (
          <div>
            <p className="text-xs mono text-slate-600 mb-2">recent</p>
            <div className="space-y-1.5">
              {history.slice(1).map((h, i) => (
                <div
                  key={i}
                  className="flex items-center gap-3 px-3 py-2 bg-[#111120] rounded-lg border border-[#1e1e38]"
                  onClick={() => useExample(h.input)}
                  style={{ cursor: "pointer" }}
                >
                  <span className="text-sm">{INTENT_ICONS[h.result.intent]}</span>
                  <span className="text-xs mono text-slate-400 flex-1 truncate">{h.input}</span>
                  <span className="text-xs mono text-slate-600">{Math.round(h.result.confidence * 100)}%</span>
                  <span className={`text-xs mono font-bold capitalize ${INTENT_COLORS[h.result.intent].split(" ")[0]}`}>
                    {h.result.intent}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
