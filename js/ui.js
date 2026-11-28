/**
 * ui.js — Voice-in, text-out DOM rendering, Demo Mode, Silent Say-It-For-Me, and PWA bootstrap.
 */

import { VoiceListener } from './listener.js';
import { ConversationFlow, SITUATION_ICONS } from './flow.js';

const DEMO_PHRASES = [
  { label: '💰 Wages (Hinglish)', text: 'Do mahine se pagaar nahi mili, thekedaar phone nahi utha raha' },
  { label: '🚓 Police Stop', text: 'Police ne mujhe roka hai aur kuch bata nahi rahi' },
  { label: '🏠 Landlord / Deposit', text: 'Landlord deposit nahi de raha aur ghar khaali karne bol raha hai' },
  { label: '⚡ Landlord / Electricity Cut', text: 'Makan malik ne bijli aur paani kaat diya hai' },
  { label: '📱 UPI Fraud', text: 'UPI se mere paise kat gaye' },
  { label: '🛡️ Harassment / DV', text: 'Mere saath ghar mein maarpeet hoti hai' },
  { label: '🔇 Noise / Failure Case', text: '...', simulateNoise: true },
];

const ANSWER_LABELS = {
  hi: { asked: 'आपका विषय', docs: 'कौन-से कागज़ / सबूत रखें', cost: 'खर्च / फीस', time: 'समय', followPh: 'अगला सवाल पूछें (जैसे: कौन से कागज़? फ्री है?) या नई समस्या लिखें...', clarify: 'इनमें से कौन-सी बात सही है?' },
  en: { asked: 'You asked about', docs: 'Documents to keep', cost: 'Cost', time: 'Timing', followPh: 'Ask a follow-up (e.g. documents? free?) or a new problem...', clarify: 'Which one matches better?' },
  mr: { asked: 'तुमचा विषय', docs: 'कोणती कागदपत्रे ठेवावीत', cost: 'खर्च / फी', time: 'वेळ', followPh: 'पुढील प्रश्न विचारा (उदा. कागदपत्रे? मोफत आहे का?)...', clarify: 'यापैकी कोणती गोष्ट बरोबर आहे?' },
  ta: { asked: 'உங்கள் தலைப்பு', docs: 'வைத்திருக்க வேண்டிய ஆவணங்கள்', cost: 'செலவு / கட்டணம்', time: 'நேரம்', followPh: 'அடுத்த கேள்வி கேளுங்கள்...', clarify: 'இதில் எது சரியானது?' },
  te: { asked: 'మీ అంశం', docs: 'ఉంచవలసిన పత్రాలు', cost: 'ఖర్చు / ఫీజు', time: 'సమయం', followPh: 'తదుపరి ప్రశ్న అడగండి...', clarify: 'వీటిలో ఏది సరైనది?' },
  bn: { asked: 'আপনার বিষয়', docs: 'কী কী কাগজ রাখবেন', cost: 'খরচ / ফি', time: 'সময়', followPh: 'পরবর্তী প্রশ্ন লিখুন...', clarify: 'এর মধ্যে কোনটি ঠিক?' },
  kn: { asked: 'ನಿಮ್ಮ ವಿಷಯ', docs: 'ಇಡಬೇಕಾದ ದಾಖಲೆಗಳು', cost: 'ವೆಚ್ಚ / ಶುಲ್ಕ', time: 'ಸಮಯ', followPh: 'ಮುಂದಿನ ಪ್ರಶ್ನೆ ಕೇಳಿ...', clarify: 'ಇವುಗಳಲ್ಲಿ ಯಾವುದು ಸರಿ?' },
  gu: { asked: 'તમારો વિષય', docs: 'કયા કાગળો રાખવા', cost: 'ખર્ચ / ફી', time: 'સમય', followPh: 'આગળનો સવાલ પૂછો...', clarify: 'આમાંથી કઈ વાત સાચી છે?' },
};

