# Haq Bolo — Build Log (`BUILD_LOG.md`)

## Wispr Flow Note
> **[TO BE FILLED BY AUTHOR BEFORE SUBMISSION]**
> Describe honestly how you used **Wispr Flow** (voice dictation) during this build—for example, dictating prompts, bug reports, Hinglish test phrases, or README/documentation edits.

---

## Build Timeline

### Step 1 — Core Voice Loop (Unpaid Wages, Hindi & English)
- Initialized repository, `.gitignore`, MIT `LICENSE`, and `DESIGN.md` reference.
- Built mobile-first `index.html` and `css/styles.css` with `>=56px` tap targets, pastel voice orb, live waveform, and `360px` responsiveness.
- Implemented `js/voice.js` with Web Speech API (`SpeechRecognition` + short-sentence chunked `speechSynthesis` with `cancel()` and no self-listening overlap).
- Implemented `js/classifier.js` with local keyword + Levenshtein (1–2) scoring, Hindi/English number & duration parsing, and confirmation/command parsing.
- Implemented `js/flow.js` and `js/ui.js` for the end-to-end Unpaid Wages flow.

### Step 2 — Remaining 4 Situations & Failure Handling
- Added `police`, `landlord`, `fraud`, and `harassment` entries to `data/knowledge.json` (each marked `// TODO_VERIFY`).
- Expanded `js/classifier.js` with Devanagari, Roman Hinglish, and English keywords for all 5 situations and tuned danger-word detection.
- Verified 5s silence prompt, noise/low-confidence retry → tappable situation cards, rejected confirmation → retry → cards, out-of-scope → `15100`, and mic-denied/unsupported fallback.

### Step 3 — Originality Features
- Verified **Say It For Me** modal (full-volume `speechSynthesis` + large 24px statement).
- Verified **Panic Mode** (`112` call button + calm 3-line spoken script).
- Verified **Share on WhatsApp** (`wa.me` pre-filled 3-part summary) and added secondary tap-to-call helplines (`1915`, `1098`).

### Step 4 — Demo Mode, Captions & Documentation
- Added `?demo=1` / long-press logo Demo Mode panel (hideable, with all 5 phrases + noise simulation).
- Added live **Captions** toggle and speaker indicator.
- Authored `README.md`, `DEMO_SCRIPT.md`, and `BUILD_LOG.md`.

### Step 5 — Marathi, Tamil, Telugu & PWA
- *(Completed in Step 5)*

### Step 6 — Browser Testing, Fixes & Deployment
- *(Completed in Step 6)*
