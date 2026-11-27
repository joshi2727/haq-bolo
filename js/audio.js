/**
 * audio.js — Natural pre-generated audio player with tuned speechSynthesis fallback.
 * Single HTMLAudioElement reused across utterances, unlocked on first user gesture.
 */

export class AudioPlayer {
  constructor({
    strings,
    voiceFallback,
    onSpeakStart = () => {},
    onSpeakEnd = () => {},
  }) {
    this.strings = strings;
    this.voice = voiceFallback;
    this.cb = { onSpeakStart, onSpeakEnd };

    this.manifest = null;
    this.audio = new Audio();
    this.audio.preload = 'auto';
    this.unlocked = false;
    this.playToken = 0;
    this.seqToken = 0;
    this.rate = 1.0;
    this.preloadCache = new Map();
  }

  async loadManifest() {
    if (this.manifest !== null) return this.manifest;
    try {
      const res = await fetch('./audio/manifest.json');
      if (res.ok) {
        this.manifest = await res.json();
      } else {
        this.manifest = {};
      }
    } catch {
      this.manifest = {};
    }
    return this.manifest;
  }

  /**
   * Unlock mobile audio playback on first user tap.
   */
  unlock() {
    if (this.unlocked) return;
    this.unlocked = true;
    try {
      // Silent 1-frame WAV data URI to unlock HTMLAudioElement on iOS/Android
      this.audio.src = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';
      const p = this.audio.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          this.audio.pause();
          this.audio.currentTime = 0;
        }).catch(() => {});
      }
    } catch {
      // Non-fatal
    }
  }

  setSlowMode(slow) {
    this.rate = slow ? 0.85 : 1.0;
  }

  lookupString(id, lang) {
    const uiEntry = this.strings?.ui?.[lang]?.[id] || this.strings?.ui?.hi?.[id];
    if (uiEntry) return uiEntry;

    const [sit] = String(id).split('.');
    const sitEntry = this.strings?.situations?.[sit]?.[lang]?.strings?.[id]
      || this.strings?.situations?.[sit]?.hi?.strings?.[id];
    return sitEntry || null;
  }

  getAudioUrl(id, lang) {
    const entry = this.manifest?.[lang]?.[id];
    if (entry?.file) return entry.file;
    return null;
  }

  /**
   * Preload next likely audio files in background for zero-gap playback.
   */
  async preload(ids, lang) {
    await this.loadManifest();
    for (const id of ids) {
      const url = this.getAudioUrl(id, lang);
      if (!url || this.preloadCache.has(url)) continue;
      const link = document.createElement('link');
      link.rel = 'prefetch';
      link.as = 'audio';
      link.href = url;
      document.head.appendChild(link);
      this.preloadCache.set(url, true);
    }
  }

  stop(cancelSequence = true) {
    this.playToken += 1;
    if (cancelSequence) {
      this.seqToken += 1;
    }
    try {
      this.audio.pause();
      this.audio.removeAttribute('src');
      this.audio.load();
    } catch {
      // ignore
    }
    this.voice.stopSpeaking();
    this.cb.onSpeakEnd();
  }

  /**
   * Play pre-generated MP3 for `id` in `lang`, falling back to tuned speechSynthesis.
   * Resolves when playback ends. Never throws.
   */
  async speak(id, { lang = 'hi', rate = this.rate, volume = 1.0, fallbackText = null, _fromSequence = false } = {}) {
    this.voice.stopListening();
    this.stop(!_fromSequence);

    const token = this.playToken;
    const strObj = this.lookupString(id, lang);
    const displayText = fallbackText || strObj?.text || '';
    const spokenText = strObj?.spoken || displayText;

    if (!displayText && !spokenText) return;

    this.cb.onSpeakStart(displayText);
    await this.loadManifest();
    if (token !== this.playToken) return;

    const url = this.getAudioUrl(id, lang);
    if (url) {
      const played = await this.playAudioFile(url, { rate, volume, token });
      if (played || token !== this.playToken) {
        if (token === this.playToken) this.cb.onSpeakEnd();
        return;
      }
    }

    // Fallback to tuned browser speechSynthesis
    await this.voice.speak(spokenText, {
      lang,
      rate: rate < 1 ? 0.8 : 0.9,
      volume,
      displayText,
      skipCallbacks: true,
    });
    if (token === this.playToken) {
      this.cb.onSpeakEnd();
    }
  }

  async playAudioFile(url, { rate, volume, token }) {
    return new Promise((resolve) => {
      let settled = false;
      const finish = (ok) => {
        if (settled) return;
        settled = true;
        clearTimeout(safety);
        this.audio.onended = null;
        this.audio.onerror = null;
        resolve(ok);
      };

      const safety = setTimeout(() => finish(false), 25000);
      this.audio.onended = () => finish(true);
      this.audio.onerror = () => finish(false);

      try {
        this.audio.src = url;
        this.audio.volume = volume;
        this.audio.playbackRate = rate;
        if ('preservesPitch' in this.audio) {
          this.audio.preservesPitch = true;
        }
        const p = this.audio.play();
        if (p && typeof p.catch === 'function') {
          p.catch(() => finish(false));
        }
      } catch {
        finish(false);
      }

      if (token !== this.playToken) {
        finish(false);
      }
    });
  }

  /**
   * Speak multiple string IDs sequentially with a natural pause between them.
   */
  async speakSequence(ids, { lang = 'hi', gapMs = 300, rate = this.rate, volume = 1.0 } = {}) {
    const seqId = ++this.seqToken;
    this.preload(ids.slice(1), lang);

    for (let i = 0; i < ids.length; i += 1) {
      if (seqId !== this.seqToken) return;
      await this.speak(ids[i], { lang, rate, volume, _fromSequence: true });
      if (seqId !== this.seqToken) return;
      if (i < ids.length - 1) {
        await new Promise((r) => setTimeout(r, gapMs));
      }
    }
  }

  /**
   * Dev helper: return list of missing audio IDs across languages.
   */
  async getMissingAudioIds() {
    const manifest = await this.loadManifest();
    const missing = [];
    const langs = this.strings?._meta?.languages || [];
    for (const lang of langs) {
      const ui = this.strings.ui?.[lang] || {};
      for (const id of Object.keys(ui)) {
        if (id === 'labels') continue;
        if (!manifest?.[lang]?.[id]?.file) missing.push(`${lang}/${id}`);
      }
      for (const sit of Object.keys(this.strings.situations || {})) {
        const strs = this.strings.situations[sit]?.[lang]?.strings || {};
        for (const id of Object.keys(strs)) {
          if (!manifest?.[lang]?.[id]?.file) missing.push(`${lang}/${id}`);
        }
      }
    }
    return missing;
  }
}
