/**
 * classifier.js — Deterministic, local multilingual keyword + Levenshtein scorer
 * Zero external AI calls. Handles Devanagari, Roman Hinglish, English (and later mr/ta/te).
 */

export function normalizeText(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[.,!?।॥"'()\-:/\\]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function levenshtein(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const dp = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = 0; i <= a.length; i++) dp[i][0] = i;
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }
  return dp[a.length][b.length];
}

const SITUATION_KEYWORDS = {
  wages: [
    'pagaar', 'pagar', 'paisa', 'paise', 'salary', 'tankhwah', 'tankhwa',
    'mazdoori', 'majdoori', 'majduri', 'thekedaar', 'thekedar', 'contractor',
    'malik', 'maalik', 'seth', 'vetan', 'kamai', 'wages', 'wage', 'unpaid',
    'pay', 'hold', 'cut', 'katti', 'kaat', 'bonus', 'overtime', 'diwali',
    'sambalam', 'kooli', 'jeetham', 'beton', 'majuri', 'pagar', 'sambala',
    'पगार', 'तनख्वाह', 'मजदूरी', 'मज़दूरी', 'मजुरी', 'ठेकेदार', 'मालिक', 'सैलरी', 'वेतन',
    'संबलम', 'சம்பளம்', 'கூலி', 'జీతం', 'కూలీ',
    'বেতন', 'মজুরি', 'টাকা', 'সংবளம்', 'ಸಂಬಳ', 'ಕೂಲಿ', 'પગાર', 'મજૂરી'
  ],
  police: [
    'police', 'thana', 'thaana', 'chowki', 'daroga', 'hawaldar', 'constable',
    'arrest', 'giraftar', 'giraftaar', 'hirasat', 'detain', 'roka', 'rok',
    'challan', 'lockup', 'fir', 'paper', 'sign', 'blank', 'kaval', 'polisu',
    'पुलिस', 'थाना', 'चौकी', 'गिरफ्तार', 'हिरासत', 'रोका', 'लॉकअप', 'पोलीस',
    'போலீஸ்', 'காவல்துறை', 'పోలీసు', 'అరెస్ట్',
    'পুলিশ', 'থানা', 'গ্রেপ্তার', 'ಪೊಲೀಸ್', 'ಠಾಣೆ', 'પોલીસ', 'થાણું'
  ],
  landlord: [
    'landlord', 'makan', 'makaan', 'malik', 'kiraya', 'kirayedar', 'rent',
    'deposit', 'security', 'evict', 'eviction', 'khali', 'khaali', 'ghar',
    'room', 'kamra', 'bijli', 'paani', 'electricity', 'water', 'notice',
    'bhade', 'gharmalak', 'vaadagai', 'addee', 'illu', 'bhada', 'badi', 'mane',
    'मकान', 'किराया', 'किराएदार', 'डिपॉजिट', 'खाली', 'घर', 'कमरा', 'बिजली',
    'घरमालक', 'भाडे', 'वाडगै', 'வாடகை', 'வீடு', 'అద్దె', 'ఇల్లు',
    'বাড়িওয়ালা', 'ভাড়া', 'ಮನೆ', 'ಬಾಡಿಗೆ', 'મકાન', 'ભાડું', 'ડિપોઝિટ'
  ],
  fraud: [
    'upi', 'gpay', 'phonepe', 'paytm', 'fraud', 'scam', 'dhokha', 'dhoka',
    'kat gaye', 'kat gaya', 'deducted', 'otp', 'link', 'bank', 'account',
    'cyber', 'online', 'refund', 'defective', 'faulty', 'consumer', 'kharab',
    'fasavnuk', 'mosadi', 'mosam', 'thagi', 'protarona', 'vanchanai',
    'नकली', 'धोखा', 'धोखाधड़ी', 'ठगी', 'बैंक', 'खाते', 'ऑनलाइन', 'यूपीआई',
    'फसवणूक', 'मोसडी', 'மோசடி', 'வங்கி', 'మోసం', 'బ్యాంక్',
    'প্রতারণা', 'ব্যাংক', 'ಮೋಸ', 'ಬ್ಯಾಂಕ್', 'છેતરપિંડી', 'બેંક'
  ],
  harassment: [
    'maarpeet', 'marpeet', 'domestic', 'violence', 'husband', 'pati', 'sasural',
    'harass', 'harassment', 'chedchad', 'chhedchhad', 'workplace', 'boss',
    'abuse', 'galat', 'badtameezi', 'safety', 'woman', 'mahila', 'child',
    'marahan', 'chhal', 'thollai', 'vedhimpu', 'nirjaton', 'himse', 'tras',
    'मारपीट', 'घरेलू', 'हिंसा', 'उत्पीड़न', 'छेड़छाड़', 'पति', 'महिला',
    'मारहाण', 'छळ', 'வன்முறை', 'தொல்லை', 'హింస', 'వేధింపు',
    'নির্যাতন', 'হিংসা', 'ಹಿಂಸೆ', 'ಕಿರುಕುಳ', 'હિંસા', 'ત્રાસ'
  ],
};

