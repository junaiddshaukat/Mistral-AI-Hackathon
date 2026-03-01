"use client";

import { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { Message, Scorecard } from "@/lib/types";

interface ResultsData {
  scorecard: Scorecard;
  messages: Message[];
  sessionData: {
    characterName: string;
    characterRole: string;
    category: string;
    context: string;
  };
}

function getScoreColor(score: number): string {
  if (score >= 8) return "text-emerald-400";
  if (score >= 6) return "text-lime-400";
  if (score >= 4) return "text-yellow-400";
  return "text-red-400";
}

function getScoreBg(score: number): string {
  if (score >= 8) return "bg-emerald-500";
  if (score >= 6) return "bg-lime-500";
  if (score >= 4) return "bg-yellow-500";
  return "bg-red-500";
}

function getScoreLabel(score: number): string {
  if (score >= 9) return "Exceptional";
  if (score >= 7) return "Strong";
  if (score >= 5) return "Developing";
  if (score >= 3) return "Needs Work";
  return "Poor";
}

function getScoreEmoji(score: number): string {
  if (score >= 9) return "🏆";
  if (score >= 7) return "💪";
  if (score >= 5) return "📈";
  if (score >= 3) return "🎯";
  return "⚡";
}

export default function ResultsPage() {
  const router = useRouter();
  const [data, setData] = useState<ResultsData | null>(null);
  const [animatedScore, setAnimatedScore] = useState(0);
  const [showDetails, setShowDetails] = useState(false);
  const [expandedMoment, setExpandedMoment] = useState<number | null>(null);
  const [showTranscript, setShowTranscript] = useState(false);
  const scorecardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const stored = sessionStorage.getItem("kalam-results");
    if (!stored) { router.push("/"); return; }
    setData(JSON.parse(stored));
  }, [router]);

  // Animate score counter
  useEffect(() => {
    if (!data) return;
    const target = data.scorecard.overallScore;
    const duration = 1200;
    const start = performance.now();
    function animate(now: number) {
      const elapsed = now - start;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setAnimatedScore(Math.round(eased * target * 10) / 10);
      if (progress < 1) requestAnimationFrame(animate);
    }
    const timer = setTimeout(() => {
      requestAnimationFrame(animate);
      setTimeout(() => setShowDetails(true), 600);
    }, 300);
    return () => clearTimeout(timer);
  }, [data]);

  async function handleExportImage() {
    if (!scorecardRef.current) return;
    try {
      const html2canvas = (await import("html2canvas")).default;
      const canvas = await html2canvas(scorecardRef.current, {
        backgroundColor: "#09090b",
        scale: 2,
      });
      const link = document.createElement("a");
      link.download = `kalam-scorecard-${Date.now()}.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
    } catch {
      // Fallback: copy text
      if (data) {
        const text = `Kalam Score: ${data.scorecard.overallScore}/10\n${data.scorecard.summary}`;
        navigator.clipboard.writeText(text);
        alert("Score copied to clipboard!");
      }
    }
  }

  if (!data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0a0a0b]">
        <div className="flex flex-col items-center gap-4">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-violet-500 border-t-transparent" />
          <p className="text-sm text-zinc-500">Loading results...</p>
        </div>
      </div>
    );
  }

  const { scorecard, messages, sessionData } = data;

  return (
    <div className="min-h-screen bg-[#0a0a0b]">
      {/* Ambient */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute left-1/2 top-0 -translate-x-1/2 h-[500px] w-[700px] rounded-full bg-violet-500/[0.03] blur-[150px]" />
      </div>

      {/* Header */}
      <header className="relative z-10 border-b border-white/[0.04] px-6 py-4">
        <div className="mx-auto flex max-w-3xl items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-violet-500 to-purple-600 text-sm font-bold text-white">K</div>
            <div>
              <span className="text-sm font-semibold text-zinc-200">Kalam</span>
              <span className="ml-2 text-[10px] text-zinc-600">Session Results</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={handleExportImage} className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-1.5 text-[11px] font-medium text-zinc-400 transition hover:bg-white/[0.05] hover:text-zinc-200">
              Export
            </button>
            <button onClick={() => router.push("/")} className="rounded-lg bg-gradient-to-r from-violet-600 to-purple-600 px-4 py-1.5 text-[12px] font-medium text-white shadow-lg shadow-violet-500/20 transition hover:brightness-110">
              Practice Again
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-3xl px-6 pb-20 pt-10" ref={scorecardRef}>
        {/* Hero Score */}
        <section className="mb-12 text-center">
          <div className="mb-6 inline-flex items-center gap-1.5 rounded-full border border-white/[0.06] bg-white/[0.02] px-3 py-1">
            <span className="text-sm">{getScoreEmoji(scorecard.overallScore)}</span>
            <span className={`text-[11px] font-semibold ${getScoreColor(scorecard.overallScore)}`}>
              {getScoreLabel(scorecard.overallScore)}
            </span>
          </div>

          <div className="relative mx-auto mb-6 flex h-44 w-44 items-center justify-center">
            {/* Ring */}
            <svg className="absolute inset-0" viewBox="0 0 180 180">
              <circle cx="90" cy="90" r="82" fill="none" stroke="rgba(255,255,255,0.03)" strokeWidth="6" />
              <circle
                cx="90" cy="90" r="82" fill="none"
                strokeWidth="6" strokeLinecap="round"
                className={getScoreColor(scorecard.overallScore).replace("text-", "stroke-")}
                strokeDasharray={`${(animatedScore / 10) * 515} 515`}
                transform="rotate(-90 90 90)"
                style={{ transition: "stroke-dasharray 1.2s cubic-bezier(0.4, 0, 0.2, 1)" }}
              />
            </svg>
            <div className="text-center">
              <div className={`text-5xl font-bold tabular-nums ${getScoreColor(scorecard.overallScore)}`}>
                {animatedScore.toFixed(1)}
              </div>
              <div className="text-[11px] text-zinc-600">out of 10</div>
            </div>
          </div>

          <p className="mx-auto max-w-lg text-[14px] leading-relaxed text-zinc-400">
            {scorecard.summary}
          </p>

          <div className="mx-auto mt-4 flex items-center justify-center gap-4 text-[11px] text-zinc-600">
            <span>with {sessionData.characterName}</span>
            <span className="h-1 w-1 rounded-full bg-zinc-700" />
            <span>{messages.length} exchanges</span>
            <span className="h-1 w-1 rounded-full bg-zinc-700" />
            <span className="capitalize">{sessionData.category.replace("-", " ")}</span>
          </div>
        </section>

        {/* Category Breakdown */}
        <section className={`mb-10 transition-all duration-700 ${showDetails ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"}`}>
          <h2 className="mb-4 text-[13px] font-medium text-zinc-400">Skill Breakdown</h2>
          <div className="grid gap-2 sm:grid-cols-2">
            {scorecard.categories.map((cat, i) => (
              <div key={i} className="group rounded-xl border border-white/[0.04] bg-white/[0.015] p-3.5 transition-colors hover:border-white/[0.08] hover:bg-white/[0.025]"
                style={{ animationDelay: `${i * 80}ms` }}>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[13px] font-medium text-zinc-300">{cat.name}</span>
                  <span className={`text-[13px] font-bold tabular-nums ${getScoreColor(cat.score)}`}>{cat.score}</span>
                </div>
                <div className="mb-2 h-1 overflow-hidden rounded-full bg-white/[0.04]">
                  <div
                    className={`h-full rounded-full ${getScoreBg(cat.score)} transition-all duration-1000 ease-out`}
                    style={{ width: showDetails ? `${cat.score * 10}%` : "0%", transitionDelay: `${i * 100 + 400}ms` }}
                  />
                </div>
                <p className="text-[11px] leading-relaxed text-zinc-500">{cat.feedback}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Filler Words */}
        {scorecard.fillerWords && scorecard.fillerWords.length > 0 && (
          <section className={`mb-10 transition-all duration-700 delay-200 ${showDetails ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"}`}>
            <div className="mb-3 flex items-center gap-2">
              <h2 className="text-[13px] font-medium text-zinc-400">Filler Words</h2>
              <span className="rounded-full bg-red-500/10 px-2 py-0.5 text-[10px] font-medium text-red-400">
                {scorecard.totalFillerWords} total
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {scorecard.fillerWords.map((fw, i) => (
                <div key={i} className="flex items-center gap-1.5 rounded-lg border border-white/[0.04] bg-white/[0.015] px-2.5 py-1.5">
                  <span className="text-[12px] text-zinc-300">&ldquo;{fw.word}&rdquo;</span>
                  <span className="rounded-full bg-red-500/15 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-red-400">{fw.count}</span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Key Moments */}
        {scorecard.keyMoments && scorecard.keyMoments.length > 0 && (
          <section className={`mb-10 transition-all duration-700 delay-300 ${showDetails ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"}`}>
            <h2 className="mb-3 text-[13px] font-medium text-zinc-400">Key Moments</h2>
            <div className="space-y-2">
              {scorecard.keyMoments.map((moment, i) => (
                <button
                  key={i}
                  onClick={() => setExpandedMoment(expandedMoment === i ? null : i)}
                  className={`w-full rounded-xl border p-3.5 text-left transition-all ${
                    moment.sentiment === "positive"
                      ? "border-emerald-500/15 bg-emerald-500/[0.03] hover:bg-emerald-500/[0.05]"
                      : moment.sentiment === "negative"
                      ? "border-red-500/15 bg-red-500/[0.03] hover:bg-red-500/[0.05]"
                      : "border-white/[0.04] bg-white/[0.015] hover:bg-white/[0.025]"
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <span className="mt-0.5 text-sm">
                      {moment.sentiment === "positive" ? "✅" : moment.sentiment === "negative" ? "⚠️" : "💡"}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-1">
                        <span className={`text-[10px] font-semibold uppercase tracking-wider ${
                          moment.sentiment === "positive" ? "text-emerald-400" : moment.sentiment === "negative" ? "text-red-400" : "text-zinc-500"
                        }`}>
                          {moment.sentiment === "positive" ? "Strong" : moment.sentiment === "negative" ? "Improve" : "Note"}
                        </span>
                        <svg className={`h-3 w-3 text-zinc-600 transition-transform ${expandedMoment === i ? "rotate-180" : ""}`} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeWidth="2" d="M19 9l-7 7-7-7"/></svg>
                      </div>
                      <p className="text-[12px] italic text-zinc-400 truncate">&ldquo;{moment.quote}&rdquo;</p>
                      {expandedMoment === i && (
                        <p className="mt-2 text-[12px] leading-relaxed text-zinc-500 animate-in">{moment.feedback}</p>
                      )}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Tips */}
        {scorecard.tips && scorecard.tips.length > 0 && (
          <section className={`mb-10 transition-all duration-700 delay-400 ${showDetails ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"}`}>
            <h2 className="mb-3 text-[13px] font-medium text-zinc-400">Action Items</h2>
            <div className="space-y-1.5">
              {scorecard.tips.map((tip, i) => (
                <div key={i} className="flex items-start gap-2.5 rounded-xl border border-white/[0.04] bg-white/[0.015] p-3">
                  <div className="flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full bg-violet-500/15 text-[10px] font-bold text-violet-400">{i + 1}</div>
                  <p className="text-[12px] leading-relaxed text-zinc-400">{tip}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Transcript Toggle */}
        <section className="mb-10">
          <button
            onClick={() => setShowTranscript(!showTranscript)}
            className="flex w-full items-center justify-between rounded-xl border border-white/[0.04] bg-white/[0.015] p-3.5 text-left transition hover:bg-white/[0.025]"
          >
            <div className="flex items-center gap-2">
              <span className="text-[13px] font-medium text-zinc-400">Full Transcript</span>
              <span className="text-[10px] text-zinc-600">{messages.length} messages</span>
            </div>
            <svg className={`h-4 w-4 text-zinc-600 transition-transform ${showTranscript ? "rotate-180" : ""}`} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeWidth="2" d="M19 9l-7 7-7-7"/></svg>
          </button>

          {showTranscript && (
            <div className="mt-2 rounded-xl border border-white/[0.04] bg-white/[0.01] p-4 space-y-3 animate-in">
              {messages.map((msg, i) => (
                <div key={i} className="flex gap-2.5">
                  <div className={`mt-0.5 flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full text-[9px] font-bold ${
                    msg.role === "user" ? "bg-violet-500/15 text-violet-400" : "bg-zinc-700/50 text-zinc-500"
                  }`}>
                    {msg.role === "user" ? "Y" : sessionData.characterName[0]}
                  </div>
                  <div>
                    <span className="text-[10px] font-medium text-zinc-600">
                      {msg.role === "user" ? "You" : sessionData.characterName}
                    </span>
                    <p className="text-[12px] leading-relaxed text-zinc-400">{msg.content}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* CTA */}
        <section className="text-center py-6">
          <button
            onClick={() => router.push("/")}
            className="group relative overflow-hidden rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 px-8 py-3 text-[14px] font-semibold text-white shadow-xl shadow-violet-500/20 transition-all hover:shadow-violet-500/30 hover:brightness-110"
          >
            Practice Again
            <div className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/10 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
          </button>
          <p className="mt-3 text-[11px] text-zinc-600">Every session makes you sharper.</p>
        </section>
      </main>

      <footer className="relative z-10 border-t border-white/[0.03] px-6 py-4 text-center">
        <p className="text-[10px] text-zinc-700">Mistral AI &middot; ElevenLabs — Kalam AI Speaking Coach</p>
      </footer>
    </div>
  );
}
