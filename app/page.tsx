"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { CATEGORIES, Category, CategoryInfo, LANGUAGES } from "@/lib/types";

const HERO_WORDS = ["interview", "pitch", "negotiation", "speech", "conversation"];

interface QuickTemplate {
  emoji: string;
  title: string;
  category: Category;
  context: string;
  bg: string;
}

const QUICK_TEMPLATES: QuickTemplate[] = [
  { emoji: "🏢", title: "Google SWE Interview", category: "job-interview", context: "Senior Software Engineer at Google — distributed systems, system design, algorithms. Building large-scale cloud infrastructure.", bg: "from-blue-500/10 to-cyan-500/10" },
  { emoji: "🚀", title: "YC Startup Pitch", category: "pitch", context: "AI-powered crop disease detection via smartphone photos. Seeking $500K seed round. 1000 beta users, 94% detection accuracy. Target: smallhold farmers worldwide.", bg: "from-orange-500/10 to-amber-500/10" },
  { emoji: "💰", title: "Salary Negotiation", category: "negotiation", context: "Negotiating salary increase from $120K to $150K. 2 years at company, led 3 major projects, team grew from 4 to 12 under my lead.", bg: "from-emerald-500/10 to-green-500/10" },
  { emoji: "🎤", title: "TEDx Talk Practice", category: "public-speaking", context: "10-minute TEDx talk on how AI is transforming education. Audience: university students and faculty, ~500 people.", bg: "from-red-500/10 to-pink-500/10" },
  { emoji: "💬", title: "Difficult Feedback", category: "difficult-conversation", context: "Need to tell my team lead that their micromanagement style is affecting team morale and productivity. We have a generally good relationship.", bg: "from-violet-500/10 to-purple-500/10" },
  { emoji: "🌍", title: "Product Demo", category: "pitch", context: "Presenting our B2B SaaS analytics platform to the VP of Engineering at a Fortune 500 company. 15-minute demo slot. Key differentiator: real-time anomaly detection.", bg: "from-teal-500/10 to-cyan-500/10" },
];