const YES_WORDS = [
  'haan', 'ha', 'han', 'yes', 'yeah', 'yep', 'sahi', 'thik', 'theek',
  'bilkul', 'ji', 'ho', 'aama', 'avunu', 'correct', 'right',
  'हाँ', 'हां', 'जी', 'सही', 'ठीक', 'हो', 'आमा'
];

const NO_WORDS = [
  'nahi', 'nahin', 'na', 'no', 'nope', 'galat', 'wrong', 'change', 'badlo',
  'नहीं', 'ना', 'गलत', 'नाही', 'இல்லை', 'కాదు'
];

const DANGER_WORDS = [
  'bachao', 'help', 'madad', 'marta hai', 'maarta hai', 'band kar diya',
  'locked me', 'threat', 'dhamki', 'attack', 'gun', 'knife',
  'बचाओ', 'मदद', 'मारता है', 'धमकी', 'बंद कर दिया'
];

const COMMAND_PATTERNS = [
  { cmd: 'say', words: ['what to say', 'kya bolu', 'kya bolna', 'kya bole', 'bolna hai', 'क्या बोलें', 'क्या बोलूं', 'काय बोलावे'] },
  { cmd: 'next', words: ['what to do', 'what should i do', 'now what', 'next step', 'aage kya', 'ab kya', 'kya karu', 'kya kare', 'आगे क्या', 'अब क्या', 'क्या करूं', 'पुढे काय'] },
  { cmd: 'repeat', words: ['repeat', 'phir se', 'fir se', 'dobara', 'again', 'फिर से', 'दोबारा'] },
  { cmd: 'slow', words: ['slow', 'slowly', 'dheere', 'dhire', 'aram se', 'धीरे'] },
  { cmd: 'call', words: ['call', 'phone', 'dial', 'कॉल', 'फोन'] },
  { cmd: 'share', words: ['share', 'whatsapp', 'bhejo', 'भेजो', 'शेयर'] },
  { cmd: 'restart', words: ['start again', 'naya', 'new', 'shuru', 'reset', 'नया', 'शुरू'] },
  { cmd: 'language', words: ['change language', 'bhasha', 'language', 'भाषा'] },
];

const NUMBER_WORDS = {
  aadha: 0.5, half: 0.5, 'आधा': 0.5,
  ek: 1, one: 1, 'एक': 1,
  dedh: 1.5, 'डेढ़': 1.5,
  do: 2, two: 2, 'दो': 2,
  dhai: 2.5, 'ढाई': 2.5,
  teen: 3, three: 3, 'तीन': 3,
  chaar: 4, char: 4, four: 4, 'चार': 4,
  paanch: 5, panch: 5, five: 5, 'पांच': 5, 'पाँच': 5,
  chhah: 6, che: 6, six: 6, 'छह': 6,
  saat: 7, seven: 7, 'सात': 7,
  aath: 8, eight: 8, 'आठ': 8,
  nau: 9, nine: 9, 'नौ': 9,
  das: 10, ten: 10, 'दस': 10,
  bees: 20, twenty: 20, 'बीस': 20,
  pachaas: 50, fifty: 50, 'पचास': 50,
  sau: 100, hundred: 100, 'सौ': 100,
  hazaar: 1000, hajar: 1000, thousand: 1000, 'हज़ार': 1000, 'हजार': 1000,
};

export function normalizeDurationUnit(rawUnit) {
  const u = String(rawUnit || '').toLowerCase();
  if (/^(mahine|mahina|month|months)$/.test(u) || u === 'महीने' || u === 'महिने') return 'months';
  if (/^(hafte|hafta|week|weeks)$/.test(u) || u === 'हफ्ते') return 'weeks';
  if (/^(din|day|days)$/.test(u) || u === 'दिन' || u === 'दिवस') return 'days';
  if (/^(saal|year|years)$/.test(u) || u === 'साल' || u === 'वर्ष') return 'years';
  return 'months';
}

