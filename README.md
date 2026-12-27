# Dispatched

Dispatched is an audio-only voice-to-distribution studio for **anything you build, fix, or learn in tech**—project launches, TIL notes, merged PRs, commits, issues, and engineering observations. It turns rough spoken notes (in English or 10 Indian languages) or GitHub links into grounded, platform-native posts, exportable launch cards, calibrated pre-post checks, audio read-aloud previews, cloned-voice playback, and analytics-backed timing recommendations. It runs in guest mode with `localStorage` persistence—no mandatory login or paid social OAuth required.

**Live App:** https://dispatched-i4qz.netlify.app

---

## Why 11 Focused Sarvam APIs Instead of One Chatbot?

Asking a single general-purpose chat model to transcribe speech, interview you, write posts, verify claims, caption screenshots, translate 10 languages, clone your voice, read drafts aloud, parse PDFs, and plan multi-post series forces every step into slow, expensive, poorly calibrated prompts. Dispatched routes each task to the exact Sarvam product built for it:

- **Dictate** cleans 30s spoken English/code-mixed notes with `sounds_like` phonetic hints.
- **Saaras v4** converts spoken Indian-language voice notes straight into English source copy.
- **Sarvam 105B** generates intent-aware platform drafts (`Build / Ship`, `TIL / Learning`, `Merged PR`, `Tech Take`), 3-tweet threads, repo/PR breakdowns, and surgical rewrites.
- **Token Factory** (`gemma4`, `qwen38-27b`, `deepseekv4.1-flash-1017`, `embeddinggemma-2`) adds vision auto-captioning for screenshots, open-weight second opinions, and semantic embedding similarity.
- **Sarvam Prism** grades drafts in ~90 ms with calibrated `noul` probabilities (catching buzzwords, promo hype, and invented claims independently).
- **Mayura / Sarvam Translate** localizes copy across all 10 supported Indian languages.
- **Bulbul v3** synthesizes natural audio previews for ear-checking pacing before publishing.
- **Content Studio** clones your voice from your Capture clip (or a bundled sample) to play drafts back in your own voice.
- **Voice Agents** (`sarvam-105b-conversations` + `Saaras` + `Bulbul`) runs a quick *"Talk it out"* spoken interview that turns messy thoughts into a grounded Idea Sheet.
- **Cowork** (`chat.sarvamclaw.sarvam.ai`) powers a stateful multi-turn Content Strategist agent that plans post series and angles across turns.
- **Document AI** extracts structured post timestamps and engagement metrics from uploaded analytics screenshots and PDFs.

---

## Architecture

```mermaid
flowchart LR
  subgraph Client["Browser (Next.js App Router, Guest Mode)"]
    S1["1 · Capture\n(Build · TIL · PR · Take · Voice Agent)"]
    S2["2 · Studio\n(Drafts · Prism · Alt Models · My Voice · Strategist)"]
    S3["3 · Cards\n(1200×675 PNG · 1080×1350 ZIP)"]
    S4["4 · Timing\n(Heatmap · Queue · .ICS)"]
    LS[("localStorage\n+ .json backup")]
  end

  subgraph Server["Next.js API Routes (SARVAM_API_KEY server-only)"]
    A1["/api/dictate · /api/saaras · /api/voice-agent"]
    A2["/api/generate · /api/grade · /api/token-factory"]
    A3["/api/translate · /api/tts · /api/voice-clone"]
    A4["/api/cowork · /api/analytics"]
    AC["/api/context\n(GitHub Repo/PR/Commit/Issue + URL)"]
  end

  subgraph Sarvam["Sarvam AI (11/11 Products)"]
    P1["Dictate · Saaras v4 · Voice Agents"]
    P2["Sarvam 105B · Prism · Token Factory"]
    P3["Mayura / Translate · Bulbul v3 · Content Studio"]
    P4["Cowork · Document AI"]
  end

  S1 --> A1 & AC
  S2 --> A2 & A3 & A4
  S4 --> A4
  A1 --> P1
  A2 --> P2
  A3 --> P3
  A4 --> P4
  S1 & S2 & S3 & S4 <--> LS
```

`SARVAM_API_KEY` is read exclusively in server-side modules under `src/lib/sarvam/` and never exposed to the browser.

---

## Core Features (4-Stage Studio)

