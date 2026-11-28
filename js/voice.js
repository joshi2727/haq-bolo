/**
 * voice.js — Web Speech API wrapper for Haq Bolo
 * Handles SpeechRecognition (STT) and speechSynthesis (TTS) safely on Android Chrome.
 */

export const LANG_BCP47 = {
  hi: 'hi-IN',
  en: 'en-IN',
  mr: 'mr-IN',
  ta: 'ta-IN',
  te: 'te-IN',
  bn: 'bn-IN',
  kn: 'kn-IN',
  gu: 'gu-IN',
};

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition || null;

export class VoiceEngine {
  constructor({
    onSpeakStart = () => {},
    onSpeakEnd = () => {},
    onListenStart = () => {},
    onListenEnd = () => {},
    onInterim = () => {},
    onResult = () => {},
    onSilence = () => {},
    onError = () => {},
    onVoiceMissing = () => {},
    onAudioLevel = () => {},
  } = {}) {
    this.cb = {
      onSpeakStart,
      onSpeakEnd,
      onListenStart,
      onListenEnd,
      onInterim,
      onResult,
      onSilence,
      onError,
      onVoiceMissing,
      onAudioLevel,
    };
    this.lang = 'hi';
    this.rate = 0.96;
    this.isSpeaking = false;
    this.isListening = false;
    this.recognition = null;
    this.silenceTimer = null;
    this.speechToken = 0;
    this.voices = [];
    this.lockedVoiceByLang = {};
    this.audioCtx = null;
    this.analyser = null;
    this.micStream = null;
    this.levelRaf = null;

    if ('speechSynthesis' in window) {
      this.loadVoices();
      window.speechSynthesis.addEventListener('voiceschanged', () => this.loadVoices());
    }
  }

  isRecognitionSupported() {
    return Boolean(SpeechRecognition);
  }

  isSynthesisSupported() {
    return 'speechSynthesis' in window;
  }

  loadVoices() {
    if (!this.isSynthesisSupported()) return;
    this.voices = window.speechSynthesis.getVoices() || [];
  }

  async ensureVoicesLoaded() {
    this.loadVoices();
    if (this.voices.length > 0 || !this.isSynthesisSupported()) return;
    await new Promise((resolve) => {
      const timer = setTimeout(resolve, 450);
      window.speechSynthesis.addEventListener(
        'voiceschanged',
        () => {
          clearTimeout(timer);
          this.loadVoices();
          resolve();
        },
        { once: true }
      );
    });
  }

  setLanguage(lang) {
    this.lang = LANG_BCP47[lang] ? lang : 'hi';
  }

  setSlowMode(slow) {
    this.rate = slow ? 0.78 : 0.9;
  }

  scoreVoice(v, bcp, short) {
    const vLang = (v.lang || '').toLowerCase();
    const name = (v.name || '').toLowerCase();
    if (name.includes('compact') || name.includes('espeak')) return -100;

    let score = 0;
    if (vLang === bcp.toLowerCase()) score += 50;
    else if (vLang.startsWith(short)) score += 25;
    else return 0;

    if (name.includes('natural')) score += 20;
    if (name.includes('neural')) score += 18;
    if (name.includes('google')) score += 15;
    if (name.includes('online')) score += 12;
    return score;
  }