export function extractDurationOrAmount(text) {
  const norm = normalizeText(text);
  const tokens = norm.split(' ');
  let amount = null;
  let duration = null;
  let durationParts = null;

  const digitDur = norm.match(/(\d+(?:\.\d+)?)\s*(mahine|mahina|month|months|hafte|hafta|week|weeks|din|day|days|saal|year|years|महीने|हफ्ते|दिन|साल)/);
  if (digitDur) {
    duration = `${digitDur[1]} ${digitDur[2]}`;
    durationParts = { value: Number(digitDur[1]), unit: normalizeDurationUnit(digitDur[2]) };
  }

  for (let i = 0; i < tokens.length; i++) {
    let val = NUMBER_WORDS[tokens[i]];
    if (tokens[i] === 'saade' || tokens[i] === 'साढ़े') {
      const base = NUMBER_WORDS[tokens[i + 1]];
      if (base) {
        val = base + 0.5;
        i += 1;
      }
    }
    if (val && tokens[i + 1]) {
      const next = tokens[i + 1];
      if (/^(mahine|mahina|month|months|hafte|hafta|week|weeks|din|day|days|saal|year|years)$/.test(next) || next === 'महीने' || next === 'दिन' || next === 'साल') {
        duration = `${val} ${next}`;
        durationParts = { value: val, unit: normalizeDurationUnit(next) };
      } else if (/^(hazaar|hajar|thousand|sau|hundred)$/.test(next) || next === 'हज़ार' || next === 'हजार' || next === 'सौ') {
        amount = val * NUMBER_WORDS[next];
      }
    }
  }

  return { duration, durationParts, amount };
}

export function detectDanger(text) {
  const norm = normalizeText(text);
  return DANGER_WORDS.some((w) => norm.includes(w));
}

export function parseConfirmation(text) {
  const norm = normalizeText(text);
  const tokens = norm.split(' ');
  const hasYes = tokens.some((t) => YES_WORDS.includes(t));
  const hasNo = tokens.some((t) => NO_WORDS.includes(t));
  if (hasYes && !hasNo) return 'yes';
  if (hasNo && !hasYes) return 'no';
  return 'unclear';
}

export function parseVoiceCommand(text) {
  const norm = normalizeText(text);
  for (const { cmd, words } of COMMAND_PATTERNS) {
    if (words.some((w) => norm.includes(w))) {
      return cmd;
    }
  }
  return null;
}

export function classifyText(text) {
  const norm = normalizeText(text);
  if (!norm) {
    return { situation: null, score: 0, danger: false };
  }

  const danger = detectDanger(norm);
  const tokens = norm.split(' ').filter((t) => t.length >= 2);
  const scores = {};

  for (const [situation, keywords] of Object.entries(SITUATION_KEYWORDS)) {
    let score = 0;
    for (const kw of keywords) {
      if (norm.includes(kw)) {
        score += kw.length >= 5 ? 3 : 2;
        continue;
      }
      // Light fuzzy match (Levenshtein 1-2) on tokens >= 4 chars
      if (kw.length >= 4) {
        for (const tok of tokens) {
          if (tok.length < 4) continue;
          const maxDist = kw.length >= 7 ? 2 : 1;
          if (Math.abs(tok.length - kw.length) <= maxDist && levenshtein(tok, kw) <= maxDist) {
            score += 1.5;
            break;
          }
        }
      }
    }
    scores[situation] = score;
  }

  const ranked = Object.entries(scores).sort((a, b) => b[1] - a[1]);
  const [bestSit, bestScore] = ranked[0] || [null, 0];

  return {
    situation: bestScore >= 2 ? bestSit : null,
    score: bestScore,
    scores,
    danger,
    meta: extractDurationOrAmount(norm),
  };
}

export function detectInputLanguage(text) {
  const raw = String(text || '');
  if (/[\u0980-\u09FF]/.test(raw)) return 'bn';
  if (/[\u0B80-\u0BFF]/.test(raw)) return 'ta';
  if (/[\u0C00-\u0C7F]/.test(raw)) return 'te';
  if (/[\u0C80-\u0CFF]/.test(raw)) return 'kn';
  if (/[\u0A80-\u0AFF]/.test(raw)) return 'gu';
  return null;
}

const WHO_PATTERNS = [
  { who: 'employer', words: ['thekedaar', 'thekedar', 'contractor', 'malik', 'maalik', 'boss', 'employer', 'company', 'ठेकेदार', 'मालिक', 'बॉस'] },
  { who: 'landlord', words: ['landlord', 'makan malik', 'gharmalak', 'owner', 'मकान मालिक', 'घरमालक'] },
  { who: 'police', words: ['police', 'thana', 'daroga', 'constable', 'inspector', 'पुलिस', 'थाना', 'पोलीस'] },
  { who: 'bank', words: ['bank', 'upi', 'paytm', 'gpay', 'phonepe', 'बैंक', 'यूपीआई'] },
];