- **1 · Capture (Post Anything in Tech):**
  - Choose **Post Intent**: **Build / Ship**, **TIL / Learning**, **Merged PR**, or **Tech Take** to tailor every draft automatically.
  - Record up to 30s (`MediaRecorder`) or upload `.wav`/`.mp3`/`.webm` clips via **Dictate** or **Saaras → EN**, with **Fix Misheard Word** auto-teaching Dictate's `sounds_like` hints.
  - **Talk It Out (`Voice Agents`):** Tap mic or type through a quick spoken interview (`sarvam-105b-conversations` + `Bulbul`) and compile your answers directly into the Idea Sheet.
  - **GitHub Repo, PR, Commit & Issue Analyzer:** Paste any public repo, `/pull/N`, `/commit/SHA`, or `/issues/N` URL to extract diff stats, changed files, code stack, and README context—plus SPA fallback, login-wall detection, and a drop-in **`README.md` / `.txt` upload** for private repos.
  - **Screenshots (`Cmd/Ctrl+V`) + Vision Auto-Caption:** Paste up to 6 PNG/JPG/WebP screenshots and click the sparkle icon to auto-caption any image via **Token Factory (`gemma4`)**.
- **2 · Studio:**
  - Platform-native drafts for **X** (single post + 3-tweet thread with live 280-char rings & split), **Reddit**, **LinkedIn** (with `...see more` fold at ~210 chars), and **Instagram** (5-slide carousel + caption), paired with real product photos.
  - **Pre-Post Quality Check (`Sarvam Prism`):** 5 calibrated probability checks + red-pen line highlights + 1-click **Tighten** (word-level diff, before→after score deltas, Undo).
  - **Open-Weight Second Opinion (`Token Factory`):** Compare alternate rewrites from `Gemma 4`, `Qwen 38`, or `DeepSeek v4.1` and swap in 1 click.
  - **10 Languages & Dual Audio Modes:** Translate via **Mayura / Sarvam Translate**, preview via **Bulbul v3** (**Listen**), or hear drafts in your cloned voice via **Content Studio** (**My Voice**).
  - **Content Strategist (`Cowork`):** Slide-over stateful Managed Agent to plan 3-day post series, test developer angles, and brainstorm follow-ups.
- **3 · Cards (`html-to-image` + `jszip`):** Exact **1200×675 X launch cards** and **1080×1350 carousel slides** across 4 bold poster palettes with `object-contain` screenshot framing and PNG / 5-slide `.zip` export.
- **4 · Timing (`Document AI` + Reddit JSON + `papaparse` + `ics`):** 1-click **60-day Sample Dataset**, bundled **Sample X CSV**, public **Reddit JSON**, drag-and-drop **CSV**, and **Document AI** screenshot/PDF parsing feeding Day × 2-Hour engagement heatmaps and `.ics` reminders.
- **Craft & Persistence:** Calm warm editorial UI (light & dark mode), keyboard shortcuts (`?`, `Cmd/Ctrl+Enter`, `1`–`4`, `Esc`), **Recent Drafts** history drawer, and **1-click `.json` Workspace Backup**.

---

## Sarvam AI Integration (11/11 Products)

| # | Sarvam Product | Server Module | API Route | Role in Dispatched |
| :-: | --- | --- | --- | --- |
| 1 | **Dictate** | `src/lib/sarvam/dictate.ts` | `POST /api/dictate` | Cleans raw 30s voice clips with filler removal, code-mix/translit modes, and `sounds_like` hints. |
| 2 | **Saaras v4** | `src/lib/sarvam/saaras.ts` | `POST /api/saaras` | Translates spoken regional Indian-language clips directly into English source copy. |
| 3 | **Sarvam 105B** | `src/lib/sarvam/llm.ts` | `POST /api/generate` | Generates intent-aware drafts (`Build`, `TIL`, `PR`, `Take`), 3 hooks, repo/PR breakdowns, and rewrites. |
| 4 | **Token Factory** | `src/lib/sarvam/tokenFactory.ts` | `POST /api/token-factory` | Vision screenshot captions (`gemma4`), alternate drafts (`qwen38-27b`, `deepseekv4.1-flash-1017`), & embeddings (`embeddinggemma-2`). |
| 5 | **Sarvam Prism** | `src/lib/sarvam/prism.ts` | `POST /api/grade` | Runs fast 5-check calibrated probability scoring and per-line red-pen flagging via `/v2/systemone`. |
| 6 | **Mayura / Sarvam Translate** | `src/lib/sarvam/translate.ts` | `POST /api/translate` | Localizes generated drafts into all 10 Indian languages (`mayura:v1` / `sarvam-translate:v1`). |
| 7 | **Bulbul v3** | `src/lib/sarvam/tts.ts` | `POST /api/tts` | Synthesizes natural audio read-aloud previews of English and localized drafts (`.wav` download). |
| 8 | **Content Studio** | `src/lib/sarvam/voiceClone.ts` | `POST /api/voice-clone` | Instant Voice Cloning (`/voices/clone`) so users can hear drafts read back in their own voice. |
| 9 | **Voice Agents** | `src/lib/sarvam/voiceAgent.ts` | `POST /api/voice-agent` | Spoken *"Talk it out"* interviewer (`sarvam-105b-conversations` + `Saaras` + `Bulbul`) compiled into Idea notes. |
| 10 | **Cowork** | `src/lib/sarvam/cowork.ts` | `POST /api/cowork` | Stateful Managed Agent (`chat.sarvamclaw.sarvam.ai`) planning series, angles, and follow-ups across turns. |
| 11 | **Document AI** | `src/lib/sarvam/document.ts` | `POST /api/analytics` | Extracts structured post timestamps & engagement metrics from analytics screenshots and PDFs. |

