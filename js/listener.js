/**
 * listener.js — Continuous SpeechRecognition + Web Audio API VAD for Haq Bolo.
 * Solves Android Chrome's 1-2s early cutoff and handles noisy markets/traffic.
 */

import { LANG_BCP47 } from './voice.js';

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition || null;

/**
 * Merge `addition` onto `committed`, removing duplicated word overlap at the join
 * (handles Android Chrome continuous-mode repeated results).
 */
export function mergeWithOverlap(committed, addition) {
  const a = String(committed || '').trim();
  const b = String(addition || '').trim();
  if (!b) return a;
  if (!a) return b;

  const aWords = a.split(/\s+/);
  const bWords = b.split(/\s+/);
  const maxCheck = Math.min(aWords.length, bWords.length, 8);

  for (let len = maxCheck; len >= 1; len -= 1) {
    const tail = aWords.slice(-len).join(' ').toLowerCase();
    const head = bWords.slice(0, len).join(' ').toLowerCase();
    if (tail === head) {
      const rest = bWords.slice(len).join(' ');
      return rest ? `${a} ${rest}` : a;
    }
  }
  return `${a} ${b}`;
}

export class VoiceListener {
  constructor({
    onTranscript = () => {},
    onSpeakingState = () => {},
    onAudioLevel = () => {},
    onSoftVoice = () => {},
    onNoisyAutoOn = () => {},
    onDebug = () => {},
  } = {}) {
    this.cb = {
      onTranscript,
      onSpeakingState,
      onAudioLevel,
      onSoftVoice,
      onNoisyAutoOn,
      onDebug,
    };

    const ua = navigator.userAgent || '';
    this.isIOS = /iPhone|iPad|iPod/i.test(ua) || (navigator.maxTouchPoints > 1 && /Macintosh/i.test(ua));
    this.isMobile = this.isIOS || /Android|Mobile/i.test(ua);

    const vadParam = new URLSearchParams(window.location.search).get('vad');
    this.noisyMode = false;
    // Skip concurrent getUserMedia VAD on mobile by default so SpeechRecognition gets exclusive mic access
    this.vadDisabled = vadParam === '0' || (this.isMobile && vadParam !== '1');
    this.debugEnabled = new URLSearchParams(window.location.search).get('debug') === '1';

    this.micStream = null;
    this.audioCtx = null;
    this.sourceNode = null;
    this.filterNode = null;
    this.analyserNode = null;

    this.activeSession = null;
    this.softVoiceHintShown = false;

    // Stop mic stream when tab/page is hidden
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.abort();
        this.cleanupAudio();
      }
    });
  }

  isSupported() {
    return Boolean(SpeechRecognition);
  }

  setNoisyMode(enabled) {
    this.noisyMode = Boolean(enabled);
  }

  async unlockAudioContext() {
    if (this.vadDisabled || !navigator.mediaDevices?.getUserMedia) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!this.audioCtx) {
      this.audioCtx = new AudioCtx();
    }
    if (this.audioCtx.state === 'suspended') {
      await this.audioCtx.resume().catch(() => {});
    }
  }

  async ensureVadPipeline() {
    if (this.vadDisabled || !navigator.mediaDevices?.getUserMedia) return false;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;

    try {
      if (!this.micStream) {
        this.micStream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
            channelCount: 1,
          },
        });
      }
      if (!this.audioCtx) {
        this.audioCtx = new AudioCtx();
      }
      if (this.audioCtx.state === 'suspended') {
        await this.audioCtx.resume();
      }
      if (!this.analyserNode) {
        this.sourceNode = this.audioCtx.createMediaStreamSource(this.micStream);
        this.filterNode = this.audioCtx.createBiquadFilter();
        this.filterNode.type = 'bandpass';
        this.filterNode.frequency.value = 1200; // speech range ~300-3400 Hz
        this.filterNode.Q.value = 0.75;

        this.analyserNode = this.audioCtx.createAnalyser();
        this.analyserNode.fftSize = 1024;
        this.analyserNode.smoothingTimeConstant = 0.3;

        this.sourceNode.connect(this.filterNode);
        this.filterNode.connect(this.analyserNode);
      }
      return true;
    } catch {
      return false;
    }
  }

  cleanupAudio() {
    if (this.sourceNode) {
      try { this.sourceNode.disconnect(); } catch {}
      this.sourceNode = null;
    }
    if (this.filterNode) {
      try { this.filterNode.disconnect(); } catch {}
      this.filterNode = null;
    }
    if (this.analyserNode) {
      try { this.analyserNode.disconnect(); } catch {}
      this.analyserNode = null;
    }
    if (this.micStream) {
      this.micStream.getTracks().forEach((t) => t.stop());
      this.micStream = null;
    }
    if (this.audioCtx) {
      this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
  }

  finishEarly() {
    if (this.activeSession) {
      this.activeSession.finish('done');
    }
  }

  abort() {
    if (this.activeSession) {
      this.activeSession.finish('abort');
    }
  }

  /**
   * Listen continuously until end-of-speech, 5s initial silence, 45s cap, or Done tap.
   * Starts SpeechRecognition synchronously inside the user gesture for mobile compatibility.
   * Returns Promise<{ text, confidence, reason, errorType? }>
   */
  listen({ mode = 'story', lang = 'hi' } = {}) {
    if (!this.isSupported()) {
      return Promise.resolve({ text: '', confidence: 0, reason: 'error', errorType: 'unsupported' });
    }

    this.abort();

    const baseSilenceMs = mode === 'yesno' ? 1500 : 3000;
    let vadActive = false;
    const getSilenceMs = () => (vadActive
      ? baseSilenceMs + (this.noisyMode ? 500 : 0)
      : (mode === 'yesno' ? 1800 : 3500));

    return new Promise((resolve) => {
      let settled = false;
      let committed = '';
      let currentInstanceCommitted = '';
      let currentInterim = '';
      let bestConfidence = 0;
      let confidenceCount = 0;
      let hasAnySpeechOrResult = false;

      let restarts = 0;
      let consecutiveErrors = 0;
      let lastError = '';
      let recognition = null;
      let restartTimer = null;

      const startTime = Date.now();
      let lastResultAt = startTime;
      let lastVadSpeechAt = startTime;

      // VAD state
      let vadInterval = null;
      let baselineFrames = 0;
      let baselineSum = 0;
      let noiseFloor = 0.008;
      let isSpeechNow = false;
      let aboveFrames = 0;
      let belowFrames = 0;
      let softVoiceFrames = 0;

      const getFullText = () => mergeWithOverlap(
        mergeWithOverlap(committed, currentInstanceCommitted),
        currentInterim
      );

      const emitDebug = (rms = 0) => {
        if (!this.debugEnabled) return;
        const now = Date.now();
        this.cb.onDebug({
          rms: rms.toFixed(4),
          floor: noiseFloor.toFixed(4),
          speech: isSpeechNow ? 'YES' : 'no',
          silenceMs: hasAnySpeechOrResult ? Math.max(0, now - Math.max(lastResultAt, lastVadSpeechAt)) : 0,
          restarts,
          mode: vadActive && !this.vadDisabled ? `${mode}${this.noisyMode ? '+noisy' : ''}` : `${mode} (timer-only)`,
          lastError: lastError || 'none',
        });
      };

      const finish = (reason, errorType = null) => {
        if (settled) return;
        settled = true;
        this.activeSession = null;

        clearTimeout(restartTimer);
        clearTimeout(capTimer);
        clearInterval(checkTimer);
        if (vadInterval) clearInterval(vadInterval);

        if (recognition) {
          recognition.onresult = null;
          recognition.onspeechstart = null;
          recognition.onspeechend = null;
          recognition.onerror = null;
          recognition.onend = null;
          try { recognition.abort(); } catch {}
          recognition = null;
        }

        this.cb.onSpeakingState(false);
        this.cb.onAudioLevel(null);

        if (reason === 'abort') {
          resolve({ text: '', confidence: 0, reason: 'error', errorType: 'aborted' });
          return;
        }

        const finalText = mergeWithOverlap(committed, currentInstanceCommitted || currentInterim);
        const avgConf = confidenceCount > 0 ? bestConfidence / confidenceCount : 0.85;
        resolve({
          text: finalText.trim(),
          confidence: avgConf,
          reason,
          ...(errorType ? { errorType } : {}),
        });
      };

      this.activeSession = { finish };

      // 45-second hard cap
      const capTimer = setTimeout(() => {
        finish('cap');
      }, 45000);

      // End-of-speech & 5s initial silence checker
      const checkTimer = setInterval(() => {
        if (settled) return;
        const now = Date.now();

        if (!hasAnySpeechOrResult) {
          if (now - startTime >= 5000) {
            finish('silence');
          }
          return;
        }

        const noResultFor = now - lastResultAt;
        const noVadFor = vadActive && !this.vadDisabled ? (now - lastVadSpeechAt) : noResultFor;
        const silenceMs = getSilenceMs();

        if (!isSpeechNow && noResultFor >= silenceMs && noVadFor >= silenceMs) {
          finish('done');
        }
      }, 100);

      // Web Audio VAD loop every 50ms (desktop only; started asynchronously so rec.start() keeps tap gesture)
      const startVadLoop = () => {
        if (settled || this.vadDisabled || !this.analyserNode) return;
        vadActive = true;
        const timeBuf = new Float32Array(this.analyserNode.fftSize);
        const freqBuf = new Uint8Array(this.analyserNode.frequencyBinCount);
        vadInterval = setInterval(() => {
          if (settled || !this.analyserNode) return;
          this.analyserNode.getFloatTimeDomainData(timeBuf);
          let sumSq = 0;
          for (let i = 0; i < timeBuf.length; i += 1) {
            sumSq += timeBuf[i] * timeBuf[i];
          }
          const rms = Math.sqrt(sumSq / timeBuf.length);

          // First 600ms (12 frames @ 50ms) = baseline noise floor
          if (baselineFrames < 12) {
            baselineSum += rms;
            baselineFrames += 1;
            if (baselineFrames === 12) {
              noiseFloor = Math.max(0.002, baselineSum / 12);
              if (noiseFloor > 0.045 && !this.noisyMode) {
                this.noisyMode = true;
                this.cb.onNoisyAutoOn(true);
              }
            }
          } else if (!isSpeechNow) {
            // Fall quickly, rise slowly when no speech is active
            const alpha = rms < noiseFloor ? 0.25 : 0.03;
            noiseFloor = Math.max(0.002, noiseFloor * (1 - alpha) + rms * alpha);
          }

          const mult = this.noisyMode ? 1.5 : 2.0;
          const isAbove = rms > noiseFloor * mult && rms > 0.004;
          const isBelowHyst = rms < noiseFloor * 1.5;

          if (isAbove) {
            aboveFrames += 1;
            belowFrames = 0;
            if (aboveFrames >= 3) {
              if (!isSpeechNow) {
                isSpeechNow = true;
                this.cb.onSpeakingState(true);
              }
              hasAnySpeechOrResult = true;
              lastVadSpeechAt = Date.now();

              // Soft voice check
              if (rms < noiseFloor * 2.4 && rms < 0.018) {
                softVoiceFrames += 1;
                if (softVoiceFrames === 30 && !this.softVoiceHintShown) {
                  this.softVoiceHintShown = true;
                  this.cb.onSoftVoice();
                }
              }
            }
          } else {
            aboveFrames = 0;
            if (isSpeechNow) {
              if (isBelowHyst) {
                belowFrames += 1;
                if (belowFrames >= 6) { // 300ms hysteresis
                  isSpeechNow = false;
                  this.cb.onSpeakingState(false);
                }
              } else {
                lastVadSpeechAt = Date.now();
              }
            }
          }

          // Live waveform levels (7 bars)
          this.analyserNode.getByteFrequencyData(freqBuf);
          const bars = Array.from({ length: 7 }, (_, idx) => {
            const val = freqBuf[idx * 2 + 2] || 0;
            return Math.min(1, Math.max(val / 160, isSpeechNow ? rms * 10 : 0));
          });
          this.cb.onAudioLevel(bars);
          emitDebug(rms);
        }, 50);
      };

      const startInstance = () => {
        if (settled) return;
        const rec = new SpeechRecognition();
        rec.lang = LANG_BCP47[lang] || 'hi-IN';
        rec.continuous = !this.isIOS;
        rec.interimResults = true;
        rec.maxAlternatives = 3;

        currentInstanceCommitted = '';
        currentInterim = '';

        rec.onspeechstart = () => {
          if (settled) return;
          hasAnySpeechOrResult = true;
          lastVadSpeechAt = Date.now();
          if (!vadActive) {
            isSpeechNow = true;
            this.cb.onSpeakingState(true);
          }
        };

        rec.onspeechend = () => {
          if (settled) return;
          if (!vadActive) {
            isSpeechNow = false;
            lastVadSpeechAt = Date.now();
            this.cb.onSpeakingState(false);
          }
        };

        rec.onresult = (event) => {
          if (settled) return;
          hasAnySpeechOrResult = true;
          lastResultAt = Date.now();
          consecutiveErrors = 0;

          // Rebuild this instance's text from index 0 to avoid Android Chrome duplicate bugs
          let instFinal = '';
          let instInterim = '';
          let confSum = 0;
          let confN = 0;

          for (let i = 0; i < event.results.length; i += 1) {
            const res = event.results[i];
            let bestAlt = res[0];
            for (let a = 1; a < res.length; a += 1) {
              if ((res[a].confidence || 0) > (bestAlt.confidence || 0)) {
                bestAlt = res[a];
              }
            }
            if (res.isFinal) {
              instFinal += bestAlt.transcript + ' ';
              if (typeof bestAlt.confidence === 'number' && bestAlt.confidence > 0) {
                confSum += bestAlt.confidence;
                confN += 1;
              }
            } else {
              instInterim += bestAlt.transcript + ' ';
            }
          }

          currentInstanceCommitted = instFinal.trim();
          currentInterim = instInterim.trim();
          if (confN > 0) {
            bestConfidence += confSum;
            confidenceCount += confN;
          }

          this.cb.onTranscript(getFullText());
          emitDebug();
        };

        rec.onerror = (event) => {
          if (settled) return;
          const err = event.error || 'unknown';
          lastError = err;
          emitDebug();

          if (err === 'not-allowed' || err === 'service-not-allowed') {
            finish('error', 'permission-denied');
            return;
          }
          if (err === 'network') {
            finish('error', 'network');
            return;
          }
          if (err === 'audio-capture' && !this.vadDisabled) {
            // Android compatibility safeguard: disable concurrent VAD stream and switch to timer-only
            this.vadDisabled = true;
            if (vadInterval) {
              clearInterval(vadInterval);
              vadInterval = null;
            }
            this.cleanupAudio();
            return;
          }
          if (err === 'no-speech' || err === 'aborted') {
            consecutiveErrors += 1;
          }
        };

        rec.onend = () => {
          if (settled) return;
          committed = mergeWithOverlap(committed, currentInstanceCommitted);
          currentInstanceCommitted = '';
          currentInterim = '';

          if (restarts >= 12) {
            finish(hasAnySpeechOrResult ? 'done' : 'silence');
            return;
          }

          restarts += 1;
          const delay = 100 + Math.min(800, consecutiveErrors * 150);
          emitDebug();
          restartTimer = setTimeout(() => {
            if (!settled) startInstance();
          }, delay);
        };

        recognition = rec;
        try {
          rec.start();
        } catch {
          // Handle InvalidStateError with a brief retry
          restarts += 1;
          if (restarts < 12) {
            restartTimer = setTimeout(() => {
              if (!settled) startInstance();
            }, 200);
          } else {
            finish('error', 'start-failed');
          }
        }
      };

      startInstance();

      if (!this.vadDisabled) {
        this.ensureVadPipeline().then((ready) => {
          if (!settled && ready) startVadLoop();
        });
      }
    });
  }
}