const QUESTION_TYPE_PATTERNS = [
  { type: 'documents', words: ['document', 'documents', 'proof', 'saboot', 'kagaz', 'kaagaz', 'kagaj', 'evidence', 'receipt', 'papers', 'कागज़', 'कागज', 'सबूत', 'पुरावा', 'कागदपत्रे'] },
  { type: 'cost', words: ['cost', 'fee', 'fees', 'free', 'muft', 'kharcha', 'charge', 'paise lagenge', 'paisa lagega', 'kitna paisa', 'फ्री', 'मुफ़्त', 'खर्च', 'पैसे लगेंगे', 'मोफत'] },
  { type: 'time', words: ['how long', 'kitna time', 'kitne din', 'kab tak', 'deadline', 'samay', 'time limit', 'कितना समय', 'कितने दिन', 'कब तक', 'किती वेळ'] },
  { type: 'who', words: ['who to call', 'kisko call', 'kahan jaun', 'kahan jaye', 'which number', 'helpline', 'kis se baat', 'किसको कॉल', 'कहाँ जाएं', 'कुठे'] },
  { type: 'say', words: ['what to say', 'kya bolu', 'kya bolna', 'kya bole', 'bolna hai', 'क्या बोलें', 'क्या बोलूं', 'काय बोलावे'] },
  { type: 'next', words: ['what to do', 'what should i do', 'now what', 'next step', 'aage kya', 'ab kya', 'kya karu', 'kya kare', 'आगे क्या', 'अब क्या', 'क्या करूं', 'पुढे काय'] },
  { type: 'rights', words: ['rights', 'haq', 'adhikar', 'kanoon', 'नियम', 'हक', 'अधिकार', 'हक्क'] },
];

export function detectQuestionType(text) {
  const norm = normalizeText(text);
  if (!norm) return null;
  for (const { type, words } of QUESTION_TYPE_PATTERNS) {
    if (words.some((w) => norm.includes(w))) {
      return type;
    }
  }
  return null;
}

export function extractSlots(text) {
  const norm = normalizeText(text);
  const { duration, durationParts, amount } = extractDurationOrAmount(norm);
  let who = null;
  for (const item of WHO_PATTERNS) {
    if (item.words.some((w) => norm.includes(w))) {
      who = item.who;
      break;
    }
  }
  return { duration, durationParts, amount, who };
}

export function classifyTopic(text, topics = []) {
  const norm = normalizeText(text);
  if (!norm) {
    return { situation: null, topic: null, ambiguousTopics: null, score: 0, danger: false, slots: { duration: null, amount: null, who: null } };
  }

  const base = classifyText(norm);
  const slots = extractSlots(norm);
  const tokens = norm.split(' ').filter((t) => t.length >= 2);

  const scoredTopics = topics.map((topic) => {
    let score = 0;
    for (const [kw, weight] of Object.entries(topic.keywords || {})) {
      if (norm.includes(kw)) {
        score += weight;
        continue;
      }
      if (kw.length >= 4 && !kw.includes(' ')) {
        for (const tok of tokens) {
          if (tok.length < 4) continue;
          const maxDist = kw.length >= 7 ? 2 : 1;
          if (Math.abs(tok.length - kw.length) <= maxDist && levenshtein(tok, kw) <= maxDist) {
            score += Math.max(1, weight * 0.6);
            break;
          }
        }
      }
    }
    // Slight boost if topic matches base situation
    if (base.situation && topic.situation === base.situation && score > 0) {
      score += 1;
    }
    return { topic, score };
  });

  scoredTopics.sort((a, b) => b.score - a.score);
  const top1 = scoredTopics[0];
  const top2 = scoredTopics[1];

  let situation = base.situation;
  let chosenTopic = null;
  let ambiguousTopics = null;

  if (top1 && top1.score >= 3) {
    chosenTopic = top1.topic;
    if (!situation || top1.score >= 5) {
      situation = top1.topic.situation;
    }
    // Check if top 2 topics in the same situation are very close
    if (
      top2 &&
      top2.score >= 3 &&
      top2.topic.situation === top1.topic.situation &&
      top1.score - top2.score <= 1.2 &&
      top1.score < 7
    ) {
      ambiguousTopics = [top1.topic, top2.topic];
    }
  }

  return {
    situation,
    topic: chosenTopic,
    ambiguousTopics,
    score: Math.max(base.score, top1 ? top1.score : 0),
    topicScore: top1 ? top1.score : 0,
    danger: base.danger,
    slots,
  };
}
