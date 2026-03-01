# 🗣️ Kalam — AI Speaking Coach

> Practice any speaking scenario with a realistic AI voice character. Get instant feedback with a detailed scorecard.

**Built for the Mistral AI Worldwide Hackathon 2026** 🏆

![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)
![Mistral](https://img.shields.io/badge/Mistral-Large-orange)
![ElevenLabs](https://img.shields.io/badge/ElevenLabs-Multilingual-blue)
![TypeScript](https://img.shields.io/badge/TypeScript-5-blue?logo=typescript)

---

## What is Kalam?

Kalam is a **real-time AI voice coach** that lets you practice any speaking scenario — job interviews, startup pitches, salary negotiations, public speaking, difficult conversations, or anything custom. You describe your situation, and Kalam generates a realistic AI character who role-plays with you via live voice conversation.

After your session, you get an **instant AI-powered scorecard** with category breakdowns, filler word detection, key moment analysis, and actionable tips.

### Key Features

- 🎙️ **Real-time voice conversations** — No buttons to push. VAD (Voice Activity Detection) auto-detects when you're done speaking
- 🎭 **Dynamic AI characters** — Each session generates a unique character with name, role, and personality tailored to your scenario
- 📊 **Detailed scorecards** — Animated score reveals, skill breakdowns, filler word tracking, key moment highlights, and action items
- ⚡ **Streaming everything** — LLM responses stream sentence-by-sentence to TTS for minimal latency
- 🌍 **10 languages** — English, Spanish, French, German, Portuguese, Hindi, Japanese, Chinese, Arabic, Korean
- 🚀 **Quick-start templates** — One-click scenarios: Google SWE Interview, YC Pitch, Salary Negotiation, TEDx Talk, and more
- 📱 **Mobile responsive** — Full-screen immersive orb UI scales to any device
- 🔊 **Sound design** — Session start chime and evaluation ready tone via Web Audio API
- 📸 **Export scorecard** — Download your results as a PNG image
- ⏱️ **Session timer** — Track your practice duration in real-time

---

## Architecture

```
┌──────────────────────────────────────────────────┐
│                  FRONTEND (Next.js)               │
│                                                    │
│  Landing Page → Session Page → Results Page        │
│  (Scenario      (Real-time     (Animated           │
│   Selection)     Voice Agent)   Scorecard)          │
│                                                    │
│  ┌─────────────────────────────────────────────┐   │
│  │         Real-time Voice Agent                │   │
│  │  • Web Audio API (VAD + Analyser)            │   │
│  │  • Web Speech API (live transcript)          │   │
│  │  • MediaRecorder (audio capture)             │   │
│  │  • Sentence-level streaming TTS playback     │   │
│  └─────────────────────────────────────────────┘   │
└────────────────────┬─────────────────────────────┘
                     │ API Routes
     ┌───────────────┼─────────────────┐
     │               │                 │
     ▼               ▼                 ▼
┌─────────┐   ┌───────────┐   ┌─────────────┐
│ Mistral │   │ ElevenLabs│   │  ElevenLabs │
│  Large  │   │    TTS    │   │     STT     │
│         │   │           │   │             │
│ • Start │   │ multilng  │   │  scribe_v1  │
│ • Stream│   │ v2        │   │  10 langs   │
│ • Eval  │   │ streaming │   │             │
└─────────┘   └───────────┘   └─────────────┘
```

---

## How Mistral AI is Used

Kalam uses **Mistral Large** (`mistral-large-latest`) as the core intelligence engine across 4 API endpoints:

| Endpoint | Mistral Usage | Purpose |
|----------|--------------|---------|
| `/api/session/start` | 2 calls: `chat.complete()` | (1) Generate character opening message with system prompt. (2) Extract character name + role via JSON structured output |
| `/api/session/respond-stream` | 1 call: `chat.stream()` | Real-time streaming conversation. Maintains full context window. Handles session flow + wrap-up logic. `maxTokens=300, temperature=0.7` |
| `/api/session/evaluate` | 1 call: `chat.complete()` with `responseFormat: json_object` | Comprehensive evaluation: overall score, 5 category breakdowns, filler words, key moments with sentiment, actionable tips |
| `/api/session/respond` | 1 call: `chat.complete()` | Non-streaming fallback |

**Total per session: ~4-5 Mistral Large API calls**

### Why Mistral?
- **Streaming support** — `chat.stream()` enables sentence-by-sentence TTS for ultra-low perceived latency
- **JSON structured output** — `responseFormat: json_object` gives reliable scorecard data
- **Character depth** — Mistral Large consistently maintains character persona across multi-turn roleplay
- **Cost efficiency** — Mistral Large delivers GPT-4 class performance at a fraction of the cost

---

## How ElevenLabs is Used

Kalam uses **ElevenLabs for both speech synthesis AND speech recognition**:

| Feature | Model | Details |
|---------|-------|---------|
| **Text-to-Speech** | `eleven_multilingual_v2` | Streaming TTS at 44.1kHz/128kbps. 5 distinct voices per category. `optimize_streaming_latency=2`, `stability=0.55`, `similarity_boost=0.80`, `style=0.15`, `speaker_boost=true` |
| **Speech-to-Text** | `scribe_v1` | High-accuracy transcription in 10 languages. Fallback when Web Speech API doesn't capture text |
| **Voice Diversity** | 5 voice IDs | George (interviews), Sarah (public speaking), Daniel (pitch), Lily (negotiation), Liam (difficult conversations) |

### ElevenLabs Integration Depth
- Streaming TTS responses (audio chunks sent as they're generated)
- Sentence-level chunking for perceived zero-latency playback
- Stage direction stripping (`*chuckles*`, `*pauses*`) before TTS
- Multi-language STT for 10 languages
- Voice personality matched to scenario type

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | Next.js 16.1.6 (App Router, Turbopack) |
| Language | TypeScript 5 |
| Styling | Tailwind CSS v4 |
| AI (LLM) | Mistral Large via `@mistralai/mistralai` |
| AI (TTS) | ElevenLabs `eleven_multilingual_v2` |
| AI (STT) | ElevenLabs `scribe_v1` |
| Voice Input | Web Speech API + MediaRecorder |
| Audio Analysis | Web Audio API (AnalyserNode for VAD) |
| Sound Effects | Web Audio API (OscillatorNode) |
| Export | html2canvas |
| ID Generation | uuid v4 |

---

## Getting Started

### Prerequisites
- Node.js 18+
- Mistral API key — [console.mistral.ai](https://console.mistral.ai)
- ElevenLabs API key — [elevenlabs.io](https://elevenlabs.io)

### Setup

```bash
# Clone the repo
git clone https://github.com/your-username/kalam.git
cd kalam

# Install dependencies
npm install

# Create environment file
cp .env.example .env.local
```

Add your API keys to `.env.local`:

```env
MISTRAL_API_KEY=your_mistral_api_key_here
ELEVENLABS_API_KEY=your_elevenlabs_api_key_here
```

### Run

```bash
# Development
npm run dev

# Production build
npm run build && npm start
```

Open [http://localhost:3000](http://localhost:3000) — select a scenario and start talking!

---

## Project Structure

```
kalam/
├── app/
│   ├── page.tsx                          # Landing page (templates, category select)
│   ├── globals.css                       # Animations, orb effects, mobile styles
│   ├── layout.tsx                        # Root layout
│   ├── api/
│   │   ├── session/
│   │   │   ├── start/route.ts            # Mistral: init session + character
│   │   │   ├── respond-stream/route.ts   # Mistral: streaming conversation
│   │   │   ├── respond/route.ts          # Mistral: non-streaming fallback
│   │   │   └── evaluate/route.ts         # Mistral: structured scorecard
│   │   ├── synthesize/route.ts           # ElevenLabs: streaming TTS
│   │   └── transcribe/route.ts           # ElevenLabs: speech-to-text
│   └── session/
│       └── [id]/
│           ├── page.tsx                  # Real-time voice agent (orb UI)
│           └── results/page.tsx          # Animated scorecard + export
├── lib/
│   ├── types.ts                          # Categories, languages, interfaces
│   ├── prompts.ts                        # Character + evaluation prompts
│   └── sounds.ts                         # Web Audio API sound effects
├── package.json
└── README.md
```

---

## Demo Flow

1. **Landing page** → Choose scenario type or use a quick-start template
2. **Describe situation** → Paste job description, pitch deck summary, etc.
3. **Voice session** → AI character speaks first, then auto-listens with VAD
4. **Real-time conversation** → ~8 turns of natural back-and-forth
5. **Evaluation** → AI analyzes your performance
6. **Scorecard** → Animated score reveal, category breakdowns, filler words, key moments, tips
7. **Export** → Download scorecard as PNG or practice again

---

## License

Built with ❤️ for the Mistral AI Worldwide Hackathon 2026.
