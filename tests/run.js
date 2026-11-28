#!/usr/bin/env node
import fs from 'fs';

globalThis.window = {
  SpeechRecognition: null,
  webkitSpeechRecognition: null,
  location: { search: '', href: '' },
  open: () => {},
};
globalThis.document = { hidden: false, addEventListener() {} };

const { classifyTopic } = await import('../js/classifier.js');
const { ConversationFlow } = await import('../js/flow.js');

const topics = JSON.parse(fs.readFileSync('./data/topics.json', 'utf8')).topics;
const kb = JSON.parse(fs.readFileSync('./data/knowledge.json', 'utf8'));
const phrases = JSON.parse(fs.readFileSync('./tests/phrases.json', 'utf8'));

let passed = 0;
let failed = 0;

console.log('=== 1. Phrase Classification Tests ===');
for (const tc of phrases) {
  const res = classifyTopic(tc.text, topics);
  const gotSit = res.situation;
  const gotTopic = res.topic?.id || null;
  const ok = gotSit === tc.situation && gotTopic === tc.topic;
  if (ok) {
    passed += 1;
    console.log(`PASS | ${tc.topic} | "${tc.text}"`);
  } else {
    failed += 1;
    console.log(`FAIL | expected ${tc.situation}/${tc.topic}, got ${gotSit}/${gotTopic} | "${tc.text}"`);
  }
}

console.log(`\nPhrase Score: ${passed}/${phrases.length} passed, ${failed} failed\n`);

console.log('=== 2. Multi-Turn Session, Short Flow & Silent Checks ===');
const mockListener = {
  abort() {},
  async unlockAudioContext() {},
  async listen() { return { text: '', confidence: 0, reason: 'silence' }; },
};

const flow = new ConversationFlow({
  listener: mockListener,
  knowledge: kb,
  topics,
  onStateChange: () => {},
});

let sessionPassed = 0;
let sessionTotal = 0;
function assert(cond, msg) {
  sessionTotal += 1;
  if (cond) {
    sessionPassed += 1;
    console.log('PASS |', msg);
  } else {
    console.log('FAIL |', msg);
  }
}

// Sequence A: strong wages -> strong police -> landlord (deposit) -> landlord (utilities)
await flow.handleUserInput('Do mahine se pagaar nahi mili, paisa baki hai', 0.95);
assert(
  flow.state.screen === 'answer' && flow.state.skippedConfirm === true && flow.state.situation === 'wages' && flow.state.topicId === 'wages.unpaid' && flow.state.slots.duration === '2 mahine',
  'SeqA-1: strong wages.unpaid skips confirm directly to answer with duration=2 mahine'
);

await flow.handleUserInput('Police ne raste mein roka hai', 0.95);
assert(
  flow.state.screen === 'answer' && flow.state.situation === 'police' && flow.state.topicId === 'police.stopped' && flow.state.slots.duration === null,
  'SeqA-2: strong police.stopped switches cleanly and duration slot did NOT leak'
);

await flow.handleUserInput('Landlord deposit nahi de raha', 0.95);
const depositEntry = flow.getEntry();

await flow.handleUserInput('Makan malik ne bijli kaat di', 0.95);
const utilEntry = flow.getEntry();
assert(depositEntry.label !== utilEntry.label && depositEntry.whatToSay !== utilEntry.whatToSay, 'SeqA-3: deposit vs bijli produce completely different answers');

// Sequence B: weak match confirms -> yes -> documents follow-up -> cost follow-up -> naya -> fraud
await flow.handleUserInput('pagaar ka masla hai', 0.95);
assert(flow.state.screen === 'confirm' && flow.state.situation === 'wages', 'SeqB-1: weak match shows confirmation card');
flow.confirmYes();
assert(flow.state.screen === 'answer', 'SeqB-2: confirmYes shows answer');

await flow.handleUserInput('Thekedaar phone nahi utha raha', 0.95);
assert(flow.state.topicId === 'wages.contractor' && flow.state.screen === 'answer', 'SeqB-3: wages.contractor matched');

await flow.handleUserInput('kaunse documents chahiye?', 0.95);
assert(flow.state.screen === 'answer' && flow.state.focusedField === 'documents', 'SeqB-4: documents follow-up stayed in context');

await flow.handleUserInput('free hai?', 0.95);
assert(flow.state.screen === 'answer' && flow.state.focusedField === 'cost', 'SeqB-5: cost follow-up stayed in context');

await flow.handleUserInput('naya', 0.95);
assert(flow.state.screen === 'home' && flow.state.situation === null && flow.state.topicId === null, 'SeqB-6: "naya" cleared all context');

await flow.handleUserInput('UPI se mere paise kat gaye', 0.95);
assert(flow.state.situation === 'fraud' && flow.state.topicId === 'fraud.upi' && flow.state.focusedField === null, 'SeqB-7: fraud.upi started clean after reset');

// Verify zero speechSynthesis or Audio playback anywhere in index.html or js/
const appFiles = ['index.html', 'js/voice.js', 'js/listener.js', 'js/classifier.js', 'js/flow.js', 'js/ui.js', 'service-worker.js'];
const hasSoundCall = appFiles.some((f) => {
  const txt = fs.readFileSync(f, 'utf8');
  return /\b(speechSynthesis\.speak|new Audio|AudioPlayer)\b/.test(txt);
});
assert(!hasSoundCall, 'Silent check: zero speechSynthesis.speak, new Audio, or AudioPlayer in app code');

console.log(`\nSession Score: ${sessionPassed}/${sessionTotal} passed`);
if (failed > 0 || sessionPassed < sessionTotal) {
  process.exit(1);
}