---

## Supported Indian Languages (10)

Hindi (`hi-IN`) · Tamil (`ta-IN`) · Telugu (`te-IN`) · Kannada (`kn-IN`) · Marathi (`mr-IN`) · Bengali (`bn-IN`) · Gujarati (`gu-IN`) · Malayalam (`ml-IN`) · Punjabi (`pa-IN`) · Odia (`od-IN` on Translate / `or-IN` on Dictate)

---

## What We Measured

We evaluated **15 labeled drafts** across 4 categories live against **Sarvam Prism** (`sarvam-prism` on `POST /v2/systemone`) using `npm run eval:prism` (with the exact same `noul` rubric used by `/api/grade`):

| Draft Group | n | Hook Strength | Generic Risk | Promo Risk | Grounded | Expected Match |
| --- | :---: | :---: | :---: | :---: | :---: | :---: |
| Authentic grounded builder | 4 | 73% | 3% | 4% | 78% | **3/4** |
| Generic buzzword copy | 4 | 10% | 97% | 97% | 7% | **4/4** |
| Promotional Reddit pitch | 4 | 44% | 92% | 97% | 8% | **4/4** |
| Planted ungrounded claims | 3 | 88% | 4% | 50% | 2% | **3/3** |

- **Overall accuracy:** **14/15 (93%)** — the single borderline miss scored `44%` grounded (threshold `> 45%`) on a factual card draft mentioning *"peak posting slots"*.
- **Why the separate Grounded check matters:** calm-sounding drafts with fabricated user counts/pricing still scored **88% Hook Strength** and only **4% Generic Risk**, yet Prism's `grounded_in_source` check caught all 3 at **2% average grounded**.
- **Measured latency:** **92 ms median** (`91 ms` warm median, `677 ms` p95 across all 15 live calls).

Reproduce locally:

```bash
npm test            # Unit tests (diffWords, heatmap, language map, sample CSV, backup JSON, GitHub PR/commit parser, WAV trimmer)
npm run eval:prism  # Live 15-draft Sarvam Prism evaluation (requires SARVAM_API_KEY)
```

---

## Quick Demo Guide

1. **Pick Intent & Capture:** Select **Build / Ship**, **TIL / Learning**, **Merged PR**, or **Tech Take** → load the sample voice note (`public/samples/sample-voice-note.wav`), click **Talk it out** (**Voice Agents**), or paste a public GitHub repo/PR/commit URL (or upload a private `README.md`).
2. **Screenshots & Auto-Caption:** Paste (`Cmd/Ctrl+V`) a screenshot in **Pics** and click the sparkle button (**Token Factory `gemma4`**).
3. **Studio:** Click **Generate Drafts** → test **Check draft** (**Prism**), **Tighten** (word diff), **Alt** (**Token Factory** open-weight second opinion), **Translate** (10 languages), **Listen** (**Bulbul**), **My Voice** (**Content Studio** voice clone), and **Strategist** (**Cowork**).
4. **Cards & Timing:** Export `16:9` / `4:5` cards in **Cards**, then open **Timing** and click **Load Sample Dataset** (or **Try sample X CSV**) to inspect the heatmaps and `.ics` reminders.
5. **Shortcuts & Backup:** Press `?` for shortcuts, or open **Drafts** to export/import your workspace as `.json`.

---

## Local Setup

```bash
git clone https://github.com/krxsh007/dispatched.git
cd dispatched
npm install
cp .env.example .env.local
```

Set your key in `.env.local`:

```env
SARVAM_API_KEY=your_sarvam_api_key_here
```

Run locally:

```bash
npm run dev
```

Open `http://localhost:3000`.