const LISTEN_COPY = {
  hi: { done: 'हो गया (Done)', hint: 'आराम से बोलें। पूरा होने पर दबाएँ।', noisy: 'शोर वाली जगह', soft: 'कृपया फ़ोन के थोड़ा पास आकर बोलें।' },
  en: { done: 'Done', hint: 'Take your time. Tap when done.', noisy: 'Noisy place', soft: 'Please speak a little closer to the phone.' },
  mr: { done: 'झाले (Done)', hint: 'सावकाश बोला. पूर्ण झाल्यावर दाबा.', noisy: 'गोंगाटाची जागा', soft: 'कृपया फोनजवळ येऊन थोडे मोठ्याने बोला.' },
  ta: { done: 'முடிந்தது (Done)', hint: 'மெதுவாகப் பேசுங்கள். முடிந்ததும் அழுத்தவும்.', noisy: 'சத்தமான இடம்', soft: 'தயவுசெய்து போனுக்கு அருகில் பேசுங்கள்.' },
  te: { done: 'అయిపోయింది (Done)', hint: 'నెమ్మదిగా చెప్పండి. పూర్తయ్యాక నొక్కండి.', noisy: 'శబ్దం ఉన్న చోటు', soft: 'దయచేసి ఫోన్ దగ్గరగా మాట్లాడండి.' },
  bn: { done: 'হয়ে গেছে (Done)', hint: 'সময় নিয়ে বলুন। শেষ হলে চাপ দিন।', noisy: 'কোলাহলপূর্ণ জায়গা', soft: 'অনুগ্রহ করে ফোনের একটু কাছে এসে বলুন।' },
  kn: { done: 'ಮುಗಿಯಿತು (Done)', hint: 'ನಿಧಾನವಾಗಿ ಹೇಳಿ. ಮುಗಿದ ಮೇಲೆ ಒತ್ತಿರಿ.', noisy: 'ಗದ್ದಲದ ಜಾಗ', soft: 'ದಯವಿಟ್ಟು ಫೋನ್ ಹತ್ತಿರ ಮಾತನಾಡಿ.' },
  gu: { done: 'પૂરું થયું (Done)', hint: 'આરામથી બોલો. પૂરું થાય એટલે દબાવો.', noisy: 'ઘોંઘાટવાળી જગ્યા', soft: 'કૃપા કરીને ફોનની થોડી નજીક આવીને બોલો.' },
};

