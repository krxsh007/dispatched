# Dispatched

Dispatched is an audio-only voice-to-distribution studio that turns rough spoken notes (in English or 10 Indian languages) and public GitHub repositories into grounded, platform-native posts, exportable launch cards, pre-post quality checks, audio read-aloud previews, and analytics-backed timing recommendations. It runs in guest mode with `localStorage` persistence—no mandatory login required.

**Live App:** https://dispatched-i4qz.netlify.app

## What's Working (4-Stage Studio)

- **1 · Capture (`Sarvam Dictate` + `Saaras v4` + GitHub Analyzer):**
  - Record up to 30 seconds in the browser (`MediaRecorder`) or upload `.wav`/`.mp3`/`.webm` clips (plus a built-in sample voice note).
  - Switch between **Dictate** (filler removal, `Clean` / `Code-mix` / `Romanized`, custom vocabulary with `Word = misheard` phonetic hints) and **Saaras → EN** (speak in any of 10 Indian languages and get clean English source copy).
  - **Fix Misheard Word:** Replace a misheard term everywhere in your transcript and auto-save it to Dictate's `sounds_like` hints.
  - **Screenshots (`Cmd/Ctrl+V` Paste):** Attach up to 6 PNG/JPG/WebP screenshots resized locally for fast persistence.
  - **Website & GitHub Codebase Analyzer:** Zero-clone extraction of languages, dependencies, filtered source file tree, recent commits, README excerpt, and CORS-safe `og:image` preview.
- **2 · Promo Studio (`Sarvam 105B` + `Mayura / Sarvam Translate` + `Bulbul v3` + `Sarvam Prism`):**
  - Grounded drafts across **X** (single post + focused 3-tweet thread with live 280-char rings & 1-click tweet split), **Reddit**, **LinkedIn** (live `...see more` fold preview at ~210 chars), and **Instagram** (5-slide carousel + caption), pairing your actual product photos alongside every post.
  - **Multilingual Localization (`Mayura / Sarvam Translate`):** 1-click translation into **10 Indian languages** with Copy and Listen controls.
  - **Audio Ear-Test (`Bulbul v3`):** Listen to any draft (English or localized) read aloud directly in the browser, with optional `.wav` download.
  - **Pre-Post Quality Check (`Sarvam Prism`):** 5 calibrated probability checks (**Hook Strength**, **Grounded in Source**, **Topic Alignment**, **Generic / Cliché Risk**, **Promo Tone Risk**) + red-pen line highlights + 1-click **Tighten Flagged Issues** with a live word-level diff, before→after score deltas, and Undo.
- **3 · Visual Cards (`html-to-image` + `jszip`):** Exact **1200×675 X launch cards** and **1080×1350 carousel slides** across 4 bold poster palettes (`Cocoa Gold`, `Forest Zest`, `Sunburst Pop`, `Berry Print`), auto-cycling your product screenshots across slides. Export single PNGs or a 5-slide `.zip`.
- **4 · Timing Engine (`Sarvam Document AI` + Reddit JSON + `papaparse` + `ics`):**
  - 1-click **60-day Sample Dataset**, public **Reddit username JSON**, drag-and-drop **X/LinkedIn CSV**, and **Instagram/any screenshot or PDF parsing via Sarvam Document AI**.
  - Interactive **Day × 2-Hour Engagement Heatmaps** per platform (with cold-start defaults), **Smart Queue** with `.ics` calendar reminders, and automatic hand-off of top-performing topics into **Sarvam Prism's** `Topic Alignment` check.
- **Recent Drafts History:** Saves up to 10 recent drafts locally with instant New / Switch / Delete.

## Supported Indian Languages (10)

Hindi (`hi-IN`) · Tamil (`ta-IN`) · Telugu (`te-IN`) · Kannada (`kn-IN`) · Marathi (`mr-IN`) · Bengali (`bn-IN`) · Gujarati (`gu-IN`) · Malayalam (`ml-IN`) · Punjabi (`pa-IN`) · Odia (`od-IN` / `or-IN`)

## Sarvam AI Integration (7 Products)

| Sarvam Product | Server Module | API Route | Role in Dispatched |
| --- | --- | --- | --- |
| **Dictate** | `src/lib/sarvam/dictate.ts` | `POST /api/dictate` | Cleans raw 30s voice clips with filler removal, code-mix/translit modes, and `sounds_like` vocabulary hints. |
| **Saaras v4** | `src/lib/sarvam/saaras.ts` | `POST /api/saaras` | Translates spoken regional Indian-language clips directly into English source copy (`mode=translate`). |
| **Sarvam 105B** | `src/lib/sarvam/llm.ts` | `POST /api/generate` | Generates structured platform drafts, 3 alternate hooks, GitHub repo breakdowns, and surgical Prism rewrites. |
| **Sarvam Prism** | `src/lib/sarvam/prism.ts` | `POST /api/grade` | Runs fast 5-check probability scoring and per-line red-pen flagging via the Decisions API. |
| **Mayura / Sarvam Translate** | `src/lib/sarvam/translate.ts` | `POST /api/translate` | Localizes generated drafts into all 10 Indian languages (using `mayura:v1` / `sarvam-translate:v1`). |
| **Bulbul v3** | `src/lib/sarvam/tts.ts` | `POST /api/tts` | Synthesizes audio read-aloud previews of English and localized drafts (with `.wav` download). |
| **Document AI** | `src/lib/sarvam/document.ts` | `POST /api/analytics` | Extracts structured post timestamps & engagement metrics from analytics screenshots and PDFs. |

Additional non-Sarvam server helpers: `src/lib/context/github.ts` (zero-clone public GitHub analyzer), `src/lib/context/url.ts` (SSRF-safe metadata/`og:image` fetcher), and `src/lib/analytics/reddit.ts` (public Reddit JSON fetcher).

`SARVAM_API_KEY` is strictly isolated on the server and never exposed to the browser.

## Tech Stack

- **Framework:** Next.js 15 (App Router), TypeScript
- **Styling & UI:** Tailwind CSS v4, `lucide-react`, `next-themes` (`Anton`, `Plus Jakarta Sans`, `JetBrains Mono`)
- **Utilities & Exports:** `html-to-image`, `jszip`, `papaparse`, `ics`, `zod`

## Local Setup

```bash
git clone https://github.com/krxsh007/dispatched.git
cd dispatched
npm install
cp .env.example .env.local
```

Add your API key to `.env.local`:

```env
SARVAM_API_KEY=your_sarvam_api_key_here
```

Start the development server:

```bash
npm run dev
```

Open `http://localhost:3000`.
