# Haq Bolo (हक़ बोलो)

Voice-first legal rights companion for India — speak your problem in Hindi, Hinglish, or regional languages and hear your rights in plain speech.

---

## Run it

```bash
docker compose up --build
```

Then open **`http://localhost:3000`** in Chrome.

> **Microphone & Secure Context Note:** Browsers allow microphone access (`SpeechRecognition` & Web Audio API) only on `http://localhost` or over `HTTPS`. Open **`http://localhost:3000`** (not `http://127.0.0.1:3000` or a plain LAN IP).

### No keys needed
The running app requires **no `.env` file, no API keys, no database, and no external AI calls**. Everything runs locally in the browser (`nginx:alpine` serving static HTML/CSS/JS/JSON/MP3s). Optional `.env.example` exists only if you choose to regenerate audio using a paid TTS provider in `tools/generate_audio.py`.

---

## Demo Mode & Dev Helpers
- **Demo Mode (`http://localhost:3000/?demo=1`):** Opens a hideable simulator panel with sample Hinglish phrases across all 5 situations plus a noise/failure case—works even without a microphone. (Also toggled by long-pressing the **Haq Bolo** logo.)
- **Audio Check (`?audiocheck=1`):** Lists any string ID missing a pre-generated MP3.
- **VAD Debug (`?debug=1`):** Shows live RMS, adaptive noise floor, speech state, silence ms, and restarts.

---

## The Pain Point
Every day, millions of daily-wage labourers, construction and domestic workers, delivery/gig riders, and migrants in India face withheld wages, sudden evictions, police stops, UPI fraud, or harassment. Most cannot navigate dense English legal portals or afford a lawyer, leaving them vulnerable on ₹6,000–₹10,000 Android phones over patchy 4G.

## Impact in India
- **Who benefits:** Informal-sector workers, domestic workers, gig/delivery drivers, tenants, and families with low-to-moderate literacy.
- **Reach:** Zero-install, offline-capable PWA (~1.5–2.0 MB per language), running on Android Chrome with no login or per-query API cost.
- **How success would be measured:** Completion rate from voice query → confirmed situation/topic → helpline tap (`112`, `181`, `1930`, `1915`, `15100`, `1098`) or WhatsApp share.
- **Main risk & mitigation:** Speech recognition errors in noisy streets or strong regional accents. Mitigated via Web Audio bandpass VAD (`300–3400 Hz`) with adaptive noise floor, a **"Noisy place"** toggle, deterministic local keyword + Levenshtein scoring, mandatory 1-line confirmation before answering, and automatic fallback to tappable situation cards + typed input.

---

## Features Mapped to Judging Criteria

| Criterion (Weight) | How Haq Bolo Delivers |
|---|---|
| **Voice-first experience (30%)** | Pre-generated neural voice MP3s (`hi-IN-SwaraNeural`, `en-IN-NeerjaNeural`, etc.) with tuned `speechSynthesis` fallback; continuous `SpeechRecognition` with Web Audio VAD so 3s mid-sentence pauses never cut off; speaks **Your Rights** first and answers **What to Say / Next Step / Documents / Cost** on demand. |
| **India relevance (25%)** | 8 languages (`हिन्दी`, `मराठी`, `தமிழ்`, `తెలుగు`, `বাংলা`, `ಕನ್ನಡ`, `ગુજરાતી`, `English`) + Hinglish code-switching; 28 specific topics across 5 real-life situations; official Indian helplines (`112`, `181`, `1930`, `1915`, `15100`, `1098`). |
| **Working product (25%)** | One-command `docker compose up --build` on port `3000`; zero keys/secrets; offline PWA via Service Worker; `42/42` phrase tests & `9/9` multi-turn session tests passing (`node tests/run.js`). |
| **Originality (20%)** | **1. Say It For Me:** Plays the firm, polite statement at full volume with large screen text. **2. Panic Mode (`112`):** Instant calm 3-line script + huge call button. **3. WhatsApp Share:** One-tap pre-filled `wa.me` summary for family. |

---

## Supported Browsers
- **Recommended:** Chrome on Android (best `hi-IN` Hinglish speech recognition) and desktop Chrome / Edge.
- **Fallback:** Firefox, Safari, or denied-mic environments automatically show a friendly notice with typed input and tappable situation cards.

## Live Link
- **Live URL:** `https://haq-bolo.vercel.app` *(update with your deployed Vercel / Netlify URL)*

## Known Limitations
- **Topic-level granularity:** All **28 specific sub-topics** are complete in **Hindi (`hi`), English (`en`), and Marathi (`mr`)**. **Tamil (`ta`), Telugu (`te`), Bengali (`bn`), Kannada (`kn`), and Gujarati (`gu`)** are complete for all **5 general situations** (including pre-generated neural MP3s) and fall back to their general situation entry for sub-topics.
- **Fact verification:** All entries in `data/topics.json` and `data/knowledge.json` are marked `// TODO_VERIFY` for final human legal review before submission.
- **Android mic & TTS:** Web Speech API continuous restarts and non-Hindi recognition should be verified on a physical Android Chrome device over HTTPS.

## How I used Wispr Flow to build this
I used **Wispr Flow** (voice dictation) throughout this build, speaking instead of typing. A voice-first product felt like the right one to build by voice.

- **Prompting:** I dictated my prompts to the AI app builder (Antigravity), from the first build prompt through to the later ones.
- **Changes and fixes:** When I tested the app and found something wrong or wanted something changed, I described it out loud with Wispr Flow and sent that as the next prompt.
- **Everything else:** I also used it for the other writing and instructions around the project.

Speaking let me explain problems quickly and in my own natural words, including mixed Hindi and English, which is how the people Haq Bolo is for really talk. More detail is in [`BUILD_LOG.md`](BUILD_LOG.md).

---
*Disclaimer: Haq Bolo provides legal awareness, not legal advice. Your voice is processed by your browser's speech service and is never saved or uploaded.*