export default function Home() {
  const router = useRouter();
  const [selectedCategory, setSelectedCategory] = useState<Category | null>(null);
  const [context, setContext] = useState("");
  const [userBackground, setUserBackground] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [step, setStep] = useState(1);
  const [heroWordIndex, setHeroWordIndex] = useState(0);
  const [mounted, setMounted] = useState(false);
  const [selectedLanguage, setSelectedLanguage] = useState("en-US");
  const [showLangPicker, setShowLangPicker] = useState(false);
  const [selectedDuration, setSelectedDuration] = useState(3);

  useEffect(() => { setMounted(true); }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      setHeroWordIndex((prev) => (prev + 1) % HERO_WORDS.length);
    }, 2400);
    return () => clearInterval(interval);
  }, []);

  const selectedCategoryInfo = CATEGORIES.find((c) => c.id === selectedCategory);

  const contextPlaceholders: Record<Category, string> = {
    "job-interview":
      "Paste the job description or describe the role...\n\ne.g. Senior AI Engineer at Google — 5+ years ML systems, transformer architectures, production pipelines...",
    "public-speaking":
      "Describe your talk topic and audience...\n\ne.g. 10-minute TEDx talk on climate change solutions for a university audience.",
    pitch:
      "Describe your startup/idea...\n\ne.g. AI-powered crop disease detection via smartphone photos. $500K seed round, 1000 beta users.",
    negotiation:
      "Describe the negotiation scenario...\n\ne.g. Negotiating salary from $120K to $150K. 2 years at company, led 3 major projects.",
    "difficult-conversation":
      "Describe the situation...\n\ne.g. Telling my team lead their micromanagement is affecting morale. Generally good relationship.",
    custom:
      "Describe any scenario you want to practice...\n\ne.g. Meeting my partner's parents for the first time — need confident small talk.",
  };

  async function handleStart() {
    if (!selectedCategory || !context.trim()) return;
    setIsLoading(true);

    try {
      const response = await fetch("/api/session/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: selectedCategory,
          context: context.trim(),
          userBackground: userBackground.trim(),
        }),
      });

      if (!response.ok) throw new Error("Failed to start session");
      const data = await response.json();

      sessionStorage.setItem(
        "kalam-session",
        JSON.stringify({
          ...data,
          category: selectedCategory,
          context: context.trim(),
          userBackground: userBackground.trim(),
          voiceId: selectedCategoryInfo?.defaultVoice,
          language: selectedLanguage,
          elevenLabsLang: LANGUAGES.find((l) => l.code === selectedLanguage)?.elevenCode || "eng",
          durationMinutes: selectedDuration,
        })
      );

      router.push(`/session/${data.sessionId}`);
    } catch (error) {
      console.error("Failed to start:", error);
      alert("Failed to start session. Check your API keys and try again.");
    } finally {
      setIsLoading(false);
    }
  }

  const canProceedToStep2 = selectedCategory !== null;
  const canProceedToStep3 = canProceedToStep2 && context.trim().length > 10;

  return (
    <div className={`min-h-screen bg-[#0a0a0b] transition-opacity duration-700 ${mounted ? "opacity-100" : "opacity-0"}`}>
      {/* Ambient glow */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute left-1/2 top-0 -translate-x-1/2 h-[600px] w-[800px] rounded-full bg-violet-500/[0.04] blur-[150px]" />
      </div>

      {/* Header */}
      <header className="relative z-10 border-b border-white/[0.04] px-6 py-4">
        <div className="mx-auto flex max-w-3xl items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-violet-500 to-purple-600 text-sm font-bold text-white shadow-lg shadow-violet-500/20">
              K
            </div>
            <span className="text-sm font-semibold text-zinc-200">Kalam</span>
          </div>
          <div className="flex items-center gap-3">
            <div className="relative">
              <button
                onClick={() => setShowLangPicker(!showLangPicker)}
                className="flex items-center gap-1 rounded-lg border border-white/[0.06] bg-white/[0.02] px-2 py-1 text-[11px] text-zinc-400 transition hover:bg-white/[0.05]"
              >
                <span>{LANGUAGES.find((l) => l.code === selectedLanguage)?.flag}</span>
                <span>{LANGUAGES.find((l) => l.code === selectedLanguage)?.label}</span>
                <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeWidth="2" d="M19 9l-7 7-7-7"/></svg>
              </button>
              {showLangPicker && (
                <div className="absolute right-0 top-full z-50 mt-1 max-h-64 overflow-y-auto rounded-xl border border-white/[0.08] bg-zinc-900/95 backdrop-blur-lg p-1 shadow-xl" style={{ minWidth: 160 }}>
                  {LANGUAGES.map((lang) => (
                    <button
                      key={lang.code}
                      onClick={() => { setSelectedLanguage(lang.code); setShowLangPicker(false); }}
                      className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12px] transition ${
                        selectedLanguage === lang.code ? "bg-violet-500/15 text-violet-300" : "text-zinc-400 hover:bg-white/[0.05]"
                      }`}
                    >
                      <span>{lang.flag}</span>
                      <span>{lang.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="flex items-center gap-1 text-[10px] text-zinc-600">
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-500/60" />
              Powered by Mistral &amp; ElevenLabs
            </div>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-3xl px-6 pb-20">
        {/* Hero */}
        <section className="pb-14 pt-16 text-center">
          <div className="mb-4 inline-flex items-center gap-1.5 rounded-full border border-violet-500/20 bg-violet-500/[0.06] px-3 py-1">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-violet-400 animate-pulse" />
            <span className="text-[11px] font-medium text-violet-400">AI Voice Coach</span>
          </div>
          <h1 className="mb-4 text-[clamp(2rem,5vw,3.25rem)] font-bold leading-[1.1] tracking-tight text-white">
            Practice your next<br />
            <span className="relative inline-block">
              <span
                key={heroWordIndex}
                className="inline-block bg-gradient-to-r from-violet-400 via-purple-400 to-fuchsia-400 bg-clip-text text-transparent animate-in"
              >
                {HERO_WORDS[heroWordIndex]}
              </span>
            </span>
          </h1>
          <p className="mx-auto max-w-md text-[15px] leading-relaxed text-zinc-500">
            Talk to a realistic AI character. Get instant voice feedback with a
            detailed scorecard. No prep needed — just describe and go.
          </p>

          {/* How it works mini */}
          <div className="mx-auto mt-10 grid max-w-lg grid-cols-3 gap-2">
            {[
              { num: "1", label: "Describe", sub: "your scenario" },
              { num: "2", label: "Practice", sub: "with AI voice" },
              { num: "3", label: "Review", sub: "your scorecard" },
            ].map((s, i) => (
              <div key={i} className="group flex flex-col items-center gap-1.5 rounded-xl border border-white/[0.04] bg-white/[0.02] px-3 py-3 transition-colors hover:border-violet-500/20 hover:bg-violet-500/[0.03]">
                <div className="flex h-6 w-6 items-center justify-center rounded-full bg-violet-500/10 text-[11px] font-bold text-violet-400">
                  {s.num}
                </div>
                <div className="text-[12px] font-medium text-zinc-300">{s.label}</div>
                <div className="text-[10px] text-zinc-600">{s.sub}</div>
              </div>
            ))}
          </div>
        </section>

        {/* Quick-Start Templates */}
        <section className="mb-14">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-[13px] font-medium text-zinc-400">Quick Start — One Click</h2>
            <span className="text-[10px] text-zinc-600">or customize below</span>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {QUICK_TEMPLATES.map((tpl, i) => (
              <button
                key={i}
                onClick={() => {
                  setSelectedCategory(tpl.category);
                  setContext(tpl.context);
                  setStep(3);
                }}
                className={`group relative overflow-hidden rounded-xl border border-white/[0.05] bg-gradient-to-br ${tpl.bg} p-3 text-left transition-all hover:border-white/[0.12] hover:scale-[1.02] active:scale-[0.98]`}
              >
                <span className="mb-1.5 block text-lg">{tpl.emoji}</span>
                <span className="block text-[12px] font-medium text-zinc-200 leading-snug">{tpl.title}</span>
                <span className="mt-1 block text-[10px] text-zinc-500 line-clamp-2">{tpl.context.slice(0, 60)}...</span>
                <div className="absolute bottom-2 right-2 opacity-0 transition-opacity group-hover:opacity-100">
                  <svg className="h-3 w-3 text-zinc-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" d="M13 7l5 5m0 0l-5 5m5-5H6"/></svg>
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* ──── Step 1: Choose Category ──── */}
        <section className="mb-10">
          <div className="mb-4 flex items-center gap-2">
            <div className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold transition-colors ${
              step >= 1 ? "bg-violet-500 text-white" : "bg-zinc-800 text-zinc-500"
            }`}>1</div>
            <h2 className="text-[13px] font-medium text-zinc-400">Choose a scenario type</h2>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {CATEGORIES.map((cat: CategoryInfo) => (
              <button
                key={cat.id}
                onClick={() => {
                  setSelectedCategory(cat.id);
                  if (step < 2) setStep(2);
                }}
                className={`group relative overflow-hidden rounded-xl border p-3.5 text-left transition-all duration-200 ${
                  selectedCategory === cat.id
                    ? "border-violet-500/50 bg-violet-500/[0.08] shadow-lg shadow-violet-500/5"
                    : "border-white/[0.05] bg-white/[0.02] hover:border-white/[0.1] hover:bg-white/[0.04]"
                }`}
              >
                {selectedCategory === cat.id && (
                  <div className="absolute right-2 top-2">
                    <svg className="h-3.5 w-3.5 text-violet-400" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                    </svg>
                  </div>
                )}
                <div className="mb-1.5 text-xl">{cat.icon}</div>
                <div className="text-[13px] font-medium text-zinc-200">{cat.label}</div>
                <div className="mt-0.5 text-[11px] leading-snug text-zinc-600">{cat.description}</div>
              </button>
            ))}
          </div>
        </section>

        {/* ──── Step 2: Context ──── */}
        <section className={`mb-10 transition-all duration-500 ${canProceedToStep2 ? "opacity-100 translate-y-0" : "opacity-30 translate-y-2 pointer-events-none"}`}>
          <div className="mb-4 flex items-center gap-2">
            <div className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold transition-colors ${
              step >= 2 ? "bg-violet-500 text-white" : "bg-zinc-800 text-zinc-500"
            }`}>2</div>
            <h2 className="text-[13px] font-medium text-zinc-400">Describe your situation</h2>
            {context.trim().length > 0 && (
              <span className="ml-auto text-[10px] tabular-nums text-zinc-600">{context.trim().length} chars</span>
            )}
          </div>

          <textarea
            value={context}
            onChange={(e) => {
              setContext(e.target.value);
              if (e.target.value.trim().length > 10 && step < 3) setStep(3);
            }}
            placeholder={selectedCategory ? contextPlaceholders[selectedCategory] : "Select a category first..."}
            rows={5}
            disabled={!canProceedToStep2}
            className="w-full rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-3 text-[14px] text-zinc-200 placeholder-zinc-700 transition-colors focus:border-violet-500/40 focus:bg-violet-500/[0.02] focus:outline-none focus:ring-1 focus:ring-violet-500/20 resize-none disabled:opacity-40"
          />
        </section>

        {/* ──── Step 3: Background + Start ──── */}
        <section className={`transition-all duration-500 ${canProceedToStep3 ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4 pointer-events-none h-0 overflow-hidden"}`}>
          <div className="mb-4 flex items-center gap-2">
            <div className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold transition-colors ${
              step >= 3 ? "bg-violet-500 text-white" : "bg-zinc-800 text-zinc-500"
            }`}>3</div>
            <h2 className="text-[13px] font-medium text-zinc-400">
              About you <span className="text-zinc-600">(optional — makes AI smarter)</span>
            </h2>
          </div>

          <textarea
            value={userBackground}
            onChange={(e) => setUserBackground(e.target.value)}
            placeholder="Your experience, resume highlights, or relevant context..."
            rows={3}
            className="mb-6 w-full rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-3 text-[14px] text-zinc-200 placeholder-zinc-700 transition-colors focus:border-violet-500/40 focus:bg-violet-500/[0.02] focus:outline-none focus:ring-1 focus:ring-violet-500/20 resize-none"
          />

          {/* Duration selector */}
          <div className="mb-6">
            <div className="mb-2 text-[12px] font-medium text-zinc-400">Session Duration</div>
            <div className="flex gap-2">
              {[1, 2, 3, 5].map((min) => (
                <button
                  key={min}
                  onClick={() => setSelectedDuration(min)}
                  className={`flex-1 rounded-lg border py-2 text-center text-[13px] font-medium transition-all ${
                    selectedDuration === min
                      ? "border-violet-500/50 bg-violet-500/[0.1] text-violet-300 shadow-lg shadow-violet-500/5"
                      : "border-white/[0.06] bg-white/[0.02] text-zinc-500 hover:border-white/[0.1] hover:text-zinc-300"
                  }`}
                >
                  {min} min
                </button>
              ))}
            </div>
          </div>

          {/* Start button */}
          <button
            onClick={handleStart}
            disabled={isLoading || !canProceedToStep3}
            className="group relative w-full overflow-hidden rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 px-8 py-4 text-[15px] font-semibold text-white shadow-xl shadow-violet-500/20 transition-all hover:shadow-violet-500/30 hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
          >
            {isLoading ? (
              <span className="flex items-center justify-center gap-2.5">
                <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                <span>Generating your AI character...</span>
              </span>
            ) : (
              <span className="flex items-center justify-center gap-2">
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                  <path d="M12 1.5a3.75 3.75 0 0 0-3.75 3.75v7.5a3.75 3.75 0 0 0 7.5 0v-7.5A3.75 3.75 0 0 0 12 1.5z" />
                  <path d="M18.75 10.5v2.25a6.75 6.75 0 0 1-13.5 0V10.5" />
                  <path d="M12 19.5v3M9 22.5h6" strokeLinecap="round" />
                </svg>
                Start Voice Session
              </span>
            )}
            <div className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/10 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
          </button>

          {selectedCategoryInfo && (
            <p className="mt-3 text-[11px] text-zinc-600">
              You&apos;ll talk to a {selectedCategoryInfo.label.toLowerCase()} character via real-time voice. {selectedDuration} min session.
            </p>
          )}
        </section>
      </main>

      {/* Footer */}
      <footer className="relative z-10 border-t border-white/[0.03] px-6 py-5 text-center">
        <p className="text-[11px] text-zinc-700">
          Mistral AI &middot; ElevenLabs — Built for Mistral Worldwide Hackathon 2026
        </p>
      </footer>
    </div>
  );
}