  pickVoice(langCode) {
    if (this.lockedVoiceByLang[langCode]) {
      return { voice: this.lockedVoiceByLang[langCode], missing: false };
    }
    if (!this.voices.length) this.loadVoices();
    const bcp = LANG_BCP47[langCode] || 'hi-IN';
    const short = bcp.split('-')[0].toLowerCase();

    const ranked = this.voices
      .map((v) => ({ v, s: this.scoreVoice(v, bcp, short) }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s);

    if (ranked.length > 0) {
      this.lockedVoiceByLang[langCode] = ranked[0].v;
      return { voice: ranked[0].v, missing: false };
    }

    // Fallback to hi-IN then en-IN
    const hiFallback = this.voices.find((v) => v.lang.toLowerCase().startsWith('hi') && !v.name.toLowerCase().includes('espeak'));
    const enFallback = this.voices.find((v) => v.lang.toLowerCase().startsWith('en') && !v.name.toLowerCase().includes('espeak'));
    return {
      voice: hiFallback || enFallback || null,
      missing: this.voices.length > 0,
    };
  }

  /**
   * Split text into short sentences so Android Chrome TTS never truncates or stalls.
   */
  chunkText(text) {
    if (!text) return [];
    const rawParts = String(text)
      .split(/(?<=[।.!?])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);

    const chunks = [];
    for (const part of rawParts) {
      if (part.length <= 140) {
        chunks.push(part);
      } else {
        // Split long sentence on commas or spaces
        const words = part.split(/\s+/);
        let current = '';
        for (const w of words) {
          if ((current + ' ' + w).trim().length > 130) {
            if (current) chunks.push(current.trim());
            current = w;
          } else {
            current = (current + ' ' + w).trim();
          }
        }
        if (current) chunks.push(current.trim());
      }
    }
    return chunks;
  }

  stopSpeaking() {
    this.speechToken += 1;
    if (this.isSynthesisSupported()) {
      window.speechSynthesis.cancel();
    }
    this.isSpeaking = false;
  }

  /**
   * Speak text in short chunks, cancelling prior speech and stopping mic first.
   * Resolves when all chunks finish (or immediately if TTS is unavailable).
   */
  async speak(text, { rate = 0.9, volume = 1.0, lang = this.lang, displayText = null, skipCallbacks = false } = {}) {
    this.stopListening();
    this.stopSpeaking();

    const token = this.speechToken;
    const chunks = this.chunkText(text);
    if (!skipCallbacks) {
      this.cb.onSpeakStart(displayText || text);
    }

    if (!this.isSynthesisSupported() || !chunks.length) {
      if (!skipCallbacks) this.cb.onSpeakEnd();
      return;
    }

    await this.ensureVoicesLoaded();
    const { voice, missing } = this.pickVoice(lang);
    if (missing) {
      this.cb.onVoiceMissing(lang);
    }

    this.isSpeaking = true;

    for (let i = 0; i < chunks.length; i += 1) {
      const chunk = chunks[i];
      if (token !== this.speechToken) break;
      window.speechSynthesis.cancel();
      await new Promise((resolve) => {
        const utter = new SpeechSynthesisUtterance(chunk);
        utter.lang = voice ? voice.lang : LANG_BCP47[lang] || 'hi-IN';
        if (voice) utter.voice = voice;
        utter.rate = rate;
        utter.volume = volume;
        utter.pitch = 1.0;

        let settled = false;
        const done = () => {
          if (settled) return;
          settled = true;
          clearTimeout(safetyTimer);
          resolve();
        };

        const safetyTimer = setTimeout(done, Math.max(4000, chunk.length * 110));
        utter.onend = done;
        utter.onerror = done;

        window.speechSynthesis.speak(utter);
      });
      if (i < chunks.length - 1 && token === this.speechToken) {
        await new Promise((r) => setTimeout(r, 180));
      }
    }

    if (token === this.speechToken) {
      this.isSpeaking = false;
      if (!skipCallbacks) this.cb.onSpeakEnd();
    }
  }

  clearSilenceTimer() {
    if (this.silenceTimer) {
      clearTimeout(this.silenceTimer);
      this.silenceTimer = null;
    }
  }

  startListening({ lang = this.lang } = {}) {
    if (this.isSpeaking) {
      // Never listen while app is speaking so it does not hear itself
      return false;
    }
    if (!this.isRecognitionSupported()) {
      this.cb.onError('unsupported');
      return false;
    }

    this.stopListening();

    const rec = new SpeechRecognition();
    rec.lang = LANG_BCP47[lang] || 'hi-IN';
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 3;

    let gotResult = false;
    let silencePrompted = false;

    this.clearSilenceTimer();
    this.silenceTimer = setTimeout(() => {
      if (!gotResult && this.isListening && !silencePrompted) {
        silencePrompted = true;
        this.cb.onSilence();
      }
    }, 5000);

    rec.onstart = () => {
      this.isListening = true;
      this.startAudioMeter();
      this.cb.onListenStart();
    };

    rec.onresult = (event) => {
      this.clearSilenceTimer();
      let interim = '';
      let finalTranscript = '';
      let bestConfidence = 1.0;

      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const res = event.results[i];
        const alt = res[0];
        if (res.isFinal) {
          finalTranscript += alt.transcript + ' ';
          if (typeof alt.confidence === 'number' && alt.confidence > 0) {
            bestConfidence = alt.confidence;
          }
        } else {
          interim += alt.transcript;
        }
      }

      if (interim.trim()) {
        this.cb.onInterim(interim.trim());
      }

      if (finalTranscript.trim()) {
        gotResult = true;
        this.isListening = false;
        this.cb.onListenEnd();
        this.cb.onResult({
          transcript: finalTranscript.trim(),
          confidence: bestConfidence,
        });
      }
    };

    rec.onerror = (event) => {
      this.clearSilenceTimer();
      this.isListening = false;
      this.cb.onListenEnd();
      const err = event.error || 'unknown';
      if (err === 'not-allowed' || err === 'service-not-allowed') {
        this.cb.onError('permission-denied');
      } else if (err === 'no-speech') {
        this.cb.onError('no-speech');
      } else if (err === 'aborted') {
        // Intentional stop; ignore
      } else {
        this.cb.onError(err);
      }
    };

    rec.onend = () => {
      this.clearSilenceTimer();
      const wasListening = this.isListening;
      this.isListening = false;
      this.cb.onListenEnd();
      if (wasListening && !gotResult) {
        this.cb.onError('no-speech');
      }
    };

    this.recognition = rec;
    try {
      rec.start();
      return true;
    } catch {
      this.isListening = false;
      this.cb.onError('start-failed');
      return false;
    }
  }

