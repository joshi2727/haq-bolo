/**
 * flow.js — Conversation state machine for Haq Bolo
 * States: home | listening | confirm | followup | answer | cards | panic
 */

import {
  classifyText,
  parseConfirmation,
  parseVoiceCommand,
  detectDanger,
} from './classifier.js';

export const UI_STRINGS = {
  hi: {
    greeting: 'नमस्ते। बताइए क्या हुआ? बस बोलिए।',
    micLabel: 'बोलने के लिए दबाएँ',
    listeningLabel: 'सुन रहा हूँ...',
    transcriptPlaceholder: 'आप जो बोलेंगे, यहाँ दिखेगा...',
    typedPlaceholder: 'या यहाँ लिखकर भेजें (जैसे: मालिकाने पगार रोकी)...',
    send: 'भेजें',
    silencePrompt: 'मैं सुन रहा हूँ। आप बोलना शुरू कर सकते हैं।',
    noiseRetry: 'आवाज़ साफ़ नहीं आई। कृपया शांत जगह पर जाकर फिर बोलें।',
    confirmTitle: 'क्या मैंने सही समझा?',
    yesBtn: 'हाँ, सही है',
    noBtn: 'नहीं, गलत है',
    retryAsk: 'ठीक है, कृपया दूसरे शब्दों में फिर से बताएँ कि क्या हुआ।',
    followup1: 'क्या यह काम और पगार के बारे में है, या घर/किराए के बारे में?',
    followup2: 'यह समस्या कितने समय से चल रही है?',
    outOfScope: 'यह विषय अभी मेरी लिस्ट में नहीं है। आप 15100 पर मुफ़्त कानूनी मदद के लिए बात कर सकते हैं।',
    rightsTitle: 'आपके अधिकार',
    sayTitle: 'क्या बोलें',
    nextTitle: 'आगे क्या करें',
    sayItBtn: 'मेरे बदले बोलो (Say it for me)',
    shareBtn: 'WhatsApp पर भेजें',
    repeatBtn: 'फिर से सुनें',
    slowBtn: 'धीरे सुनें',
    restartBtn: 'नया सवाल पूछें',
    cardsTitle: 'अपनी समस्या चुनें',
    disclaimer: '⚖️ यह कानूनी जानकारी (legal awareness) है, कानूनी सलाह नहीं।',
    privacy: '🔒 आपकी आवाज़ आपके ब्राउज़र की स्पीच सेवा से प्रोसेस होती है। Haq Bolo इसे सेव नहीं करता।',
    panicTitle: 'आपातकालीन मदद (Emergency)',
    panicCall: '📞 112 पर कॉल करें',
    panicScript: [
      'शांत रहें, गहरी सांस लें।',
      '112 पर अपनी सही जगह (लोकेशन) बताएं।',
      'बिना पढ़े या समझे किसी कागज़ पर साइन न करें।'
    ],
    micDeniedNotice: 'माइक की अनुमति नहीं मिली। आप नीचे लिखकर पूछ सकते हैं या कार्ड चुन सकते हैं।',
    micUnsupportedNotice: 'इस ब्राउज़र में वॉइस इनपुट उपलब्ध नहीं है। आप नीचे लिखें या कार्ड चुनें।',
    voiceMissingNotice: 'आपके फ़ोन में इस भाषा की आवाज़ (TTS) नहीं है, इसलिए टेक्स्ट दिखाया जा रहा है।',
  },
  en: {
    greeting: 'Namaste. Tell me what happened. Just speak.',
    micLabel: 'Tap to Speak',
    listeningLabel: 'Listening...',
    transcriptPlaceholder: 'Your spoken words will appear here...',
    typedPlaceholder: 'Or type here (e.g. landlord not returning deposit)...',
    send: 'Send',
    silencePrompt: 'I am listening. You can start speaking.',
    noiseRetry: 'I could not hear you clearly. Please move somewhere quieter and try again.',
    confirmTitle: 'Did I understand correctly?',
    yesBtn: 'Yes, that is right',
    noBtn: 'No, wrong',
    retryAsk: 'Okay, please tell me again in different words what happened.',
    followup1: 'Is this about a job and wages, or about rent and housing?',
    followup2: 'How long has this been going on?',
    outOfScope: 'This topic is outside my current list. You can call 15100 for free legal aid.',
    rightsTitle: 'Your Rights',
    sayTitle: 'What to Say',
    nextTitle: 'What to Do Next',
    sayItBtn: 'Say it for me',
    shareBtn: 'Share on WhatsApp',
    repeatBtn: 'Repeat',
    slowBtn: 'Speak Slowly',
    restartBtn: 'Start Again',
    cardsTitle: 'Choose your situation',
    disclaimer: '⚖️ This is legal awareness, not legal advice.',
    privacy: '🔒 Your voice is processed by your browser\'s speech service. Haq Bolo does not save it.',
    panicTitle: 'Emergency Help',
    panicCall: '📞 Call 112 Now',
    panicScript: [
      'Stay calm and take a breath.',
      'Tell them your exact location.',
      'Do not sign any blank or unread paper.'
    ],
    micDeniedNotice: 'Microphone permission was denied. Please allow mic in browser settings, or type/tap a card below.',
    micUnsupportedNotice: 'Voice input is not supported in this browser. You can type or tap a card below.',
    voiceMissingNotice: 'Your device has no voice installed for this language. Text is shown on screen.',
  }
};

