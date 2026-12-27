# Dispatched

Dispatched is an audio-only voice-to-distribution studio that turns rough spoken notes (in English or 10 Indian languages) and public GitHub repositories into grounded, platform-native posts, exportable launch cards, calibrated pre-post checks, audio read-aloud previews, and analytics-backed timing recommendations. It runs in guest mode with `localStorage` persistence—no mandatory login or paid social OAuth required.

**Live App:** https://dispatched-i4qz.netlify.app

---

## Why 7 Focused Sarvam APIs Instead of One Chatbot?

Asking a single general-purpose chat model to transcribe audio, write threads, verify claims, translate regional languages, read copy aloud, and parse analytics PDFs forces every step into slow, expensive, poorly calibrated prompts. Dispatched splits the pipeline so each step uses the exact specialized Sarvam model built for that job:

- **Dictate** strips filler words and honors phonetic `sounds_like` hints without flattening how you actually talk.
- **Saaras v4** turns spoken regional Indian-language voice notes straight into clean English source copy.
- **Sarvam 105B** generates platform-native drafts, 3-tweet threads, alternate hooks, codebase breakdowns, and targeted rewrites (`reasoning_effort: "none"` for fast structured JSON).
- **Sarvam Prism** evaluates drafts in ~90 ms with calibrated `noul` probabilities (catching generic phrasing, promo hype, and invented claims independently—no LLM-as-a-judge guessing).
- **Mayura / Sarvam Translate** localizes copy across all 10 supported Indian languages.
- **Bulbul v3** synthesizes natural audio so creators can ear-test pacing and phrasing before posting.
- **Document AI** extracts structured post timestamps and engagement metrics from uploaded analytics screenshots and PDFs.

---

## Architecture

```mermaid
flowchart LR
  subgraph Client["Browser (Next.js App Router, Guest Mode)"]
    S1["1 · Capture\n(Voice · Repo/URL · README · Pics)"]
    S2["2 · Studio\n(Drafts · Previews · Diff · Audio)"]
    S3["3 · Cards\n(1200×675 PNG · 1080×1350 ZIP)"]
    S4["4 · Timing\n(Heatmap · Queue · .ICS)"]
    LS[("localStorage\n+ .json backup")]
  end

  subgraph Server["Next.js API Routes (SARVAM_API_KEY server-only)"]
    A1["/api/dictate"]
    A2["/api/saaras"]
    A3["/api/generate"]
    A4["/api/grade"]
    A5["/api/translate"]
    A6["/api/tts"]
    A7["/api/analytics"]
    AC["/api/context\n(GitHub + SSRF-safe URL)"]
  end

  subgraph Sarvam["Sarvam AI APIs"]
    P1["Dictate"]
    P2["Saaras v4"]
    P3["Sarvam 105B"]
    P4["Sarvam Prism"]
    P5["Mayura / Translate"]
    P6["Bulbul v3"]
    P7["Document AI"]
  end

  S1 --> A1 & A2 & AC
  S2 --> A3 & A4 & A5 & A6
  S4 --> A7
  A1 --> P1
  A2 --> P2
  A3 --> P3
  A4 --> P4
  A5 --> P5
  A6 --> P6
  A7 --> P7
  S1 & S2 & S3 & S4 <--> LS
```

`SARVAM_API_KEY` is read exclusively in server-side modules under `src/lib/sarvam/` and never exposed to the browser.

---

## Core Features (4-Stage Studio)

- **1 · Capture (`Dictate` + `Saaras v4` + GitHub / URL Analyzer):**
  - Record up to 30s in the browser (`MediaRecorder`) or upload `.wav`/`.mp3`/`.webm` clips (includes a built-in sample voice note).
  - Switch between **Dictate** (`Clean` / `Code-mix` / `Romanized` + `Word = misheard` phonetic hints) and **Saaras → EN** for regional Indian-language speech.
  - **Fix Misheard Word:** Click a misheard term to replace it everywhere and save it directly into Dictate's `sounds_like` hints.
  - **Public GitHub Analyzer & URL Fetcher:** Zero-clone extraction of languages, dependencies, file tree, commits, and README excerpts—plus SPA reader fallback, login-wall detection, and a thin-page guard so drafts never fabricate features from a bare page title.
  - **Private Repo Support:** Drop in any local `README.md` or `.txt` summary directly into Capture—zero auth or tokens required.
  - **Screenshots (`Cmd/Ctrl+V`):** Attach up to 6 PNG/JPG/WebP screenshots resized locally for previews and card exports.
- **2 · Studio (`Sarvam 105B` + `Mayura / Translate` + `Bulbul v3` + `Sarvam Prism`):**
  - Platform-native drafts across **X** (single post + 3-tweet thread with live 280-char rings and 1-click split), **Reddit**, **LinkedIn** (with live `...see more` fold at ~210 chars), and **Instagram** (5-slide carousel + caption), pairing your real product photos alongside previews.
  - **Pre-Post Quality Check (`Sarvam Prism`):** 5 calibrated probability checks (**Hook Strength**, **Grounded in Source**, **Topic Alignment**, **Generic / Cliché Risk**, **Promo Tone Risk**) with inline red-pen line highlights and 1-click **Tighten Flagged Issues** (word-level diff, before→after score deltas, and Undo).
  - **10-Language Localization & Audio Ear-Test:** Translate into any of 10 Indian languages and play drafts aloud with optional `.wav` download.