async function init() {
  const [kbRes, topRes] = await Promise.all([
    fetch('./data/knowledge.json'),
    fetch('./data/topics.json'),
  ]);
  const knowledge = await kbRes.json();
  const topicsData = await topRes.json();

  const els = {
    mainStage: document.getElementById('mainStage'),
    statusText: document.getElementById('statusText'),
    statusDot: document.getElementById('statusDot'),
    noticeBanner: document.getElementById('noticeBanner'),
    panicBtn: document.getElementById('panicBtn'),
    logoBtn: document.getElementById('logoBtn'),
    langChips: Array.from(document.querySelectorAll('.lang-chip')),
    privacyText: document.getElementById('privacyText'),
    demoPanel: document.getElementById('demoPanel'),
    demoButtons: document.getElementById('demoButtons'),
    demoCloseBtn: document.getElementById('demoCloseBtn'),
    sayItModal: document.getElementById('sayItModal'),
    sayItStatement: document.getElementById('sayItStatement'),
    sayItCloseBtn: document.getElementById('sayItCloseBtn'),
  };

  let debugBox = null;
  if (new URLSearchParams(window.location.search).get('debug') === '1') {
    debugBox = document.createElement('pre');
    debugBox.style.cssText = 'background:#121714;color:#86efac;padding:10px 12px;border-radius:12px;font-size:12px;margin:0;white-space:pre-wrap;';
    debugBox.textContent = 'VAD Debug (?debug=1): waiting for mic...';
    els.noticeBanner.parentNode.insertBefore(debugBox, els.noticeBanner.nextSibling);
  }

  const listener = new VoiceListener({
    onTranscript: (text) => {
      flow.setState({ interim: text });
    },
    onSpeakingState: (speaking) => {
      flow.setState({ isSpeakingNow: speaking });
    },
    onAudioLevel: (bars) => {
      const waveEl = document.querySelector('.waveform');
      if (!waveEl) return;
      const barEls = waveEl.querySelectorAll('.wave-bar');
      if (Array.isArray(bars) && barEls.length === bars.length) {
        waveEl.classList.remove('active');
        barEls.forEach((el, idx) => {
          el.style.height = `${Math.round(8 + bars[idx] * 28)}px`;
          el.style.background = bars[idx] > 0.08 ? 'var(--primary)' : 'var(--border-strong)';
        });
      } else {
        barEls.forEach((el) => {
          el.style.height = '';
          el.style.background = '';
        });
      }
    },
    onSoftVoice: () => {
      const msg = (LISTEN_COPY[flow.state.lang] || LISTEN_COPY.hi).soft;
      flow.setState({ notice: msg });
    },
    onNoisyAutoOn: (on) => {
      flow.setState({ noisyMode: on });
    },
    onDebug: (info) => {
      if (!debugBox) return;
      debugBox.textContent =
        `RMS: ${info.rms} | Floor: ${info.floor} | Speech: ${info.speech}\n` +
        `Silence: ${info.silenceMs}ms | Restarts: ${info.restarts} | Mode: ${info.mode} | Err: ${info.lastError}`;
    },
  });

  const flow = new ConversationFlow({
    listener,
    knowledge,
    topics: topicsData.topics || [],
    onStateChange: (state) => render(state),
  });

  function render(state) {
    els.langChips.forEach((chip) => {
      chip.classList.toggle('active', chip.dataset.lang === state.lang);
    });

    els.statusText.textContent = state.statusText || flow.t('greeting');
    els.statusDot.classList.toggle('speaking', Boolean(state.isListening));
    els.privacyText.textContent = flow.t('privacy');

    if (state.notice) {
      els.noticeBanner.textContent = state.notice;
      els.noticeBanner.classList.remove('hidden');
    } else {
      els.noticeBanner.classList.add('hidden');
    }

    if (state.screen === 'panic') {
      renderPanic();
    } else if (state.screen === 'clarify') {
      renderClarify(state);
    } else if (state.screen === 'confirm') {
      renderConfirm(state);
    } else if (state.screen === 'answer') {
      renderAnswer(state);
    } else if (state.screen === 'cards') {
      renderCards();
    } else {
      renderHomeOrListening(state);
    }
  }

  function renderHomeOrListening(state) {
    const isListening = state.isListening;
    const transcriptText = state.interim || state.transcript;
    const lc = LISTEN_COPY[state.lang] || LISTEN_COPY.hi;
    const orbLabel = state.orbPhase === 'understanding'
      ? flow.t('understandingLabel')
      : state.orbPhase === 'done'
        ? flow.t('doneStateLabel')
        : isListening
          ? flow.t('listeningLabel')
          : flow.t('micLabel');

    els.mainStage.innerHTML = `
      <section class="hero-card">
        <div class="mic-orb-wrap">
          <button id="micOrbBtn" class="mic-orb-btn ${isListening ? 'listening' : ''}" type="button">
            <span class="mic-icon" aria-hidden="true">
              <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="2" width="6" height="11" rx="3"/><path d="M5 10v1a7 7 0 0 0 14 0v-1"/><path d="M12 18v4m-4 0h8"/></svg>
            </span>
            <span class="mic-label">${escapeHtml(orbLabel)}</span>
          </button>
        </div>

        ${
          isListening
            ? `<p style="margin:0;font-size:14px;color:var(--muted);">${escapeHtml(lc.hint)}</p>
               <button id="doneListeningBtn" class="big-action-btn primary-btn" type="button" style="max-width:220px;">
                 ✓ ${escapeHtml(lc.done)}
               </button>`
            : ''
        }

        <div class="waveform ${isListening ? 'active' : ''}" aria-hidden="true">
          <span class="wave-bar"></span>
          <span class="wave-bar"></span>
          <span class="wave-bar"></span>
          <span class="wave-bar"></span>
          <span class="wave-bar"></span>
          <span class="wave-bar"></span>
          <span class="wave-bar"></span>
        </div>

        <button id="noisyToggleBtn" class="pill-btn pill-outline" type="button" aria-pressed="${Boolean(state.noisyMode)}">
          🔊 ${escapeHtml(lc.noisy)}
        </button>

        <div class="live-transcript ${transcriptText ? '' : 'placeholder'}" aria-live="polite">
          ${escapeHtml(transcriptText || flow.t('transcriptPlaceholder'))}
        </div>

        <form id="typedForm" class="typed-fallback">
          <input id="typedInput" class="typed-input" type="text" placeholder="${escapeHtml(flow.t('typedPlaceholder'))}" autocomplete="off" />
          <button class="typed-send-btn" type="submit">${escapeHtml(flow.t('send'))}</button>
        </form>
      </section>
    `;

    document.getElementById('micOrbBtn').addEventListener('click', () => {
      if (state.isListening) {
        listener.finishEarly();
      } else {
        flow.startVoiceInteraction();
      }
    });

    const doneBtn = document.getElementById('doneListeningBtn');
    if (doneBtn) {
      doneBtn.addEventListener('click', () => listener.finishEarly());
    }

    document.getElementById('noisyToggleBtn').addEventListener('click', () => {
      const next = !flow.state.noisyMode;
      listener.setNoisyMode(next);
      flow.setState({ noisyMode: next });
    });

    document.getElementById('typedForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const val = document.getElementById('typedInput').value.trim();
      if (val) {
        flow.handleUserInput(val, 1.0);
      }
    });
  }

  function renderClarify(state) {
    const pair = state.clarifyPair || [];
    const [t1, t2] = pair;
    const title1 = (t1?.locales?.[state.lang] || t1?.locales?.en)?.title || t1?.id || '';
    const title2 = (t2?.locales?.[state.lang] || t2?.locales?.en)?.title || t2?.id || '';
    const al = ANSWER_LABELS[state.lang] || ANSWER_LABELS.hi;

    els.mainStage.innerHTML = `
      <section class="stage-card">
        <h2 class="stage-title">❓ ${escapeHtml(al.clarify)}</h2>
        <div class="situation-grid">
          <button class="situation-card-btn" data-topic="${escapeHtml(t1?.id || '')}" type="button">
            <span>1️⃣ ${escapeHtml(title1)}</span>
          </button>
          <button class="situation-card-btn" data-topic="${escapeHtml(t2?.id || '')}" type="button">
            <span>2️⃣ ${escapeHtml(title2)}</span>
          </button>
        </div>
      </section>
    `;

    document.querySelectorAll('[data-topic]').forEach((btn) => {
      btn.addEventListener('click', () => flow.selectClarifiedTopic(btn.dataset.topic));
    });
  }

  function renderConfirm(state) {
    const entry = flow.getEntry();
    const icon = SITUATION_ICONS[state.situation] || '⚖️';
    els.mainStage.innerHTML = `
      <section class="stage-card">
        <h2 class="stage-title">${icon} ${escapeHtml(flow.t('confirmTitle'))}</h2>
        <p class="quote-box">${escapeHtml(entry?.confirmPrompt || '')}</p>
        <p style="margin:0;font-size:13px;color:var(--muted);">${escapeHtml(flow.t('sayYesNoHint'))}</p>
        <div class="btn-row">
          <button id="confirmYesBtn" class="big-action-btn confirm-yes-btn" type="button">✓ ${escapeHtml(flow.t('yesBtn'))}</button>
          <button id="confirmNoBtn" class="big-action-btn confirm-no-btn" type="button">✕ ${escapeHtml(flow.t('noBtn'))}</button>
        </div>
      </section>
    `;

    document.getElementById('confirmYesBtn').addEventListener('click', () => flow.confirmYes());
    document.getElementById('confirmNoBtn').addEventListener('click', () => flow.confirmNo());
  }

  function renderAnswer(state) {
    const entry = flow.getEntry();
    if (!entry) return;
    const icon = SITUATION_ICONS[state.situation] || '⚖️';
    const al = ANSWER_LABELS[state.lang] || ANSWER_LABELS.hi;

    const focusedCard = state.focusedField === 'documents' && entry.documents
      ? `<section class="stage-card" style="border:2px solid var(--primary);">
           <h3 class="stage-title">📄 ${escapeHtml(al.docs)}</h3>
           <p style="margin:0;color:var(--ink);font-weight:500;">${escapeHtml(entry.documents)}</p>
         </section>`
      : state.focusedField === 'cost' && entry.cost
        ? `<section class="stage-card" style="border:2px solid var(--primary);">
             <h3 class="stage-title">💰 ${escapeHtml(al.cost)}</h3>
             <p style="margin:0;color:var(--ink);font-weight:500;">${escapeHtml(entry.cost)}</p>
           </section>`
        : state.focusedField === 'time' && entry.timeNote
          ? `<section class="stage-card" style="border:2px solid var(--primary);">
               <h3 class="stage-title">⏱️ ${escapeHtml(al.time)}</h3>
               <p style="margin:0;color:var(--ink);font-weight:500;">${escapeHtml(entry.timeNote)}</p>
             </section>`
          : '';

    els.mainStage.innerHTML = `
      <section class="stage-card">
        <span style="font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:var(--muted);">${escapeHtml(al.asked)}</span>
        <h2 class="stage-title">${icon} ${escapeHtml(entry.label)}</h2>
        ${
          state.skippedConfirm
            ? `<button id="notMeantBtn" type="button" style="align-self:flex-start;background:none;border:none;padding:0;color:var(--primary);text-decoration:underline;font-size:13px;font-weight:600;cursor:pointer;">${escapeHtml(flow.t('notWhatYouMeant'))}</button>`
            : ''
        }
      </section>

      ${focusedCard}

      <section class="stage-card">
        <h3 class="stage-title">⚖️ ${escapeHtml(flow.t('rightsTitle'))}</h3>
        <ul class="rights-list">
          ${(entry.rights || []).slice(0, 3).map((r) => `<li>${escapeHtml(r)}</li>`).join('')}
        </ul>
      </section>

      <section class="stage-card">
        <h3 class="stage-title">💬 ${escapeHtml(flow.t('sayTitle'))}</h3>
        <div class="quote-box">“${escapeHtml(entry.whatToSay)}”</div>
        <button id="sayItForMeBtn" class="big-action-btn secondary-btn" type="button">
          💬 ${escapeHtml(flow.t('sayItBtn'))}
        </button>
      </section>

      <section class="stage-card">
        <h3 class="stage-title">📞 ${escapeHtml(flow.t('nextTitle'))}</h3>
        <p style="margin:0;color:var(--body);">${escapeHtml(entry.nextStep)}</p>
        <a class="big-action-btn call-btn" href="tel:${escapeHtml(entry.helpline.number)}">
          📞 ${escapeHtml(flow.t('talkToPersonBtn'))} — ${escapeHtml(entry.helpline.label)}
        </a>
        ${
          entry.secondaryHelpline
            ? `<a class="big-action-btn secondary-btn" href="tel:${escapeHtml(entry.secondaryHelpline.number)}">
                 📞 ${escapeHtml(entry.secondaryHelpline.label)}
               </a>`
            : ''
        }
      </section>

      ${
        entry.documents || entry.cost
          ? `<section class="stage-card">
               ${entry.documents ? `<p style="margin:0;font-size:14px;color:var(--body);"><strong>📄 ${escapeHtml(al.docs)}:</strong> ${escapeHtml(entry.documents)}</p>` : ''}
               ${entry.cost ? `<p style="margin:0;font-size:14px;color:var(--body);"><strong>💰 ${escapeHtml(al.cost)}:</strong> ${escapeHtml(entry.cost)}</p>` : ''}
             </section>`
          : ''
      }

      <section class="stage-card">
        <button id="askAnotherBtn" class="big-action-btn primary-btn" type="button">🎙️ ${escapeHtml(flow.t('restartBtn'))}</button>
        <div class="btn-row">
          <button id="shareBtn" class="big-action-btn whatsapp-btn" type="button">📲 ${escapeHtml(flow.t('shareBtn'))}</button>
          <button id="changeLangBtn" class="big-action-btn secondary-btn" type="button">🌐 ${escapeHtml(flow.t('changeLangBtn'))}</button>
        </div>
        <form id="answerTypedForm" class="typed-fallback">
          <input id="answerTypedInput" class="typed-input" type="text" placeholder="${escapeHtml(al.followPh)}" autocomplete="off" />
          <button class="typed-send-btn" type="submit">${escapeHtml(flow.t('send'))}</button>
        </form>
      </section>

      <p style="margin:0;font-size:13px;color:var(--muted);text-align:center;">${escapeHtml(flow.t('disclaimer'))}</p>
    `;

    const notMeantBtn = document.getElementById('notMeantBtn');
    if (notMeantBtn) {
      notMeantBtn.addEventListener('click', () => {
        flow.setState({ screen: 'cards', statusText: flow.t('cardsTitle') });
      });
    }
    document.getElementById('sayItForMeBtn').addEventListener('click', () => {
      openSayItModal(entry.whatToSay);
    });
    document.getElementById('askAnotherBtn').addEventListener('click', () => flow.startVoiceInteraction());
    document.getElementById('shareBtn').addEventListener('click', () => flow.openWhatsAppShare());
    document.getElementById('changeLangBtn').addEventListener('click', () => flow.handleVoiceCommand('language'));
    document.getElementById('answerTypedForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const val = document.getElementById('answerTypedInput').value.trim();
      if (val) flow.handleUserInput(val, 1.0);
    });
  }

  function renderCards() {
    const keys = Object.keys(knowledge);
    els.mainStage.innerHTML = `
      <section class="stage-card">
        <h2 class="stage-title">📋 ${escapeHtml(flow.t('cardsTitle'))}</h2>
        <div class="situation-grid">
          ${keys
            .map((key) => {
              const entry = flow.getEntry(key, flow.state.lang, null);
              const icon = SITUATION_ICONS[key] || '⚖️';
              return `
                <button class="situation-card-btn" data-situation="${key}" type="button">
                  <span class="sit-icon" aria-hidden="true">${icon}</span>
                  <span>${escapeHtml(entry?.label || key)}</span>
                </button>
              `;
            })
            .join('')}
        </div>
        <form id="cardsTypedForm" class="typed-fallback" style="margin-top:6px;">
          <input id="cardsTypedInput" class="typed-input" type="text" placeholder="${escapeHtml(flow.t('typedPlaceholder'))}" autocomplete="off" />
          <button class="typed-send-btn" type="submit">${escapeHtml(flow.t('send'))}</button>
        </form>
        <button id="cardsBackBtn" class="big-action-btn secondary-btn" type="button">🎙️ ${escapeHtml(flow.t('restartBtn'))}</button>
      </section>
    `;

    document.querySelectorAll('.situation-card-btn').forEach((btn) => {
      btn.addEventListener('click', () => flow.selectCard(btn.dataset.situation));
    });
    document.getElementById('cardsTypedForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const val = document.getElementById('cardsTypedInput').value.trim();
      if (val) flow.handleUserInput(val, 1.0);
    });
    document.getElementById('cardsBackBtn').addEventListener('click', () => flow.startHome());
  }

  function renderPanic() {
    const script = flow.t('panicScript');
    els.mainStage.innerHTML = `
      <section class="panic-card">
        <h2 class="stage-title" style="color:var(--negative);">🆘 ${escapeHtml(flow.t('panicTitle'))}</h2>
        <a class="big-action-btn panic-call-btn" href="tel:112">
          ${escapeHtml(flow.t('panicCall'))}
        </a>
        <ol class="panic-script">
          ${script.map((line) => `<li>${escapeHtml(line)}</li>`).join('')}
        </ol>
        <button id="panicBackBtn" class="big-action-btn secondary-btn" type="button">← ${escapeHtml(flow.t('restartBtn'))}</button>
      </section>
    `;
    document.getElementById('panicBackBtn').addEventListener('click', () => flow.startHome());
  }

  function openSayItModal(statement) {
    els.sayItStatement.textContent = statement;
    els.sayItModal.classList.remove('hidden');
  }

  els.sayItCloseBtn.addEventListener('click', () => {
    els.sayItModal.classList.add('hidden');
  });

  els.panicBtn.addEventListener('click', () => flow.triggerPanic());

  els.langChips.forEach((chip) => {
    chip.addEventListener('click', () => flow.setLanguage(chip.dataset.lang));
  });

  function showDemoPanel(show) {
    els.demoPanel.classList.toggle('hidden', !show);
  }

  if (new URLSearchParams(window.location.search).get('demo') === '1') {
    showDemoPanel(true);
  }

  let pressTimer = null;
  els.logoBtn.addEventListener('pointerdown', () => {
    pressTimer = setTimeout(() => showDemoPanel(true), 650);
  });
  els.logoBtn.addEventListener('pointerup', () => clearTimeout(pressTimer));
  els.logoBtn.addEventListener('pointerleave', () => clearTimeout(pressTimer));
  els.logoBtn.addEventListener('click', () => flow.startHome());
  els.demoCloseBtn.addEventListener('click', () => showDemoPanel(false));

  els.demoButtons.innerHTML = DEMO_PHRASES.map(
    (p, idx) => `<button class="demo-phrase-btn" data-idx="${idx}" type="button">${escapeHtml(p.label)}</button>`
  ).join('');

  els.demoButtons.addEventListener('click', (e) => {
    const btn = e.target.closest('.demo-phrase-btn');
    if (!btn) return;
    const item = DEMO_PHRASES[Number(btn.dataset.idx)];
    if (!item) return;
    if (item.simulateNoise) {
      flow.handleRecognitionFailure('no-speech');
    } else {
      flow.handleUserInput(item.text, 0.95);
    }
  });

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./service-worker.js', { scope: './' }).catch(() => {});
  }

  render(flow.state);
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

init();
