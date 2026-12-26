# Dispatched

Dispatched is an audio-only voice-to-distribution workspace that turns rough spoken notes and public GitHub repositories into grounded, platform-native posts and exportable editorial launch cards. It runs in guest mode with `localStorage` persistence—no mandatory login required.

**Live App:** https://dispatched-i4qz.netlify.app

## What's Working

- **Voice Dump (`Sarvam Dictate`):** Record up to 30 seconds in the browser (`MediaRecorder`) or upload `.wav`/`.mp3`/`.webm` clips (plus a built-in sample voice note), with `Clean`, `Code-mix`, and `Romanized` modes, custom vocabulary hints, and raw-vs-cleaned transcript comparison.
- **Screenshots & `Cmd/Ctrl+V` Paste:** Attach up to 6 PNG, JPG, or WebP screenshots via drag-and-drop, file picker, or clipboard paste (resized locally for fast `localStorage` persistence).
- **Website & GitHub Codebase Analyzer:** Paste any public website URL or GitHub repository (`POST /api/context`). For public GitHub repos, Dispatched extracts real languages, dependencies, filtered source file tree, recent commits, README excerpt, and a CORS-safe `og:image` preview—zero cloning required.
- **Promo Studio (`Sarvam 105B`):** Generates grounded drafts across **X** (single post + focused 3-tweet thread with live 280-char rings and 1-click tweet splitting), **Reddit**, **LinkedIn** (with a live `...see more` fold preview at ~210 chars), and **Instagram** (5-slide carousel + caption). Previews automatically pair your actual product screenshots and fetched preview imagery alongside every post.
- **Pre-Post Quality Check (`Sarvam Prism`):** Evaluates drafts via the Decisions API across 5 calibrated probability scores (**Hook Strength**, **Grounded in Source**, **Topic Alignment**, **Generic / Cliché Risk**, and **Promo Tone Risk**), highlights flagged lines inline, and runs a 1-click **Tighten Flagged Issues** loop with a live word-level diff, before→after score deltas, and Undo.
- **Recent Drafts History:** Saves up to 10 recent drafts locally in `localStorage` with instant New / Switch / Delete from the header drawer.
- **Visual Card & Carousel Studio (`html-to-image` + `jszip`):** Renders exact **1200×675 X launch cards** and **1080×1350 carousel slides** across 4 bold poster palettes (`Cocoa Gold`, `Forest Zest`, `Sunburst Pop`, `Berry Print`), automatically cycling your product screenshots and fetched `og:image` across slides. Export single PNGs or a full 5-slide `.zip`.
- **Focused 3-Stage Studio:** Clean color-blocked step-based workspace (`Capture` → `Studio` → `Cards`) with `Anton`, `Plus Jakarta Sans`, and `JetBrains Mono` typography and high-contrast light/dark modes.

## API & Integration

| Component | Module | API Route | Purpose |
| --- | --- | --- | --- |
| **Sarvam Dictate** | `src/lib/sarvam/dictate.ts` | `POST /api/dictate` | Cleans raw spoken clips (`multipart/form-data`) with optional custom vocabulary into polished text and raw transcript. |
| **Sarvam 105B** | `src/lib/sarvam/llm.ts` | `POST /api/generate` | Generates structured drafts, alternate opening hooks, grounded GitHub repo breakdowns, and Prism-guided rewrites. |
| **Sarvam Prism** | `src/lib/sarvam/prism.ts` | `POST /api/grade` | Runs fast 5-check probability scoring and per-line risk flagging via the Decisions API before posting. |
| **GitHub Codebase Analyzer** | `src/lib/context/github.ts` | `POST /api/context` | Extracts languages, dependencies, source tree, recent commits, and README excerpt from public repos. |
| **URL Context Fetcher** | `src/lib/context/url.ts` | `POST /api/context` | Extracts HTML metadata, headings, and a CORS-safe `og:image` Data URL with SSRF safeguards. |

`SARVAM_API_KEY` is read exclusively on the server and never exposed to the browser.

## Tech Stack

- **Framework:** Next.js (App Router), TypeScript
- **Styling & UI:** Tailwind CSS v4, `lucide-react`, `next-themes`
- **Exports & Validation:** `html-to-image`, `jszip`, `zod`

## Local Setup

### Prerequisites
- Node.js 20+
- npm
- A Sarvam AI API key

### Run Locally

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