export const SITUATION_ICONS = {
  wages: '💰',
  police: '🚓',
  landlord: '🏠',
  fraud: '📱',
  harassment: '🛡️',
};

export class ConversationFlow {
  constructor({ voice, knowledge, onStateChange }) {
    this.voice = voice;
    this.knowledge = knowledge;
    this.onStateChange = onStateChange;

    this.state = {
      screen: 'home', // home | listening | confirm | followup | answer | cards | panic
      lang: 'hi',
      handsFree: false,
      transcript: '',
      interim: '',
      situation: null,
      followupCount: 0,
      noiseFailures: 0,
      rejections: 0,
      slowMode: false,
      lastDuration: null,
      notice: '',
    };
  }

  t(key) {
    const pack = UI_STRINGS[this.state.lang] || UI_STRINGS.hi;
    return pack[key] ?? UI_STRINGS.en[key] ?? '';
  }

  getEntry(situation = this.state.situation, lang = this.state.lang) {
    const sit = this.knowledge[situation];
    if (!sit) return null;
    return sit[lang] || sit.hi || sit.en || null;
  }

  setState(patch) {
    this.state = { ...this.state, ...patch };
    this.onStateChange(this.state);
  }

  setLanguage(lang) {
    this.voice.stopListening();
    this.voice.stopSpeaking();
    this.voice.setLanguage(lang);
    this.setState({
      lang,
      notice: '',
    });
    if (this.state.screen === 'home') {
      this.voice.speak(this.t('greeting'), { lang });
    } else if (this.state.screen === 'answer' && this.state.situation) {
      this.presentAnswer(true);
    }
  }

  async startHome() {
    this.voice.stopListening();
    this.voice.stopSpeaking();
    this.setState({
      screen: 'home',
      transcript: '',
      interim: '',
      situation: null,
      followupCount: 0,
      noiseFailures: 0,
      rejections: 0,
      lastDuration: null,
      handsFree: false,
    });
  }

  async startVoiceInteraction() {
    this.setState({ handsFree: true, notice: '' });
    if (this.state.screen === 'home') {
      await this.voice.speak(this.t('greeting'), { lang: this.state.lang });
    }
    this.beginListening();
  }

  beginListening() {
    this.setState({
      screen: this.state.screen === 'confirm' ? 'confirm' : 'listening',
      interim: '',
    });
    this.voice.startListening({ lang: this.state.lang });
  }

  async handleUserInput(text, confidence = 1.0) {
    const clean = String(text || '').trim();
    if (!clean) {
      this.handleRecognitionFailure('no-speech');
      return;
    }

    // Low confidence check
    if (confidence > 0 && confidence < 0.38) {
      this.handleRecognitionFailure('low-confidence');
      return;
    }

    // Danger words immediately trigger Panic Mode
    if (detectDanger(clean)) {
      this.triggerPanic();
      return;
    }

    this.setState({ transcript: clean, interim: '', noiseFailures: 0 });

    // Handle confirmation screen voice response
    if (this.state.screen === 'confirm') {
      const ans = parseConfirmation(clean);
      if (ans === 'yes') {
        this.confirmYes();
        return;
      }
      if (ans === 'no') {
        this.confirmNo();
        return;
      }
    }

    // Handle answer screen voice commands
    if (this.state.screen === 'answer') {
      const cmd = parseVoiceCommand(clean);
      if (cmd) {
        this.handleVoiceCommand(cmd);
        return;
      }
    }

    // Classify situation
    const result = classifyText(clean);
    if (result.meta?.duration) {
      this.setState({ lastDuration: result.meta.duration });
    }

    if (result.situation) {
      this.askConfirmation(result.situation);
      return;
    }

    // Unclear: up to 2 short follow-ups
    if (this.state.followupCount < 2) {
      const nextCount = this.state.followupCount + 1;
      const q = nextCount === 1 ? this.t('followup1') : this.t('followup2');
      this.setState({ screen: 'followup', followupCount: nextCount });
      await this.voice.speak(q, { lang: this.state.lang });
      if (this.state.handsFree) this.beginListening();
      return;
    }

    // Out of scope after follow-ups -> honest message + 15100 + cards
    this.setState({ screen: 'cards' });
    await this.voice.speak(this.t('outOfScope'), { lang: this.state.lang });
  }

