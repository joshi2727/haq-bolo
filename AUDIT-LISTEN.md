# Listening & VAD Audit (`AUDIT-LISTEN.md`)

## Where `SpeechRecognition` Is Created and Started
- **`js/voice.js`**:
  - Line 17: `const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition || null;`
  - Lines 252–360 (`VoiceEngine.startListening`): creates `new SpeechRecognition()` and calls `rec.start()`.
  - Lines 407–418 (`VoiceEngine.stopListening`): calls `this.recognition.abort()` and stops the audio meter.
- **`js/flow.js`**:
  - Line 430 (`beginListening`): calls `this.voice.startListening({ lang: this.state.lang })`.
  - Line 591 (`presentAnswer`): calls `this.voice.startListening({ lang: this.state.lang })` on the final screen.

## How It Works Today (Gaps Causing Early Stop & Noise Issues)
1. **Browser-controlled session (`continuous = false`)**:
   - `rec.continuous = false`, `rec.interimResults = true`, `rec.maxAlternatives = 3`.
   - In `onresult`, the first `isFinal` result immediately ends listening (`this.isListening = false` + `onResult(...)`). On Android Chrome, a 1–2 second mid-sentence pause triggers `isFinal` or `onend`, cutting off the user mid-thought.
2. **No restart on `onend`**:
   - `onend` does not restart recognition. If `gotResult` is false, it emits `onError('no-speech')`.
3. **No Android Chrome duplicate-result deduplication**:
   - Continuous mode on Android Chrome can re-emit earlier results; there is currently no per-instance rebuild from index `0` or overlap deduplication when merging into `committed`.
4. **No Web Audio VAD end-of-speech**:
   - `startAudioMeter()` opens a fresh `getUserMedia({ audio: true })` on every listen and tears it down on stop (risking repeated permission prompts), has no `BiquadFilterNode` (300–3400 Hz bandpass), no `fftSize = 1024`, no adaptive noise floor, no hysteresis, and does not drive end-of-speech (`silenceMs`).
5. **No `audio-capture` safeguard, "Noisy place" toggle, or `?debug=1` overlay**:
   - Some Android devices throw `audio-capture` when `getUserMedia` + `SpeechRecognition` run concurrently; there is no automatic fallback to timer-only mode (`?vad=0`) or debug telemetry.
6. **Low-confidence handling**:
   - `flow.js` currently rejects any transcript with `confidence < 0.38` as `'low-confidence'` even if keywords match, instead of letting matching keywords reach the confirmation step.
