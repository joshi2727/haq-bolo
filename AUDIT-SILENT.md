# Haq Bolo — Silent / Voice-In Text-Out Audit (`AUDIT-SILENT.md`)

## 1. Every Place Producing Sound Output Today

| Item | File(s) & Line(s) | Current Behaviour |
|---|---|---|
| **`speechSynthesis` calls & TTS voice selection** | `js/voice.js:58–89, 179–245` | `window.speechSynthesis.getVoices()`, `voiceschanged` listener, `pickVoice()`, `speak()` chunked TTS fallback, `onVoiceMissing` notice. |
| **Audio playback engine (`AudioPlayer` & `new Audio()`)** | `js/audio.js:1–233`, `js/ui.js:6, 125` | `new Audio()`, `./audio/manifest.json` fetch, `unlock()`, `preload()`, `speak()`, `speakSequence()`, `?audiocheck=1` (`js/ui.js:595`). |
| **Greeting on start & language switch** | `js/flow.js:468, 486` | `this.speakId('ui.greet')` plays audio when tapping mic or switching language on Home. |
| **Spoken confirmation & clarifying question** | `js/flow.js:654, 708` | `this.voice.speak(q)` on `clarify`, `this.speakId(audioId)` on `confirm`. |
| **Spoken follow-up, silence, noise, retry, out-of-scope prompts** | `js/flow.js:627, 635, 682, 687, 695, 725, 729` | Calls `this.speakId(...)` for `ui.followup.1/2`, `ui.outofscope`, `ui.noise`, `ui.cards`, `ui.silence`, `ui.retry`. |
| **Spoken answer parts & focused fields** | `js/flow.js:791, 808, 818` | Calls `speakId(rightsId)` on answer load and `speakId` / `voice.speak` on follow-up fields; `js/ui.js:471–475` has per-card `🔊` buttons. |
| **Spoken panic script** | `js/flow.js:855` | `this.speakId('ui.panic')` speaks the 3-line emergency script. |
| **Soft-voice spoken prompt** | `js/ui.js:178` | `voice.speak(msg)` speaks *"Please speak a little closer to the phone"*. |
| **"Say it for me" TTS playback** | `js/ui.js:543–563`, `index.html:95` | `openSayItModal()` and `#sayItReplayBtn` play `audio.speak` / `voice.speak`. |
| **Replay & Slow Down buttons** | `index.html`, `js/ui.js:451–452, 476–477`, `js/flow.js:37–38, 825–834` | `#repeatBtn` and `#slowBtn` buttons + `repeat` / `slow` voice commands. |
| **Captions toggle & Stop button** | `index.html:26, 57`, `js/ui.js:55, 570–574` | `#captionsToggleBtn` and `#stopAudioBtn` (only needed when app spoke). |
| **`/audio` precache, Docker copy & SW runtime cache** | `Dockerfile:11`, `service-worker.js:7, 44–45` | `COPY audio/` in Docker (`13.60 MB`), `haq-bolo-audio-v3` runtime cache, `js/audio.js` & `data/strings.json` in `ASSETS`. |
| **Docs claiming spoken replies / pre-generated audio** | `README.md`, `DEMO_SCRIPT.md`, `BUILD_LOG.md` | References to `edge-tts`, natural MP3 voices, Replay/Slow down, and spoken replies. |

---

## 2. Planned Removals & Changes (Steps 2–6)
- **Step 2 (Remove spoken output):**
  - Delete `js/audio.js`, remove `speechSynthesis` / TTS / `voiceschanged` / `voiceMissingNotice` from `js/voice.js`, remove `speakId` / `audio` / `repeat` / `slow` from `js/flow.js` and `js/ui.js`.
  - Remove `#captionsToggleBtn`, `#stopAudioBtn`, `#sayItReplayBtn` from `index.html` and `js/ui.js` (keep **Say it for me** strictly as a silent full-screen large-type display).
  - Remove `COPY audio/` from `Dockerfile` and `/audio/` caching + `js/audio.js` from `service-worker.js` (keep `tools/generate_audio.py` only if harmless, or note it's unused).
  - Verify zero occurrences of `speechSynthesis` or `new Audio` anywhere in `index.html` and `js/`.
- **Step 3 (Keep listening, immediate & visual):**
  - Keep `js/listener.js` (continuous `SpeechRecognition`, 8 languages, VAD, "Noisy place" toggle, `?debug=1`), remove any TTS-overlap delay (`300ms` wait in `beginListening()`).
  - Show clear orb/status labels: `"Listening"`, `"Understanding"`, `"Done"`, live transcript, `"Take your time. Tap when done."`, and on-screen 5s silence message while continuing to listen.
- **Step 4 (Short, clean flow):**
  - Strong clear topic match skips confirmation straight to answer with a `"Not what you meant?"` link; weak/uncertain match shows 1-line confirmation with `✓` / `✗` + `"Say yes or no, or tap"`.
  - Clean answer cards (`You asked about…`, `⚖️ Your rights`, `💬 What to say`, `📞 What to do next` + tap-to-call, `📄 Documents`, `💰 Cost`) + bottom actions (`Ask another question`, `Share on WhatsApp`, `Change language`) + single small disclaimer under answer.
- **Step 5 & 6 (Speed, Tests, Docs):**
  - Bump `service-worker.js` cache version, measure page weight before vs after, run `node tests/run.js`, test `?demo=1` & typed flows, and update `README.md`, `DEMO_SCRIPT.md`, `BUILD_LOG.md` to "voice in, text out" (without pushing to GitHub).
