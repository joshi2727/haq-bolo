# Haq Bolo — Spec Audit (`AUDIT.md`)

Audit of the existing codebase against the Haq Bolo specification before gap-closing edits.

| # | Spec Requirement | Status | File(s) | Gap / Action Needed |
|---|---|---|---|---|
| 1 | **Voice flow (end-to-end)**: Greeting, mic, live transcript, classify, spoken confirmation (voice + big ✓/✗), <=2 follow-ups, 3 spoken parts (<20s each, short sentences, `speechSynthesis.cancel()`), no listening while speaking, final menu | **Partial** | `js/voice.js`, `js/flow.js`, `js/ui.js` | Core loop works; needs auto-listen on final screen for voice commands and `change language` command handling. |
| 2 | **Live waveform**: Real Web Audio API `AnalyserNode` on mic stream + live transcript | **Partial** | `js/voice.js`, `js/ui.js`, `css/styles.css` | Currently uses CSS keyframe animation (`.waveform.active`); add Web Audio API `AnalyserNode` driving real bar heights (with CSS fallback). |
| 3 | **Failure handling**: Noise/low-confidence retry → cards after 2; 5s silence prompt; "nahi" → retry → cards; out-of-scope → 15100; danger words → "Call 112 now"; denied/unsupported mic → message + text box + cards | **Partial** | `js/flow.js`, `js/classifier.js` | All paths exist; update Panic script/UI to lead immediately with "Call 112 now" / "अभी 112 पर कॉल करें". |
| 4 | **Follow-up questions & duration/amount parsing**: "job or rent?" & "how long?"; parse `"paanch hazaar"`, `"teen mahine"`, `"dedh saal"`, `"two months"` | **Partial** | `js/classifier.js`, `js/flow.js` | Missing `"dedh saal"` (`1.5`) / `"dhai"` / `"saade"` parsing and reflecting parsed duration in the confirmation prompt. |
| 5 | **Languages (8)**: `hi-IN`, `en-IN`, `mr-IN`, `ta-IN`, `te-IN`, `bn-IN`, `kn-IN`, `gu-IN` with native-script chips, missing-voice notice, Hinglish/code-switching, deterministic local scorer + Levenshtein 1–2 | **Partial** | `index.html`, `js/voice.js`, `js/classifier.js`, `js/flow.js`, `data/knowledge.json` | `hi`, `en`, `mr`, `ta`, `te` are Done. **Missing**: Bengali (`bn-IN`), Kannada (`kn-IN`), Gujarati (`gu-IN`), plus script/language auto-detection for mixed input. |
| 6 | **Final screen buttons & voice commands**: Replay, Slow down, Change language, Share on WhatsApp, "Talk to a real person" tap-to-call; voice commands (`repeat/phir se`, `slowly/dheere`, `call`, `share`, `start again/naya`, `change language`) | **Partial** | `js/ui.js`, `js/flow.js` | Missing **Change language** button on final screen, **"Talk to a real person"** CTA text on call button, and `language` command handler. |
| 7 | **Originality features**: "Say it for me" (loud playback + large text), Panic mode (Help button + `help/bachao/madad`), WhatsApp share (`wa.me` text only, no fake voice note) | **Done** | `js/ui.js`, `js/flow.js`, `index.html` | Working cleanly. |
| 8 | **Tone, icons & disclaimer**: Warm, calm, short sentences, `⚖️` rights, `💬` what to say, `📞` next step; "This is legal awareness, not legal advice" once at start and once at end | **Partial** | `js/ui.js`, `js/flow.js` | Icons currently `🛡️ / 🗣️ / ➡️`; update to `⚖️ / 💬 / 📞`. Show legal awareness disclaimer once on Home (start) and once at Answer end. |
| 9 | **Knowledge base**: JSON entry per situation per language (`rights`, `whatToSay`, `nextStep`, `helpline`), `// TODO_VERIFY`, helplines `112, 181, 1930, 1915, 15100, 1098` | **Partial** | `data/knowledge.json` | 25 entries (`hi, en, mr, ta, te`) are Done; add 15 entries for `bn, kn, gu` (total 40 entries). |
| 10 | **Supporting files & Design**: PWA (`manifest.webmanifest`, `service-worker.js` subpath-safe), `?demo=1`, Captions toggle, `README.md`, `DEMO_SCRIPT.md`, `BUILD_LOG.md` (Wispr Flow note), `DESIGN.md` | **Done** | Root + `css/styles.css` | All present and Wise `DESIGN.md` applied with zero gradients; update `README.md` to list all 8 languages. |

---

## Planned Edits (Priority Order)
1. **Voice flow & Final screen (`js/flow.js`, `js/ui.js`)**: Auto-listen on final answer screen for voice commands; add **Change language** button & `"change language"` command; add **"Talk to a real person"** label on call button.
2. **Real Web Audio API waveform (`js/voice.js`, `js/ui.js`)**: Add `AudioContext` + `AnalyserNode` on `getUserMedia` mic stream to drive live `.wave-bar` heights (with clean teardown & CSS fallback).
3. **Failure handling & Follow-ups (`js/classifier.js`, `js/flow.js`)**: Add `"dedh"`, `"dhai"`, `"saade"` duration parsing; reflect parsed duration in confirmation; lead Panic Mode with `"Call 112 now"`.
4. **Add Bengali (`bn-IN`), Kannada (`kn-IN`), Gujarati (`gu-IN`) & Language Detection**: Update `index.html`, `js/voice.js`, `js/classifier.js`, `js/flow.js`, and `data/knowledge.json` (40 verified-placeholder entries).
5. **Tone, icons (`⚖️ / 💬 / 📞`) & disclaimer placement (`js/ui.js`)**: Update answer section icons and show disclaimer once at start & once at end.
6. **Test & Verify**: Run Node unit/flow tests, check `360px` CSS rules, update `README.md` & `BUILD_LOG.md`, and commit.
