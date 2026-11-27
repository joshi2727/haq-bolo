/**
 * flow.js — Conversation state machine for Haq Bolo
 * States: home | listening | confirm | followup | answer | cards | panic
 */

import {
  classifyText,
  parseConfirmation,
  parseVoiceCommand,
  detectDanger,
  detectInputLanguage,
} from './classifier.js';

export const UI_STRINGS = {
  hi: {
    greeting: 'नमस्ते। बताइए क्या हुआ?',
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
    changeLangBtn: 'भाषा बदलें',
    talkToPersonBtn: 'असली व्यक्ति से बात करें',
    restartBtn: 'नया सवाल पूछें',
    cardsTitle: 'अपनी समस्या चुनें',
    disclaimer: '⚖️ यह कानूनी जानकारी (legal awareness) है, कानूनी सलाह नहीं।',
    privacy: '🔒 आपकी आवाज़ आपके ब्राउज़र की स्पीच सेवा से प्रोसेस होती है। Haq Bolo इसे सेव नहीं करता।',
    panicTitle: 'आपातकालीन मदद (Emergency)',
    panicCall: '📞 अभी 112 पर कॉल करें',
    panicScript: [
      'अभी 112 पर कॉल करें। शांत रहें।',
      '112 पर अपनी सही जगह (लोकेशन) बताएं।',
      'बिना पढ़े या समझे किसी कागज़ पर साइन न करें।'
    ],
    micDeniedNotice: 'माइक की अनुमति नहीं मिली। आप नीचे लिखकर पूछ सकते हैं या कार्ड चुन सकते हैं।',
    micUnsupportedNotice: 'इस ब्राउज़र में वॉइस इनपुट उपलब्ध नहीं है। आप नीचे लिखें या कार्ड चुनें।',
    voiceMissingNotice: 'आपके फ़ोन में इस भाषा की आवाज़ (TTS) नहीं है, इसलिए टेक्स्ट दिखाया जा रहा है।',
  },
  en: {
    greeting: 'Namaste. Tell me what happened.',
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
    repeatBtn: 'Replay',
    slowBtn: 'Slow down',
    changeLangBtn: 'Change language',
    talkToPersonBtn: 'Talk to a real person',
    restartBtn: 'Start Again',
    cardsTitle: 'Choose your situation',
    disclaimer: '⚖️ This is legal awareness, not legal advice.',
    privacy: '🔒 Your voice is processed by your browser\'s speech service. Haq Bolo does not save it.',
    panicTitle: 'Emergency Help',
    panicCall: '📞 Call 112 Now',
    panicScript: [
      'Call 112 now. Stay calm.',
      'Tell them your exact location.',
      'Do not sign any blank or unread paper.'
    ],
    micDeniedNotice: 'Microphone permission was denied. Please allow mic in browser settings, or type/tap a card below.',
    micUnsupportedNotice: 'Voice input is not supported in this browser. You can type or tap a card below.',
    voiceMissingNotice: 'Your device has no voice installed for this language. Text is shown on screen.',
  },
  mr: {
    greeting: 'नमस्कार। काय झाले ते सांगा.',
    micLabel: 'बोलण्यासाठी दाबा',
    listeningLabel: 'ऐकत आहे...',
    transcriptPlaceholder: 'तुम्ही जे बोलाल ते येथे दिसेल...',
    typedPlaceholder: 'किंवा येथे टाइप करा (उदा. पगार मिळाला नाही)...',
    send: 'पाठवा',
    silencePrompt: 'मी ऐकत आहे. तुम्ही बोलू शकता.',
    noiseRetry: 'आवाज स्पष्ट आला नाही. कृपया शांत ठिकाणी जाऊन पुन्हा बोला.',
    confirmTitle: 'मी बरोबर समजलो का?',
    yesBtn: 'हो, बरोबर आहे',
    noBtn: 'नाही, चूक आहे',
    retryAsk: 'ठीक आहे, कृपया वेगळ्या शब्दांत पुन्हा सांगा.',
    followup1: 'ही समस्या कामाबद्दल आणि पगाराबद्दल आहे का, की घर/भाड्याबद्दल?',
    followup2: 'ही समस्या किती दिवसांपासून सुरू आहे?',
    outOfScope: 'हा विषय माझ्या यादीत नाही. मोफत कायदेशीर मदतीसाठी 15100 वर कॉल करा.',
    rightsTitle: 'तुमचे हक्क',
    sayTitle: 'काय बोलावे',
    nextTitle: 'पुढे काय करावे',
    sayItBtn: 'माझ्या बदल्यात बोला (Say it for me)',
    shareBtn: 'WhatsApp वर पाठवा',
    repeatBtn: 'पुन्हा ऐका',
    slowBtn: 'हळू ऐका',
    restartBtn: 'नवीन प्रश्न विचारा',
    cardsTitle: 'तुमची समस्या निवडा',
    disclaimer: '⚖️ ही कायदेशीर माहिती (legal awareness) आहे, कायदेशीर सल्ला नाही.',
    privacy: '🔒 तुमचा आवाज ब्राउझरच्या स्पीच सेवेद्वारे प्रक्रिया केला जातो. Haq Bolo तो सेव्ह करत नाही.',
    panicTitle: 'आणीबाणी मदत (Emergency)',
    panicCall: '📞 112 वर कॉल करा',
    panicScript: [
      'शांत राहा आणि दीर्घ श्वास घ्या.',
      '112 वर तुमचे अचूक ठिकाण (लोकेशन) सांगा.',
      'न वाचता कोणत्याही कागदावर सही करू नका.'
    ],
    micDeniedNotice: 'माइकची परवानगी मिळाली नाही. तुम्ही खाली टाइप करू शकता किंवा कार्ड निवडू शकता.',
    micUnsupportedNotice: 'या ब्राउझरमध्ये व्हॉइस इनपुट उपलब्ध नाही. खाली टाइप करा किंवा कार्ड निवडा.',
    voiceMissingNotice: 'तुमच्या फोनमध्ये या भाषेचा आवाज (TTS) नाही, त्यामुळे मजकूर दाखवला आहे.',
  },
  ta: {
    greeting: 'வணக்கம். என்ன நடந்தது என்று சொல்லுங்கள்.',
    micLabel: 'பேச அழுத்தவும்',
    listeningLabel: 'கேட்கிறேன்...',
    transcriptPlaceholder: 'நீங்கள் பேசுவது இங்கே தெரியும்...',
    typedPlaceholder: 'அல்லது இங்கே தட்டச்சு செய்யுங்கள்...',
    send: 'அனுப்பு',
    silencePrompt: 'நான் கேட்கிறேன். நீங்கள் பேசலாம்.',
    noiseRetry: 'குரல் தெளிவாக இல்லை. அமைதியான இடத்தில் இருந்து மீண்டும் பேசுங்கள்.',
    confirmTitle: 'நான் சரியாக புரிந்துகொண்டேனா?',
    yesBtn: 'ஆம், சரி',
    noBtn: 'இல்லை, தவறு',
    retryAsk: 'சரி, வேறு வார்த்தைகளில் மீண்டும் சொல்லுங்கள்.',
    followup1: 'இது வேலை மற்றும் சம்பளம் பற்றியதா, அல்லது வீடு/வாடகை பற்றியதா?',
    followup2: 'இந்தப் பிரச்சனை எவ்வளவு நாட்களாக நடக்கிறது?',
    outOfScope: 'இந்த விஷயம் என் பட்டியலில் இல்லை. இலவச சட்ட உதவிக்கு 15100-ஐ அழைக்கவும்.',
    rightsTitle: 'உங்கள் உரிமைகள்',
    sayTitle: 'என்ன சொல்ல வேண்டும்',
    nextTitle: 'அடுத்து என்ன செய்வது',
    sayItBtn: 'எனக்காக பேசு (Say it for me)',
    shareBtn: 'WhatsApp-ல் பகிர்',
    repeatBtn: 'மீண்டும் கேள்',
    slowBtn: 'மெதுவாக கேள்',
    restartBtn: 'புதிதாக தொடங்கு',
    cardsTitle: 'உங்கள் பிரச்சனையை தேர்ந்தெடுக்கவும்',
    disclaimer: '⚖️ இது சட்ட விழிப்புணர்வு மட்டுமே, சட்ட ஆலோசனை அல்ல.',
    privacy: '🔒 உங்கள் குரல் உலாவியின் பேச்சு சேவையால் செயலாக்கப்படுகிறது. Haq Bolo சேமிப்பதில்லை.',
    panicTitle: 'அவசர உதவி (Emergency)',
    panicCall: '📞 112-ஐ அழைக்கவும்',
    panicScript: [
      'அமைதியாக இருங்கள்.',
      '112-ல் உங்கள் சரியான இடத்தைச் சொல்லுங்கள்.',
      'படிக்காமல் எந்த காகிதத்திலும் கையெழுத்திட வேண்டாம்.'
    ],
    micDeniedNotice: 'மைக் அனுமதி மறுக்கப்பட்டது. கீழே தட்டச்சு செய்யவும் அல்லது கார்டை தட்டவும்.',
    micUnsupportedNotice: 'இந்த உலாவியில் குரல் உள்ளீடு இல்லை. கீழே தட்டச்சு செய்யவும் அல்லது கார்டை தட்டவும்.',
    voiceMissingNotice: 'இந்த மொழிக்கான குரல் உங்கள் சாதனத்தில் இல்லை. உரை திரையில் காட்டப்படுகிறது.',
  },
  te: {
    greeting: 'నమస్కారం. ఏం జరిగిందో చెప్పండి.',
    micLabel: 'మాట్లాడటానికి నొక్కండి',
    listeningLabel: 'వింటున్నాను...',
    transcriptPlaceholder: 'మీరు మాట్లాడేది ఇక్కడ కనిపిస్తుంది...',
    typedPlaceholder: 'లేదా ఇక్కడ టైప్ చేయండి...',
    send: 'పంపు',
    silencePrompt: 'నేను వింటున్నాను. మీరు మాట్లాడవచ్చు.',
    noiseRetry: 'గొంతు స్పష్టంగా వినిపించలేదు. ప్రశాంతమైన చోట మళ్ళీ ప్రయత్నించండి.',
    confirmTitle: 'నేను సరిగ్గా అర్థం చేసుకున్నానా?',
    yesBtn: 'అవును, సరైనది',
    noBtn: 'కాదు, తప్పు',
    retryAsk: 'సరే, దయచేసి వేరే మాటల్లో మళ్ళీ చెప్పండి.',
    followup1: 'ఇది ఉద్యోగం మరియు జీతం గురించా, లేదా ఇల్లు/అద్దె గురించా?',
    followup2: 'ఈ సమస్య ఎంతకాలంగా జరుగుతోంది?',
    outOfScope: 'ఈ విషయం నా జాబితాలో లేదు. ఉచిత న్యాయ సహాయం కోసం 15100 కు కాల్ చేయండి.',
    rightsTitle: 'మీ హక్కులు',
    sayTitle: 'ఏమి చెప్పాలి',
    nextTitle: 'తర్వాత ఏమి చేయాలి',
    sayItBtn: 'నా బదులు చెప్పు (Say it for me)',
    shareBtn: 'WhatsApp లో పంపండి',
    repeatBtn: 'మళ్ళీ వినండి',
    slowBtn: 'నెమ్మదిగా వినండి',
    restartBtn: 'మళ్ళీ ప్రారంభించండి',
    cardsTitle: 'మీ సమస్యను ఎంచుకోండి',
    disclaimer: '⚖️ ఇది న్యాయ అవగాహన మాత్రమే, న్యాయ సలహా కాదు.',
    privacy: '🔒 మీ వాయిస్ మీ బ్రౌజర్ స్పీచ్ సేవ ద్వారా ప్రాసెస్ అవుతుంది. Haq Bolo సేవ్ చేయదు.',
    panicTitle: 'అత్యవసర సహాయం (Emergency)',
    panicCall: '📞 112 కు కాల్ చేయండి',
    panicScript: [
      'ప్రశాంతంగా ఉండండి.',
      '112 కు మీ ఖచ్చితమైన లోకేషన్ చెప్పండి.',
      'చదవకుండా ఏ కాగితంపైనా సంతకం చేయకండి.'
    ],
    micDeniedNotice: 'మైక్ అనుమతి లేదు. మీరు క్రింద టైప్ చేయవచ్చు లేదా కార్డును ఎంచుకోవచ్చు.',
    micUnsupportedNotice: 'ఈ బ్రౌజర్‌లో వాయిస్ ఇన్‌పుట్ లేదు. క్రింద టైప్ చేయండి లేదా కార్డును ఎంచుకోండి.',
    voiceMissingNotice: 'ఈ భాషకు మీ ఫోన్‌లో వాయిస్ లేదు. టెక్స్ట్ స్క్రీన్‌పై చూపబడుతోంది.',
  },
  bn: {
    greeting: 'নমস্কার। কী হয়েছে বলুন।',
    micLabel: 'বলতে চাপ দিন',
    listeningLabel: 'শুনছি...',
    transcriptPlaceholder: 'আপনি যা বলবেন এখানে দেখা যাবে...',
    typedPlaceholder: 'অথবা এখানে লিখুন (যেমন: মালিক বেতন দিচ্ছে না)...',
    send: 'পাঠান',
    silencePrompt: 'আমি শুনছি। আপনি বলতে শুরু করতে পারেন।',
    noiseRetry: 'কথা পরিষ্কার শোনা যায়নি। একটু শান্ত জায়গায় গিয়ে আবার বলুন।',
    confirmTitle: 'আমি কি ঠিক বুঝেছি?',
    yesBtn: 'হ্যাঁ, ঠিক',
    noBtn: 'না, ভুল',
    retryAsk: 'ঠিক আছে, দয়া করে অন্যভাবে আবার বলুন কী হয়েছে।',
    followup1: 'এটা কি কাজ ও বেতন নিয়ে, নাকি বাড়ি/ভাড়া নিয়ে?',
    followup2: 'এই সমস্যা কতদিন ধরে চলছে?',
    outOfScope: 'এই বিষয়টি আমার তালিকায় নেই। বিনামূল্যে আইনি সাহায্যের জন্য 15100-এ কল করুন।',
    rightsTitle: 'আপনার অধিকার',
    sayTitle: 'কী বলবেন',
    nextTitle: 'এরপর কী করবেন',
    sayItBtn: 'আমার হয়ে বলুন (Say it for me)',
    shareBtn: 'WhatsApp-এ পাঠান',
    repeatBtn: 'আবার শুনুন',
    slowBtn: 'ধীরে শুনুন',
    changeLangBtn: 'ভাষা বদলান',
    talkToPersonBtn: 'সরাসরি কথা বলুন',
    restartBtn: 'আবার শুরু করুন',
    cardsTitle: 'আপনার সমস্যা বেছে নিন',
    disclaimer: '⚖️ এটি আইনি সচেতনতা, আইনি পরামর্শ নয়।',
    privacy: '🔒 আপনার কথা ব্রাউজারের স্পিচ সার্ভিসে প্রসেস হয়। Haq Bolo তা সেভ করে না।',
    panicTitle: 'জরুরি সাহায্য (Emergency)',
    panicCall: '📞 এখনই 112-এ কল করুন',
    panicScript: [
      'এখনই 112-এ কল করুন। শান্ত থাকুন।',
      'আপনার সঠিক ঠিকানা বা লোকেশন বলুন।',
      'না পড়ে কোনো সাদা কাগজে সই করবেন না।'
    ],
    micDeniedNotice: 'মাইকের অনুমতি মেলেনি। নিচে লিখুন বা কার্ড বেছে নিন।',
    micUnsupportedNotice: 'এই ব্রাউজারে ভয়েস ইনপুট নেই। নিচে লিখুন বা কার্ড বেছে নিন।',
    voiceMissingNotice: 'আপনার ফোনে এই ভাষার ভয়েস নেই। স্ক্রিনে লেখা দেখানো হচ্ছে।',
  },
  kn: {
    greeting: 'ನಮಸ್ಕಾರ. ಏನಾಯಿತು ಹೇಳಿ.',
    micLabel: 'ಮಾತನಾಡಲು ಒತ್ತಿರಿ',
    listeningLabel: 'ಕೇಳುತ್ತಿದ್ದೇನೆ...',
    transcriptPlaceholder: 'ನೀವು ಹೇಳುವುದು ಇಲ್ಲಿ ಕಾಣಿಸುತ್ತದೆ...',
    typedPlaceholder: 'ಅಥವಾ ಇಲ್ಲಿ ಟೈಪ್ ಮಾಡಿ (ಉದಾ: ಸಂಬಳ ಕೊಟ್ಟಿಲ್ಲ)...',
    send: 'ಕಳುಹಿಸಿ',
    silencePrompt: 'ನಾನು ಕೇಳುತ್ತಿದ್ದೇನೆ. ನೀವು ಮಾತನಾಡಬಹುದು.',
    noiseRetry: 'ಧ್ವನಿ ಸ್ಪಷ್ಟವಾಗಿಲ್ಲ. ದಯವಿಟ್ಟು ಶಾಂತ ಜಾಗದಲ್ಲಿ ಮತ್ತೆ ಹೇಳಿ.',
    confirmTitle: 'ನಾನು ಸರಿಯಾಗಿ ಅರ್ಥಮಾಡಿಕೊಂಡಿದ್ದೇನೆಯೇ?',
    yesBtn: 'ಹೌದು, ಸರಿ',
    noBtn: 'ಇಲ್ಲ, ತಪ್ಪು',
    retryAsk: 'ಸರಿ, ದಯವಿಟ್ಟು ಬೇರೆ ಪದಗಳಲ್ಲಿ ಮತ್ತೆ ಹೇಳಿ.',
    followup1: 'ಇದು ಕೆಲಸ ಮತ್ತು ಸಂಬಳದ ಬಗ್ಗೆನಾ, ಅಥವಾ ಮನೆ/ಬಾಡಿಗೆ ಬಗ್ಗೆನಾ?',
    followup2: 'ಈ ಸಮಸ್ಯೆ ಎಷ್ಟು ದಿನದಿಂದ ನಡೆಯುತ್ತಿದೆ?',
    outOfScope: 'ಈ ವಿಷಯ ನನ್ನ ಪಟ್ಟಿಯಲ್ಲಿ ಇಲ್ಲ. ಉಚಿತ ಕಾನೂನು ನೆರವಿಗಾಗಿ 15100 ಗೆ ಕರೆ ಮಾಡಿ.',
    rightsTitle: 'ನಿಮ್ಮ ಹಕ್ಕುಗಳು',
    sayTitle: 'ಏನು ಹೇಳಬೇಕು',
    nextTitle: 'ಮುಂದೆ ಏನು ಮಾಡಬೇಕು',
    sayItBtn: 'ನನ್ನ ಪರವಾಗಿ ಹೇಳು (Say it for me)',
    shareBtn: 'WhatsApp ನಲ್ಲಿ ಹಂಚಿ',
    repeatBtn: 'ಮತ್ತೆ ಕೇಳಿ',
    slowBtn: 'ನಿಧಾನವಾಗಿ ಕೇಳಿ',
    changeLangBtn: 'ಭಾಷೆ ಬದಲಿಸಿ',
    talkToPersonBtn: 'ನೇರವಾಗಿ ಮಾತನಾಡಿ',
    restartBtn: 'ಮತ್ತೆ ಪ್ರಾರಂಭಿಸಿ',
    cardsTitle: 'ನಿಮ್ಮ ಸಮಸ್ಯೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ',
    disclaimer: '⚖️ ಇದು ಕಾನೂನು ಅರಿವು ಮಾತ್ರ, ಕಾನೂನು ಸಲಹೆಯಲ್ಲ.',
    privacy: '🔒 ನಿಮ್ಮ ಧ್ವನಿ ಬ್ರೌಸರ್ ಸ್ಪೀಚ್ ಸೇವೆಯಿಂದ ಪ್ರಕ್ರಿಯೆಗೊಳ್ಳುತ್ತದೆ. Haq Bolo ಉಳಿಸುವುದಿಲ್ಲ.',
    panicTitle: 'ತುರ್ತು ಸಹಾಯ (Emergency)',
    panicCall: '📞 ಈಗಲೇ 112 ಗೆ ಕರೆ ಮಾಡಿ',
    panicScript: [
      'ಈಗಲೇ 112 ಗೆ ಕರೆ ಮಾಡಿ. ಶಾಂತವಾಗಿರಿ.',
      'ನಿಮ್ಮ ಸರಿಯಾದ ಸ್ಥಳವನ್ನು ತಿಳಿಸಿ.',
      'ಓದದೆ ಯಾವುದೇ ಖಾಲಿ ಕಾಗದಕ್ಕೆ ಸಹಿ ಹಾಕಬೇಡಿ.'
    ],
    micDeniedNotice: 'ಮೈಕ್ ಅನುಮತಿ ಇಲ್ಲ. ಕೆಳಗೆ ಟೈಪ್ ಮಾಡಿ ಅಥವಾ ಕಾರ್ಡ್ ಆಯ್ಕೆಮಾಡಿ.',
    micUnsupportedNotice: 'ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಧ್ವನಿ ಇನ್‌ಪುಟ್ ಇಲ್ಲ. ಕೆಳಗೆ ಟೈಪ್ ಮಾಡಿ ಅಥವಾ ಕಾರ್ಡ್ ಆಯ್ಕೆಮಾಡಿ.',
    voiceMissingNotice: 'ಈ ಭಾಷೆಯ ಧ್ವನಿ ನಿಮ್ಮ ಫೋನ್‌ನಲ್ಲಿಲ್ಲ. ಪಠ್ಯವನ್ನು ತೋರಿಸಲಾಗಿದೆ.',
  },
  gu: {
    greeting: 'નમસ્તે. શું થયું તે કહો.',
    micLabel: 'બોલવા માટે દબાવો',
    listeningLabel: 'સાંભળું છું...',
    transcriptPlaceholder: 'તમે જે બોલશો તે અહીં દેખાશે...',
    typedPlaceholder: 'અથવા અહીં લખો (દા.ત. પગાર આપ્યો નથી)...',
    send: 'મોકલો',
    silencePrompt: 'હું સાંભળું છું. તમે બોલવાનું શરૂ કરી શકો છો.',
    noiseRetry: 'અવાજ સ્પષ્ટ સંભળાયો નહીં. શાંત જગ્યાએ જઈને ફરી બોલો.',
    confirmTitle: 'શું હું બરાબર સમજ્યો?',
    yesBtn: 'હા, સાચું છે',
    noBtn: 'ના, ખોટું છે',
    retryAsk: 'સારું, કૃપા કરીને બીજા શબ્દોમાં ફરીથી કહો.',
    followup1: 'આ વાત કામ અને પગાર વિશે છે, કે ઘર/ભાડા વિશે?',
    followup2: 'આ સમસ્યા કેટલા સમયથી ચાલી રહી છે?',
    outOfScope: 'આ વિષય મારી યાદીમાં નથી. મફત કાનૂની મદદ માટે 15100 પર કૉલ કરો.',
    rightsTitle: 'તમારા અધિકારો',
    sayTitle: 'શું બોલવું',
    nextTitle: 'આગળ શું કરવું',
    sayItBtn: 'મારા વતી બોલો (Say it for me)',
    shareBtn: 'WhatsApp પર મોકલો',
    repeatBtn: 'ફરી સાંભળો',
    slowBtn: 'ધીમે સાંભળો',
    changeLangBtn: 'ભાષા બદલો',
    talkToPersonBtn: 'વાત કરો (Call)',
    restartBtn: 'નવું પૂછો',
    cardsTitle: 'તમારી સમસ્યા પસંદ કરો',
    disclaimer: '⚖️ આ કાનૂની જાણકારી છે, કાનૂની સલાહ નથી.',
    privacy: '🔒 તમારો અવાજ બ્રાઉઝરની સ્પીચ સેવા દ્વારા પ્રોસેસ થાય છે. Haq Bolo તેને સેવ કરતું નથી.',
    panicTitle: 'તાત્કાલિક મદદ (Emergency)',
    panicCall: '📞 અત્યારે જ 112 પર કૉલ કરો',
    panicScript: [
      'અત્યારે જ 112 પર કૉલ કરો. શાંત રહો.',
      'તમારું ચોક્ಕસ સરનામું કે લોકેશન જણાવો.',
      'વાંચ્યા વગર કોઈ કોરા કાગળ પર સહી ન કરો.'
    ],
    micDeniedNotice: 'માઇકની મંજૂરી મળી નથી. નીચે લખો અથવા કાર્ડ પસંદ કરો.',
    micUnsupportedNotice: 'આ બ્રાઉઝરમાં વૉઇસ ઇનપુટ નથી. નીચે લખો અથવા કાર્ડ પસંદ કરો.',
    voiceMissingNotice: 'તમારા ફોનમાં આ ભાષાનો અવાજ નથી. લખાણ સ્ક્રીન પર બતાવ્યું છે.',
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
  constructor({ voice, audio, listener, knowledge, onStateChange }) {
    this.voice = voice;
    this.audio = audio;
    this.listener = listener;
    this.knowledge = knowledge;
    this.onStateChange = onStateChange;

    this.state = {
      screen: 'home', // home | listening | confirm | followup | answer | cards | panic
      lang: 'hi',
      handsFree: false,
      isListening: false,
      isSpeakingNow: false,
      noisyMode: false,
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

  speakId(id, opts = {}) {
    if (this.audio) {
      return this.audio.speak(id, { lang: this.state.lang, ...opts });
    }
    return Promise.resolve();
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
    this.listener?.abort();
    this.voice.stopListening();
    this.audio?.stop();
    this.voice.setLanguage(lang);
    this.setState({
      lang,
      isListening: false,
      notice: '',
    });
    if (this.state.screen === 'home') {
      this.speakId('ui.greet', { lang });
    } else if (this.state.screen === 'answer' && this.state.situation) {
      this.presentAnswer(true);
    }
  }

  async startHome() {
    this.listener?.abort();
    this.voice.stopListening();
    this.audio?.stop();
    this.setState({
      screen: 'home',
      isListening: false,
      isSpeakingNow: false,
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
    this.audio?.unlock();
    await this.listener?.unlockAudioContext();
    this.setState({ handsFree: true, notice: '' });
    if (this.state.screen === 'home') {
      await this.speakId('ui.greet');
    }
    this.beginListening('story');
  }

  async beginListening(mode = null) {
    const listenMode = mode || (this.state.screen === 'confirm' || this.state.screen === 'followup' ? 'yesno' : 'story');
    // Wait 300ms after audio ends so we never listen to ourselves
    await new Promise((r) => setTimeout(r, 300));
    if (!this.state.handsFree && this.state.screen === 'home') return;

    this.setState({
      screen: this.state.screen === 'confirm' ? 'confirm' : 'listening',
      isListening: true,
      isSpeakingNow: false,
      interim: '',
    });

    const result = await this.listener.listen({ mode: listenMode, lang: this.state.lang });
    this.setState({ isListening: false, isSpeakingNow: false });

    if (result.reason === 'error') {
      if (result.errorType === 'aborted') return;
      this.handleRecognitionFailure(result.errorType || 'no-speech');
      return;
    }

    if (result.reason === 'silence') {
      this.handleSilence();
      return;
    }

    await this.handleUserInput(result.text, result.confidence);
  }

  async handleUserInput(text, confidence = 1.0) {
    const clean = String(text || '').trim();
    if (!clean) {
      this.handleRecognitionFailure('no-speech');
      return;
    }

    // Low confidence check: only reject if NO keywords/confirmation/command matched
    if (confidence > 0 && confidence < 0.3) {
      const quickClassify = classifyText(clean);
      const quickConf = parseConfirmation(clean);
      const quickCmd = parseVoiceCommand(clean);
      if (!quickClassify.situation && quickConf === 'unclear' && !quickCmd) {
        this.handleRecognitionFailure('low-confidence');
        return;
      }
    }

    // Danger words immediately trigger Panic Mode
    if (detectDanger(clean)) {
      this.triggerPanic();
      return;
    }

    const detectedLang = detectInputLanguage(clean);
    if (detectedLang && detectedLang !== this.state.lang) {
      this.voice.setLanguage(detectedLang);
      this.setState({ lang: detectedLang });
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
      const qId = nextCount === 1 ? 'ui.followup.1' : 'ui.followup.2';
      this.setState({ screen: 'followup', followupCount: nextCount });
      await this.speakId(qId);
      if (this.state.handsFree) this.beginListening();
      return;
    }

    // Out of scope after follow-ups -> honest message + 15100 + cards
    this.setState({ screen: 'cards' });
    await this.speakId('ui.outofscope');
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
    if (reason === 'unsupported' || reason === 'network') {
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
      await this.speakId('ui.noise');
      if (this.state.handsFree) this.beginListening();
    } else {
      this.setState({ screen: 'cards', handsFree: false });
      await this.speakId('ui.cards');
    }
  }

  async handleSilence() {
    if (this.state.screen !== 'listening' && this.state.screen !== 'confirm') return;
    this.voice.stopListening();
    await this.speakId('ui.silence');
    if (this.state.handsFree) this.beginListening();
  }

  async askConfirmation(situation) {
    const entry = this.getEntry(situation);
    if (!entry) return;
    this.setState({ screen: 'confirm', situation });
    await this.speakId(`${situation}.confirm`);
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
      await this.speakId('ui.cards');
      return;
    }
    this.setState({ screen: 'listening' });
    await this.speakId('ui.retry');
    if (this.state.handsFree) this.beginListening();
  }

  async selectCard(situation) {
    this.audio?.unlock();
    this.listener?.abort();
    this.voice.stopListening();
    this.audio?.stop();
    this.setState({ situation, rejections: 0, noiseFailures: 0, isListening: false });
    await this.presentAnswer(true);
  }

  async presentAnswer(speakOut = true) {
    const entry = this.getEntry();
    if (!entry) return;
    const sit = this.state.situation;
    this.setState({ screen: 'answer' });
    if (!speakOut) return;

    // Speak only Your Rights automatically; user can ask or tap for What to Say / What to Do Next
    this.audio?.preload([`${sit}.say`, `${sit}.next`], this.state.lang);
    await this.speakId(`${sit}.rights`);
    if (this.state.handsFree && this.state.screen === 'answer') {
      this.beginListening('yesno');
    }
  }

  async handleVoiceCommand(cmd) {
    const sit = this.state.situation;
    if (cmd === 'say' && sit) {
      await this.speakId(`${sit}.say`);
      if (this.state.handsFree && this.state.screen === 'answer') {
        this.beginListening('yesno');
      }
    } else if (cmd === 'next' && sit) {
      await this.speakId(`${sit}.next`);
      if (this.state.handsFree && this.state.screen === 'answer') {
        this.beginListening('yesno');
      }
    } else if (cmd === 'repeat') {
      await this.presentAnswer(true);
    } else if (cmd === 'slow') {
      const slow = !this.state.slowMode;
      this.audio?.setSlowMode(slow);
      this.voice.setSlowMode(slow);
      this.setState({ slowMode: slow });
      await this.presentAnswer(true);
    } else if (cmd === 'restart') {
      await this.startHome();
    } else if (cmd === 'language') {
      const order = ['hi', 'en', 'mr', 'ta', 'te', 'bn', 'kn', 'gu'];
      const next = order[(order.indexOf(this.state.lang) + 1) % order.length];
      this.setLanguage(next);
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
    this.audio?.unlock();
    this.listener?.abort();
    this.voice.stopListening();
    this.audio?.stop();
    this.setState({ screen: 'panic', handsFree: false, isListening: false });
    await this.speakId('ui.panic');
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
