# Haq Bolo (हक़ बोलो) — Voice-First Legal Rights for India

**Speak your problem. Hear your rights. Take action in 60 seconds.**

---

## The Pain Point
Every day, millions of daily-wage labourers, construction and domestic workers, gig/delivery riders, and migrants in India face withheld wages, sudden evictions, police stops, UPI fraud, or harassment. Most cannot navigate dense English legal portals or afford a lawyer, leaving them vulnerable to intimidation on ₹6,000–₹10,000 Android phones over patchy 4G.

## Impact in India
- **Who benefits:** Informal-sector workers (~400M+ across India), domestic workers, gig/delivery drivers, tenants, and families with low-to-moderate literacy.
- **How many & reach:** Zero-install mobile web PWA (~50 KB, works offline after first load), accessible on any Android Chrome device with no login or API cost.
- **How success would be measured:** Completion rate from voice query → confirmed situation → helpline tap or WhatsApp share; repeat usage in low-literacy cohorts; partner NGOs/legal-aid clinics adopting it for field outreach.
- **Main risk & mitigation:** Speech recognition errors in noisy streets or strong regional accents. Mitigated via a deterministic local Hinglish/Indic keyword + Levenshtein scorer, mandatory 1-line confirmation before answering, 1-retry noise prompt, and automatic fallback to large tappable icon cards + typed input.

---

## Features Mapped to Judging Criteria

| Criterion (Weight) | How Haq Bolo Delivers |
|---|---|
| **Voice-first experience (30%)** | Hands-free Web Speech API (`SpeechRecognition` + chunked `speechSynthesis` safe for Android Chrome), live waveform & captions, 1-line confirmation before answering, voice commands (`repeat / phir se`, `slowly / dheere`, `call`, `share`, `start again / naya`). |
| **India relevance (25%)** | 8 languages (`हिन्दी`, `मराठी`, `தமிழ்`, `తెలుగు`, `বাংলা`, `ಕನ್ನಡ`, `ગુજરાતી`, `English`) + Hinglish code-switching (*"malik ne salary hold kar di"*); 5 real-life situations (wages, police, landlord, UPI/consumer fraud, harassment/DV); official Indian helplines (`112`, `181`, `1930`, `1915`, `15100`, `1098`). |
| **Working product (25%)** | Zero-backend static ES-module PWA; deterministic local classifier (no external AI calls); full failure handling (5s silence, noise retry → cards, mic-denied fallback); works offline via Service Worker. |
| **Originality (20%)** | **1. Say It For Me:** Plays a polite, firm statement at full volume with large screen text so the phone speaks for the user. **2. Panic Mode (`112`):** Instant calm 3-line script + huge call button. **3. WhatsApp Share:** One-tap pre-filled `wa.me` summary for family. |

---

## Project Structure

```
HaqBolo/
├── index.html              # Mobile-first shell, Captions, Demo modal, Say-It-For-Me modal
├── css/styles.css          # Editorial high-contrast UI (>=56px tap targets, 360px+ ready)
├── js/
│   ├── voice.js            # Web Speech API (STT + chunked TTS + silence timer)
│   ├── classifier.js       # Local multilingual keyword + Levenshtein (1–2) scorer
│   ├── flow.js             # Conversation state machine & WhatsApp/Panic handlers
│   └── ui.js               # DOM rendering, Demo mode, Captions, PWA registration
├── data/knowledge.json     # Verified-placeholder legal awareness KB (marked // TODO_VERIFY)
├── icons/                  # SVG + PNG PWA icons
├── manifest.webmanifest    # Relative-path PWA manifest
├── service-worker.js       # Offline-first cache for app shell & knowledge base
├── DEMO_SCRIPT.md          # Second-by-second 3-minute recording guide
├── BUILD_LOG.md            # Running build log + Wispr Flow usage note
└── LICENSE                 # MIT License
```

---

## Run Locally

Because microphone access (`SpeechRecognition`) requires a secure context (`localhost` or `HTTPS`), serve the folder with any static server:

```bash
# Option 1: Node
npx serve .

# Option 2: Python 3
python3 -m http.server 8080
```

Then open `http://localhost:3000` (or `http://localhost:3000/?demo=1` to open with the Demo Mode simulator visible, or `?audiocheck=1` to see any missing audio files).

> **Microphone & Secure Context Note:** Browsers allow microphone access (`SpeechRecognition` & Web Audio API) only on `http://localhost` or over `HTTPS`. Judges running locally via Docker should open **`http://localhost:3000`** (not `http://127.0.0.1:3000` or a plain LAN IP).

## Generate the audio
Haq Bolo plays pre-generated natural neural voice MP3s from `/audio/<lang>/<id>.mp3` via `js/audio.js`, falling back cleanly to tuned `speechSynthesis` when offline or when a file is not present.

```bash
# 1. Install edge-tts (no API key needed) and optionally ffmpeg for loudness/padding
pip3 install --user edge-tts
brew install ffmpeg

# 2. Generate Hindi and English first (or all 8 languages)
python3 tools/generate_audio.py --langs hi en mr
python3 tools/generate_audio.py
```

Optional ElevenLabs provider (reads key from environment, never committed):
```bash
export HAQ_BOLO_TTS_PROVIDER=elevenlabs
export ELEVENLABS_API_KEY="your-key-here"
python3 tools/generate_audio.py --langs hi en
```

## Deploy to GitHub Pages (Step-by-Step)

1. Push this repository to a public GitHub repo (e.g. `username/haq-bolo`).
2. Go to **Settings → Pages** in your GitHub repository.
3. Under **Build and deployment**, select **Deploy from a branch**, choose `main` and `/ (root)`, and click **Save**.
4. Wait ~1 minute for GitHub Pages to publish at `https://<username>.github.io/haq-bolo/`.
5. All paths in `index.html`, `manifest.webmanifest`, and `service-worker.js` are relative (`./`), so subpath hosting works out of the box over HTTPS.

## Supported Browsers & Known Limitations

- **Recommended:** Chrome on Android (best `hi-IN` Hinglish recognition and Indic TTS voices) and desktop Chrome/Edge.
- **Limitations:**
  - Firefox and some iOS WebViews do not support `SpeechRecognition`; Haq Bolo automatically displays a friendly notice with typed input and tappable situation cards.
  - Some devices may lack local TTS voices for Marathi, Tamil, or Telugu; Haq Bolo displays a notice and falls back to `hi-IN`/`en-IN` while keeping full native-script text on screen.
  - All knowledge-base entries are marked `// TODO_VERIFY` for final human legal fact-checking before submission.

## Demo Script
See [DEMO_SCRIPT.md](./DEMO_SCRIPT.md) for the complete 3-minute recording walkthrough.

---
*Disclaimer: Haq Bolo provides legal awareness, not legal advice. Your voice is processed by your browser's speech service and is never saved or uploaded by Haq Bolo.*