- **3 · Cards (`html-to-image` + `jszip`):** Exact **1200×675 X launch cards** and **1080×1350 carousel slides** across 4 bold poster palettes (`Cocoa Gold`, `Forest Zest`, `Sunburst Pop`, `Berry Print`), clean `object-contain` screenshot framing, dynamic headline sizing, and single PNG or 5-slide `.zip` export.
- **4 · Timing (`Document AI` + Reddit JSON + `papaparse` + `ics`):**
  - 1-click **60-day Sample Dataset**, bundled **Sample X CSV** (`Try sample X CSV`), public **Reddit username JSON**, drag-and-drop **CSV**, and **Document AI** screenshot/PDF parsing.
  - Single-hue **Day × 2-Hour Engagement Heatmaps** per platform (with cold-start defaults), **Smart Queue** with `.ics` calendar reminders, and top-performing topics handed directly into Prism's `Topic Alignment` check.
- **Craft & Convenience:** Calm warm editorial UI (light & dark mode), keyboard shortcuts (`?` cheat sheet, `Cmd/Ctrl+Enter` generate, `1`–`4` stage jump, `Esc` close), **Recent Drafts** history drawer (last 10 saved locally), and **1-click `.json` Workspace Backup** (export & import).

---

## Sarvam AI Integration (7 Products)

| Sarvam Product | Server Module | API Route | Role in Dispatched |
| --- | --- | --- | --- |
| **Dictate** | `src/lib/sarvam/dictate.ts` | `POST /api/dictate` | Cleans raw 30s voice clips with filler removal, code-mix/translit modes, and `sounds_like` hints. |
| **Saaras v4** | `src/lib/sarvam/saaras.ts` | `POST /api/saaras` | Translates spoken regional Indian-language clips directly into English source copy (`mode=translate`). |
| **Sarvam 105B** | `src/lib/sarvam/llm.ts` | `POST /api/generate` | Generates structured platform drafts, 3 alternate hooks, GitHub repo breakdowns, and surgical rewrites. |
| **Sarvam Prism** | `src/lib/sarvam/prism.ts` | `POST /api/grade` | Runs fast 5-check probability scoring and per-line red-pen flagging via `/v2/systemone`. |
| **Mayura / Sarvam Translate** | `src/lib/sarvam/translate.ts` | `POST /api/translate` | Localizes generated drafts into all 10 Indian languages (`mayura:v1` / `sarvam-translate:v1`). |
| **Bulbul v3** | `src/lib/sarvam/tts.ts` | `POST /api/tts` | Synthesizes audio read-aloud previews of English and localized drafts (with `.wav` download). |
| **Document AI** | `src/lib/sarvam/document.ts` | `POST /api/analytics` | Extracts structured post timestamps & engagement metrics from analytics screenshots and PDFs. |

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
npm test          # Unit tests (diffWords, heatmap, language map, sample CSV, backup JSON)
npm run eval:prism  # Live 15-draft Sarvam Prism evaluation (requires SARVAM_API_KEY)
```

---

## Quick Demo Guide

1. **Voice → Drafts:** Open **Capture** → switch to **Upload** → load the bundled sample voice note (`public/samples/sample-voice-note.wav`), or paste a public GitHub URL in **Repo** (or drop a local `README.md` for private repos), then click **Generate Drafts**.
2. **Quality & Localization:** In **Studio**, click **Check draft** (Sarvam Prism), try **Tighten** to see the word-level diff & score delta, switch **Translate** to any of 10 Indian languages, and hit **Listen** (Bulbul v3).
3. **Export Cards:** Open **Cards** to preview `16:9` and `4:5` launch graphics across 4 palettes and download a PNG or 5-slide `.zip`.
4. **Timing Engine:** Open **Timing** and click **Load Sample Dataset** (or **CSV Export → Try sample X CSV**) to populate the Day × 2-Hour heatmaps and export `.ics` reminders.
5. **Shortcuts & Backup:** Press `?` to view keyboard shortcuts, or open **Drafts** in the header to export/import your full workspace as `.json`.

---

## Tech Stack & Folder Structure

- **Framework:** Next.js 15 (App Router), TypeScript
- **Styling & UI:** Tailwind CSS v4, `lucide-react`, `next-themes` (`Instrument Serif`, `Plus Jakarta Sans`, `JetBrains Mono`, `Anton` for exported cards)
- **Utilities & Exports:** `html-to-image`, `jszip`, `papaparse`, `ics`, `zod`

```text
src/
├── app/
│   ├── api/            # 8 split server routes (dictate, saaras, generate, grade, translate, tts, analytics, context)
│   ├── globals.css     # Warm editorial design tokens (light & dark)
│   ├── layout.tsx      # Font loading & theme provider
│   └── page.tsx
├── components/
│   ├── analytics/      # IngestionPanel, EngagementHeatmap, SmartQueue, AnalyticsWorkspace
│   ├── cards/          # CardCanvas, CardStudio
│   ├── grader/         # QualityGrader, ScoreBar
│   ├── layout/         # Header, ThemeToggle, DraftHistoryDrawer, ShortcutsModal
│   ├── studio/         # PromoStudio, TweetThreadEditor, PlatformPreviews, StyleSampleInput
│   ├── ui/             # button, badge, card, input, textarea
│   └── voice/          # VoiceWorkspace, VoiceRecorder, AudioUploader, TranscriptEditor, MediaContextInput
├── lib/
│   ├── analytics/      # csv, heatmap, reddit, sampleData
│   ├── context/        # github, url (SSRF-safe + SPA fallback + login-wall detection)
│   ├── diff/           # words (LCS word-level diff)
│   ├── export/         # cards, calendar
│   ├── sarvam/         # 7 isolated Sarvam API modules + client, languages, prompts
│   └── storage/        # drafts, backup
└── types/dispatched.ts
public/samples/         # sample-voice-note.wav, sample-x-analytics.csv
scripts/eval-prism.mjs  # Reproducible 15-draft Prism evaluation
tests/core.test.ts      # Native Node unit test suite
```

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
