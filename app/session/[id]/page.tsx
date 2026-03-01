"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState, useRef, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import { Message } from "@/lib/types";
import { playSessionStartChime, playEvaluationReadyTone } from "@/lib/sounds";

interface SessionData {
  sessionId: string;
  systemPrompt: string;
  openingMessage: string;
  characterName: string;
  characterRole: string;
  maxTurns: number;
  category: string;
  context: string;
  userBackground: string;
  voiceId: string;
  language: string;
  elevenLabsLang: string;
  durationMinutes: number;
}

type AgentState = "loading" | "speaking" | "listening" | "thinking" | "idle";

const SILENCE_THRESHOLD = 0.015;
const SILENCE_DURATION_MS = 1600;

export default function SessionPage() {
  const params = useParams();
  const router = useRouter();
  const sessionId = params.id as string;

  const [sessionData, setSessionData] = useState<SessionData | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [currentTurn, setCurrentTurn] = useState(0);
  const [agentState, setAgentState] = useState<AgentState>("loading");
  const [liveTranscript, setLiveTranscript] = useState("");
  const [aiPartialText, setAiPartialText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [audioLevel, setAudioLevel] = useState(0);
  const [showTranscript, setShowTranscript] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const hasInitRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const messagesRef = useRef<Message[]>([]);
  messagesRef.current = messages;
  const currentTurnRef = useRef(0);
  currentTurnRef.current = currentTurn;
  const sessionDataRef = useRef<SessionData | null>(null);
  sessionDataRef.current = sessionData;
  const agentStateRef = useRef<AgentState>("loading");
  agentStateRef.current = agentState;

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const silenceStartRef = useRef<number | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recognitionRef = useRef<any>(null);
  const finalTranscriptRef = useRef("");

  const audioQueueRef = useRef<ArrayBuffer[]>([]);
  const isPlayingRef = useRef(false);
  const currentAudioRef = useRef<HTMLAudioElement | null>(null);

  // --- TTS queue playback ---
  const playNextInQueue = useCallback(async () => {
    if (isPlayingRef.current || audioQueueRef.current.length === 0) return;
    isPlayingRef.current = true;

    const buffer = audioQueueRef.current.shift()!;
    const blob = new Blob([buffer], { type: "audio/mpeg" });
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    currentAudioRef.current = audio;

    return new Promise<void>((resolve) => {
      audio.onended = () => {
        URL.revokeObjectURL(url);
        isPlayingRef.current = false;
        currentAudioRef.current = null;
        if (audioQueueRef.current.length > 0) {
          playNextInQueue();
        }
        resolve();
      };
      audio.onerror = () => {
        URL.revokeObjectURL(url);
        isPlayingRef.current = false;
        currentAudioRef.current = null;
        resolve();
      };
      audio.play().catch(() => {
        isPlayingRef.current = false;
        resolve();
      });
    });
  }, []);

  const speakChunk = useCallback(
    async (text: string, voiceId: string) => {
      try {
        const res = await fetch("/api/synthesize", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text, voiceId }),
        });
        if (!res.ok) return;
        const buffer = await res.arrayBuffer();
        audioQueueRef.current.push(buffer);
        if (!isPlayingRef.current) playNextInQueue();
      } catch {
        // skip
      }
    },
    [playNextInQueue]
  );

  const waitForAudioDone = useCallback((): Promise<void> => {
    return new Promise((resolve) => {
      const check = () => {
        if (audioQueueRef.current.length === 0 && !isPlayingRef.current) {
          resolve();
        } else {
          setTimeout(check, 80);
        }
      };
      check();
    });
  }, []);

  const speakText = useCallback(
    async (text: string, voiceId: string) => {
      setAgentState("speaking");
      audioQueueRef.current = [];
      isPlayingRef.current = false;

      const sentences = text.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [text];
      const chunks: string[] = [];
      let buf = "";
      for (const s of sentences) {
        buf += s;
        if (buf.length >= 40) {
          chunks.push(buf.trim());
          buf = "";
        }
      }
      if (buf.trim()) chunks.push(buf.trim());

      const promises = chunks.map((c) => speakChunk(c, voiceId));
      await Promise.all(promises);
      await waitForAudioDone();
    },
    [speakChunk, waitForAudioDone]
  );

  // --- Stop everything ---
  const stopAllAudio = useCallback(() => {
    if (currentAudioRef.current) {
      currentAudioRef.current.pause();
      currentAudioRef.current = null;
    }
    audioQueueRef.current = [];
    isPlayingRef.current = false;
    if (recognitionRef.current) {
      try { recognitionRef.current.stop(); } catch (e) { /* */ }
      recognitionRef.current = null;
    }
    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    if (audioContextRef.current) {
      try { audioContextRef.current.close(); } catch (e) { /* */ }
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      try { mediaRecorderRef.current.stop(); } catch (e) { /* */ }
    }
    analyserRef.current = null;
    audioContextRef.current = null;
    animFrameRef.current = null;
    streamRef.current = null;
    mediaRecorderRef.current = null;
    setAudioLevel(0);
  }, []);

  // --- Streaming LLM + sentence TTS ---
  const getAIResponseStreaming = useCallback(
    async (userText: string, sessionInfo: SessionData) => {
      setAgentState("thinking");
      setAiPartialText("");
      audioQueueRef.current = [];
      isPlayingRef.current = false;

      const userMsg: Message = { role: "user", content: userText, timestamp: Date.now() };
      const updatedMessages = [...messagesRef.current, userMsg];
      setMessages(updatedMessages);

      try {
        const res = await fetch("/api/session/respond-stream", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            systemPrompt: sessionInfo.systemPrompt,
            conversationHistory: updatedMessages.map((m) => ({
              role: m.role,
              content: m.content,
            })),
            userMessage: userText,
            currentTurn: currentTurnRef.current,
            maxTurns: sessionInfo.maxTurns,
          }),
        });

        if (!res.ok) throw new Error("Stream failed");

        const reader = res.body!.getReader();
        const decoder = new TextDecoder();
        let fullText = "";
        let sentenceBuffer = "";
        let isSessionComplete = false;
        let startedSpeaking = false;

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const chunk = decoder.decode(value, { stream: true });
          const lines = chunk.split("\n");

          for (const line of lines) {
            if (!line.startsWith("data: ")) continue;
            const payload = line.slice(6).trim();
            if (payload === "[DONE]") continue;

            try {
              const data = JSON.parse(payload);
              if (data.error) throw new Error(data.error);
              if (data.isSessionComplete) isSessionComplete = true;

              const text = data.text || "";
              fullText += text;
              sentenceBuffer += text;
              setAiPartialText(fullText);

              const sentenceMatch = sentenceBuffer.match(/^([\s\S]*?[.!?])\s*([\s\S]*)/);
              if (sentenceMatch && sentenceMatch[1].trim().length >= 10) {
                const sentence = sentenceMatch[1].trim();
                sentenceBuffer = sentenceMatch[2] || "";

                if (!startedSpeaking) {
                  startedSpeaking = true;
                  setAgentState("speaking");
                }
                speakChunk(sentence, sessionInfo.voiceId);
              }
            } catch (parseErr) {
              // skip parse errors
            }
          }
        }

        if (sentenceBuffer.trim()) {
          if (!startedSpeaking) setAgentState("speaking");
          speakChunk(sentenceBuffer.trim(), sessionInfo.voiceId);
        }

        const aiMsg: Message = { role: "assistant", content: fullText, timestamp: Date.now() };
        setMessages((prev) => [...prev, aiMsg]);
        setCurrentTurn((prev) => prev + 1);
        setAiPartialText("");

        await waitForAudioDone();

        if (isSessionComplete) {
          handleEndSession([...updatedMessages, aiMsg]);
        } else {
          startListening();
        }
      } catch (err) {
        console.error("Streaming error:", err);
        setError("Connection lost. Tap orb to retry.");
        setAgentState("idle");
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [speakChunk, waitForAudioDone]
  );

  // --- Process recorded audio via Mistral ---
  const processAudio = useCallback(
    async (audioBlob: Blob, sessionInfo: SessionData) => {
      setAgentState("thinking");
      setLiveTranscript("");

      try {
        const formData = new FormData();
        formData.append("audio", audioBlob, "recording.webm");
        formData.append("language", sessionInfo.elevenLabsLang || "eng");

        const res = await fetch("/api/transcribe", {
          method: "POST",
          body: formData,
        });

        if (!res.ok) throw new Error("Transcription failed");

        const { transcript } = await res.json();

        if (!transcript.trim() || transcript === "[inaudible]") {
          startListening();
          return;
        }

        setLiveTranscript(transcript);
        await getAIResponseStreaming(transcript, sessionInfo);
      } catch (err) {
        console.error("Process error:", err);
        setError("Something went wrong. Tap to continue.");
        setAgentState("idle");
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [getAIResponseStreaming]
  );

  // --- Start listening (VAD + Web Speech API + MediaRecorder) ---
  // eslint-disable-next-line react-hooks/exhaustive-deps
  function startListening() {
    const sd = sessionDataRef.current;
    if (!sd) return;

    setAgentState("listening");
    setLiveTranscript("");
    finalTranscriptRef.current = "";
    silenceStartRef.current = null;
    chunksRef.current = [];

    navigator.mediaDevices
      .getUserMedia({ audio: true })
      .then((stream) => {
        streamRef.current = stream;

        const audioContext = new AudioContext();
        audioContextRef.current = audioContext;
        const source = audioContext.createMediaStreamSource(stream);
        const analyser = audioContext.createAnalyser();
        analyser.fftSize = 512;
        analyser.smoothingTimeConstant = 0.85;
        source.connect(analyser);
        analyserRef.current = analyser;

        const dataArray = new Float32Array(analyser.fftSize);

        function tick() {
          if (!analyserRef.current) return;
          analyserRef.current.getFloatTimeDomainData(dataArray);

          let sum = 0;
          for (let i = 0; i < dataArray.length; i++) {
            sum += dataArray[i] * dataArray[i];
          }
          const rms = Math.sqrt(sum / dataArray.length);
          setAudioLevel(rms);

          if (rms < SILENCE_THRESHOLD && finalTranscriptRef.current.trim().length > 0) {
            if (!silenceStartRef.current) {
              silenceStartRef.current = Date.now();
            } else if (Date.now() - silenceStartRef.current > SILENCE_DURATION_MS) {
              stopListeningAndProcess();
              return;
            }
          } else {
            silenceStartRef.current = null;
          }

          animFrameRef.current = requestAnimationFrame(tick);
        }
        tick();

        const mr = new MediaRecorder(stream, {
          mimeType: MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
            ? "audio/webm;codecs=opus"
            : "audio/webm",
        });
        mr.ondataavailable = (e) => {
          if (e.data.size > 0) chunksRef.current.push(e.data);
        };
        mr.start(250);
        mediaRecorderRef.current = mr;

        const SpeechRecognition =
          (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
        if (SpeechRecognition) {
          const recognition = new SpeechRecognition();
          recognition.continuous = true;
          recognition.interimResults = true;
          recognition.lang = sd.language || "en-US";

          recognition.onresult = (event: any) => {
            let interim = "";
            let finalText = finalTranscriptRef.current;
            for (let i = event.resultIndex; i < event.results.length; i++) {
              if (event.results[i].isFinal) {
                finalText += event.results[i][0].transcript;
                finalTranscriptRef.current = finalText;
              } else {
                interim += event.results[i][0].transcript;
              }
            }
            setLiveTranscript(finalText + interim);
          };
          recognition.onerror = () => {};
          recognition.onend = () => {};
          recognition.start();
          recognitionRef.current = recognition;
        }
      })
      .catch(() => {
        setError("Microphone access denied.");
        setAgentState("idle");
      });
  }

  // --- Stop listening and process ---
  function stopListeningAndProcess() {
    const sd = sessionDataRef.current;
    if (!sd) return;

    if (recognitionRef.current) {
      try { recognitionRef.current.stop(); } catch (e) { /* */ }
      recognitionRef.current = null;
    }
    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    if (audioContextRef.current) {
      try { audioContextRef.current.close(); } catch (e) { /* */ }
    }
    analyserRef.current = null;
    audioContextRef.current = null;
    animFrameRef.current = null;
    setAudioLevel(0);

    const mr = mediaRecorderRef.current;
    if (mr && mr.state !== "inactive") {
      mr.onstop = () => {
        streamRef.current?.getTracks().forEach((t) => t.stop());
        streamRef.current = null;

        const webTranscript = finalTranscriptRef.current.trim();
        if (webTranscript.length > 2) {
          setAgentState("thinking");
          getAIResponseStreaming(webTranscript, sd);
        } else {
          const audioBlob = new Blob(chunksRef.current, { type: "audio/webm" });
          if (audioBlob.size > 0) {
            processAudio(audioBlob, sd);
          } else {
            startListening();
          }
        }
      };
      mr.stop();
    }
    mediaRecorderRef.current = null;
  }

  // --- End session ---
  async function handleEndSession(finalMessages?: Message[]) {
    const sd = sessionDataRef.current;
    if (!sd) return;

    stopAllAudio();

    const msgs = finalMessages || messagesRef.current;
    if (msgs.length < 2) {
      setError("Need at least one exchange first.");
      return;
    }

    setAgentState("thinking");

    try {
      const evalResponse = await fetch("/api/session/evaluate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationHistory: msgs.map((m) => ({ role: m.role, content: m.content })),
          category: sd.category,
          context: sd.context,
        }),
      });

      if (!evalResponse.ok) throw new Error("Evaluation failed");

      const { scorecard } = await evalResponse.json();

      playEvaluationReadyTone();

      sessionStorage.setItem(
        "kalam-results",
        JSON.stringify({ scorecard, messages: msgs, sessionData: sd })
      );

      router.push(`/session/${sessionId}/results`);
    } catch (evalErr) {
      setError("Evaluation failed. Try again.");
      setAgentState("idle");
    }
  }

  // --- Init ---
  useEffect(() => {
    if (hasInitRef.current) return;
    hasInitRef.current = true;

    const stored = sessionStorage.getItem("kalam-session");
    if (!stored) { router.push("/"); return; }

    const data: SessionData = JSON.parse(stored);
    if (data.sessionId !== sessionId) { router.push("/"); return; }

    setSessionData(data);
    sessionDataRef.current = data;

    // Start session timer
    timerRef.current = setInterval(() => setElapsedSeconds((s) => s + 1), 1000);

    const openingMsg: Message = { role: "assistant", content: data.openingMessage, timestamp: Date.now() };
    setMessages([openingMsg]);
    setCurrentTurn(1);
    setAgentState("speaking");
    playSessionStartChime();

    (async () => {
      await speakText(data.openingMessage, data.voiceId);
      startListening();
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId, router, speakText]);

  // Auto-end when time is up
  useEffect(() => {
    if (!sessionData) return;
    const durationSec = (sessionData.durationMinutes || 3) * 60;
    if (elapsedSeconds >= durationSec && messages.length >= 2 && agentState !== "thinking") {
      handleEndSession();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [elapsedSeconds, sessionData]);

  useEffect(() => {
    return () => {
      stopAllAudio();
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [stopAllAudio]);

  // --- Render ---
  if (!sessionData) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-[#0a0a0b]">
        <div className="flex flex-col items-center gap-4">
          <div className="h-12 w-12 animate-spin rounded-full border-2 border-violet-500 border-t-transparent" />
          <p className="text-sm text-zinc-500">Setting up your session...</p>
        </div>
      </div>
    );
  }

  const durationSec = (sessionData.durationMinutes || 3) * 60;
  const remaining = Math.max(durationSec - elapsedSeconds, 0);
  const progress = Math.min((elapsedSeconds / durationSec) * 100, 100);
  const timerDisplay = `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, "0")}`;
  const isTimeUp = remaining <= 0;
  const orbScale = agentState === "listening"
    ? 1 + Math.min(audioLevel * 8, 0.35)
    : agentState === "speaking"
    ? 1.06
    : 1;

  const stateLabels: Record<AgentState, string> = {
    loading: "Setting up...",
    speaking: `${sessionData.characterName} is speaking`,
    listening: "Listening...",
    thinking: "Thinking...",
    idle: "Tap the orb to speak",
  };

  const displayText = agentState === "listening"
    ? liveTranscript
    : agentState === "thinking" || agentState === "speaking"
    ? aiPartialText || ""
    : "";

  return (
    <div className="fixed inset-0 flex flex-col bg-[#0a0a0b] overflow-hidden select-none">
      {/* Ambient background */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="absolute left-1/2 top-[45%] -translate-x-1/2 -translate-y-1/2 rounded-full blur-[120px] transition-all duration-1000"
          style={{
            width: 500,
            height: 500,
            background:
              agentState === "listening"
                ? "radial-gradient(circle, rgba(139,92,246,0.12) 0%, transparent 70%)"
                : agentState === "speaking"
                ? "radial-gradient(circle, rgba(168,85,247,0.08) 0%, transparent 70%)"
                : agentState === "thinking"
                ? "radial-gradient(circle, rgba(251,191,36,0.06) 0%, transparent 70%)"
                : "radial-gradient(circle, rgba(139,92,246,0.04) 0%, transparent 70%)",
          }}
        />
      </div>

      {/* Top bar */}
      <header className="relative z-10 flex items-center justify-between px-5 py-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-violet-500/20 text-[11px] font-bold text-violet-400">
            {sessionData.characterName[0]}
          </div>
          <div>
            <div className="text-xs font-medium text-zinc-300">{sessionData.characterName}</div>
            <div className="text-[10px] text-zinc-600">{sessionData.characterRole}</div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <span className={`text-[11px] tabular-nums font-mono ${remaining <= 30 ? "text-red-400 animate-pulse" : remaining <= 60 ? "text-amber-400" : "text-zinc-500"}`}>{timerDisplay}</span>
          <div className="flex items-center gap-1.5">
            <div className="h-[3px] w-10 overflow-hidden rounded-full bg-zinc-800/60">
              <div
                className={`h-full rounded-full transition-all duration-700 ${remaining <= 30 ? "bg-red-500/70" : "bg-violet-500/50"}`}
                style={{ width: `${progress}%` }}
              />
            </div>
            <span className="text-[10px] tabular-nums text-zinc-600">
              {Math.min(currentTurn, sessionData.maxTurns)}/{sessionData.maxTurns}
            </span>
          </div>
          <button
            onClick={() => handleEndSession()}
            disabled={messages.length < 2}
            className="rounded-full bg-zinc-800/40 px-3 py-1 text-[10px] font-medium text-zinc-500 transition hover:bg-zinc-700/40 hover:text-zinc-300 disabled:opacity-30"
          >
            End
          </button>
        </div>
      </header>

      {/* Center - The Orb */}
      <main className="relative z-10 flex flex-1 flex-col items-center justify-center pb-8">
        <button
          onClick={() => {
            if (agentState === "listening") stopListeningAndProcess();
            else if (agentState === "idle") startListening();
            else if (agentState === "speaking") {
              stopAllAudio();
              startListening();
            }
          }}
          className="group relative focus:outline-none"
        >
          {/* Outer rings */}
          {agentState === "listening" && (
            <>
              <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full orb-ring-1"
                style={{ width: 320, height: 320 }} />
              <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full orb-ring-2"
                style={{ width: 260, height: 260 }} />
            </>
          )}
          {agentState === "speaking" && (
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full orb-breathe"
              style={{ width: 280, height: 280 }} />
          )}
          {agentState === "thinking" && (
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full orb-spin"
              style={{ width: 240, height: 240 }} />
          )}

          {/* Orb */}
          <div
            className="relative rounded-full transition-transform duration-100"
            style={{ width: 180, height: 180, transform: `scale(${orbScale})` }}
          >
            <div className={`absolute inset-0 rounded-full transition-all duration-500 ${
              agentState === "listening"
                ? "bg-gradient-to-br from-violet-500 via-purple-500 to-fuchsia-500 shadow-[0_0_80px_rgba(139,92,246,0.35)]"
                : agentState === "speaking"
                ? "bg-gradient-to-br from-purple-500 via-violet-400 to-indigo-500 shadow-[0_0_60px_rgba(139,92,246,0.2)]"
                : agentState === "thinking"
                ? "bg-gradient-to-br from-amber-500/90 via-orange-500/90 to-yellow-500/90 shadow-[0_0_50px_rgba(251,191,36,0.15)]"
                : "bg-gradient-to-br from-zinc-700 via-zinc-600 to-zinc-700 shadow-[0_0_30px_rgba(100,100,120,0.1)]"
            }`} />
            <div className="absolute inset-2 rounded-full bg-gradient-to-b from-white/[0.12] to-transparent" />
            <div className="absolute inset-0 rounded-full ring-1 ring-white/[0.08]" />

            {/* Inner icon */}
            <div className="absolute inset-0 flex items-center justify-center">
              {agentState === "thinking" ? (
                <div className="flex gap-1.5">
                  <div className="h-2 w-2 rounded-full bg-white/80 animate-bounce" style={{ animationDelay: "0ms" }} />
                  <div className="h-2 w-2 rounded-full bg-white/80 animate-bounce" style={{ animationDelay: "150ms" }} />
                  <div className="h-2 w-2 rounded-full bg-white/80 animate-bounce" style={{ animationDelay: "300ms" }} />
                </div>
              ) : agentState === "listening" ? (
                <div className="flex items-end gap-[3px]">
                  {[0.3, 0.6, 1, 0.8, 1, 0.8, 1, 0.6, 0.3].map((weight, i) => (
                    <div
                      key={i}
                      className="w-[3px] rounded-full bg-white/90 transition-all duration-75"
                      style={{ height: `${Math.max(6, weight * 12 + audioLevel * 160)}px` }}
                    />
                  ))}
                </div>
              ) : agentState === "speaking" ? (
                <div className="flex items-end gap-[3px]">
                  {[0.4, 0.7, 1, 0.9, 1, 0.9, 1, 0.7, 0.4].map((weight, i) => (
                    <div
                      key={i}
                      className="w-[3px] rounded-full bg-white/80"
                      style={{
                        height: `${10 + weight * 12}px`,
                        animation: `waveBar 1.2s ease-in-out ${i * 0.08}s infinite alternate`,
                      }}
                    />
                  ))}
                </div>
              ) : (
                <svg className="h-9 w-9 text-white/60" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                  <path d="M12 1.5a3.75 3.75 0 0 0-3.75 3.75v7.5a3.75 3.75 0 0 0 7.5 0v-7.5A3.75 3.75 0 0 0 12 1.5z" />
                  <path d="M18.75 10.5v2.25a6.75 6.75 0 0 1-13.5 0V10.5" />
                  <path d="M12 19.5v3M9 22.5h6" strokeLinecap="round" />
                </svg>
              )}
            </div>
          </div>
        </button>

        {/* State label */}
        <div className="mt-8 text-center">
          <p className="text-[13px] font-medium text-zinc-400">{stateLabels[agentState]}</p>
          {agentState === "listening" && (
            <p className="mt-1 text-[11px] text-zinc-600">Auto-sends when you pause</p>
          )}
          {agentState === "speaking" && (
            <button
              onClick={() => { stopAllAudio(); startListening(); }}
              className="mt-2 text-[11px] text-zinc-600 hover:text-zinc-400 transition-colors"
            >
              Tap to interrupt
            </button>
          )}
        </div>
      </main>

      {/* Bottom transcript */}
      <footer className="relative z-10 px-5 pb-6">
        <div className="mx-auto max-w-md">
          {displayText && (
            <div className="mb-3 rounded-2xl bg-zinc-900/50 backdrop-blur-sm border border-zinc-800/20 px-4 py-3">
              <p className={`text-[13px] leading-relaxed ${
                agentState === "listening" ? "text-zinc-300 italic" : "text-zinc-400"
              }`}>
                {displayText.length > 200 ? "..." + displayText.slice(-200) : displayText}
                {(agentState === "listening" || agentState === "thinking") && (
                  <span className="ml-1 inline-block h-3.5 w-[2px] animate-pulse bg-violet-400/70" />
                )}
              </p>
            </div>
          )}

          <div className="flex items-center justify-center gap-3">
            <button
              onClick={() => setShowTranscript(!showTranscript)}
              className="text-[10px] text-zinc-600 hover:text-zinc-400 transition-colors"
            >
              {showTranscript ? "Hide" : "Show"} transcript
            </button>
          </div>

          {showTranscript && (
            <div className="mt-2 max-h-44 overflow-y-auto rounded-xl bg-zinc-900/30 border border-zinc-800/15 p-3 space-y-1.5">
              {messages.map((msg, i) => (
                <div key={i} className="flex gap-2 text-[11px]">
                  <span className={msg.role === "user" ? "font-medium text-violet-400/80" : "font-medium text-zinc-500/80"}>
                    {msg.role === "user" ? "You" : sessionData.characterName}:
                  </span>
                  <span className="text-zinc-500">{msg.content}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="mt-3 text-center">
          <p className="text-[9px] text-zinc-700">Mistral AI &middot; ElevenLabs — Kalam</p>
        </div>
      </footer>

      {/* Error toast */}
      {error && (
        <div className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-full bg-red-950/80 border border-red-800/20 px-4 py-2 backdrop-blur-sm">
          <div className="flex items-center gap-2">
            <p className="text-[11px] text-red-400">{error}</p>
            <button onClick={() => setError(null)} className="text-xs text-red-500">&times;</button>
          </div>
        </div>
      )}
    </div>
  );
}
