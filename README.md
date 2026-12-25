# Dispatched

Dispatched is an audio-only voice-to-distribution workspace that turns rough spoken notes into clean, ready-to-publish writing while preserving your natural phrasing. It runs in guest mode with `localStorage` persistence—no mandatory login required.

## What's Working

- **Browser Voice Recorder:** Record up to 30 seconds directly with the native `MediaRecorder` API, live audio level bars, playback preview, and automatic stop.
- **Audio File Upload Fallback:** Drag-and-drop or browse `.wav`, `.mp3`, `.webm`, `.m4a`, `.ogg`, `.aac`, or `.flac` clips (up to 15 MB), plus a built-in **Use sample voice note** button for quick testing.
- **Sarvam Dictate Cleanup:** Removes filler words and pauses via `POST /api/dictate`, supporting `Clean`, `Code-mix`, and `Romanized` output modes with a collapsible raw-vs-cleaned transcript comparison.
- **Guest Mode Persistence:** Cleaned ideas and metadata autosave locally in `localStorage`.
- **Minimal Dark / Light UI:** Clean typography with dark mode default, system preference support, and a light/dark/system toggle.

## Sarvam AI Integration

| Product | Module | API Route | Purpose |
| --- | --- | --- | --- |
| **Sarvam Dictate** | `src/lib/sarvam/dictate.ts` | `POST /api/dictate` | Cleans raw spoken clips (`multipart/form-data`) into polished text while returning the raw transcript and detected language code. |

`SARVAM_API_KEY` is read exclusively on the server and never exposed to the browser.

## Tech Stack

- **Framework:** Next.js (App Router), TypeScript
- **Styling & UI:** Tailwind CSS v4, `lucide-react`, `next-themes`
- **Validation:** `zod`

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