  async startAudioMeter() {
    if (!navigator.mediaDevices?.getUserMedia) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    try {
      this.micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      this.audioCtx = new AudioCtx();
      const source = this.audioCtx.createMediaStreamSource(this.micStream);
      this.analyser = this.audioCtx.createAnalyser();
      this.analyser.fftSize = 32;
      source.connect(this.analyser);

      const data = new Uint8Array(this.analyser.frequencyBinCount);
      const tick = () => {
        if (!this.isListening || !this.analyser) return;
        this.analyser.getByteFrequencyData(data);
        const bars = Array.from({ length: 7 }, (_, idx) => {
          const val = data[idx + 1] || 0;
          return Math.min(1, val / 170);
        });
        this.cb.onAudioLevel(bars);
        this.levelRaf = requestAnimationFrame(tick);
      };
      this.levelRaf = requestAnimationFrame(tick);
    } catch {
      // Graceful fallback to CSS animation if getUserMedia is unavailable
    }
  }

  stopAudioMeter() {
    if (this.levelRaf) {
      cancelAnimationFrame(this.levelRaf);
      this.levelRaf = null;
    }
    if (this.micStream) {
      this.micStream.getTracks().forEach((t) => t.stop());
      this.micStream = null;
    }
    if (this.audioCtx) {
      this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
    this.analyser = null;
    this.cb.onAudioLevel(null);
  }

  stopListening() {
    this.clearSilenceTimer();
    this.isListening = false;
    this.stopAudioMeter();
    if (this.recognition) {
      try {
        this.recognition.abort();
      } catch {
        // ignore
      }
      this.recognition = null;
    }
    this.cb.onListenEnd();
  }
}