  async handleRecognitionFailure(reason) {
    if (reason === 'permission-denied') {
      this.setState({
        handsFree: false,
        notice: this.t('micDeniedNotice'),
        screen: 'cards',
      });
      return;
    }
    if (reason === 'unsupported') {
      this.setState({
        handsFree: false,
        notice: this.t('micUnsupportedNotice'),
        screen: 'cards',
      });
      return;
    }

    const failures = this.state.noiseFailures + 1;
    this.setState({ noiseFailures: failures });

    if (failures < 2) {
      await this.voice.speak(this.t('noiseRetry'), { lang: this.state.lang });
      if (this.state.handsFree) this.beginListening();
    } else {
      this.setState({ screen: 'cards', handsFree: false });
      await this.voice.speak(this.t('cardsTitle'), { lang: this.state.lang });
    }
  }

  async handleSilence() {
    if (this.state.screen !== 'listening' && this.state.screen !== 'confirm') return;
    this.voice.stopListening();
    await this.voice.speak(this.t('silencePrompt'), { lang: this.state.lang });
    if (this.state.handsFree) this.beginListening();
  }

  async askConfirmation(situation) {
    const entry = this.getEntry(situation);
    if (!entry) return;
    this.setState({ screen: 'confirm', situation });
    await this.voice.speak(entry.confirmPrompt, { lang: this.state.lang });
    if (this.state.handsFree) this.beginListening();
  }

  async confirmYes() {
    this.setState({ rejections: 0 });
    await this.presentAnswer(true);
  }

  async confirmNo() {
    const rejections = this.state.rejections + 1;
    this.setState({ rejections, situation: null });
    if (rejections >= 2) {
      this.setState({ screen: 'cards', handsFree: false });
      await this.voice.speak(this.t('cardsTitle'), { lang: this.state.lang });
      return;
    }
    this.setState({ screen: 'listening' });
    await this.voice.speak(this.t('retryAsk'), { lang: this.state.lang });
    if (this.state.handsFree) this.beginListening();
  }

  async selectCard(situation) {
    this.voice.stopListening();
    this.voice.stopSpeaking();
    this.setState({ situation, rejections: 0, noiseFailures: 0 });
    await this.presentAnswer(true);
  }

  async presentAnswer(speakOut = true) {
    const entry = this.getEntry();
    if (!entry) return;
    this.setState({ screen: 'answer' });
    if (!speakOut) return;

    const part1 = `${this.t('rightsTitle')}. ${entry.rights.slice(0, 2).join(' ')}`;
    const part2 = `${this.t('sayTitle')}. ${entry.whatToSay}`;
    const part3 = `${this.t('nextTitle')}. ${entry.nextStep}`;

    await this.voice.speak(`${part1} ${part2} ${part3}`, { lang: this.state.lang });
  }

  async handleVoiceCommand(cmd) {
    if (cmd === 'repeat') {
      await this.presentAnswer(true);
    } else if (cmd === 'slow') {
      const slow = !this.state.slowMode;
      this.voice.setSlowMode(slow);
      this.setState({ slowMode: slow });
      await this.presentAnswer(true);
    } else if (cmd === 'restart') {
      await this.startHome();
    } else if (cmd === 'call') {
      const entry = this.getEntry();
      if (entry?.helpline?.number) {
        window.location.href = `tel:${entry.helpline.number}`;
      }
    } else if (cmd === 'share') {
      this.openWhatsAppShare();
    }
  }

  async triggerPanic() {
    this.voice.stopListening();
    this.voice.stopSpeaking();
    this.setState({ screen: 'panic', handsFree: false });
    const script = this.t('panicScript').join(' ');
    await this.voice.speak(script, { lang: this.state.lang });
  }

  openWhatsAppShare() {
    const entry = this.getEntry();
    if (!entry) return;
    const text = [
      `*Haq Bolo — ${entry.label}*`,
      '',
      `*${this.t('rightsTitle')}:*`,
      ...entry.rights.map((r) => `• ${r}`),
      '',
      `*${this.t('sayTitle')}:* "${entry.whatToSay}"`,
      '',
      `*${this.t('nextTitle')}:* ${entry.nextStep}`,
      `📞 ${entry.helpline.label}`,
      '',
      this.t('disclaimer'),
    ].join('\n');
    const url = `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}
