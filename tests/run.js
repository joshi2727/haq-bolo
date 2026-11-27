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

console.log('=== 2. Multi-Turn Session & No-Leak Tests ===');
const spokenTexts = [];
const mockVoice = {
  setLanguage() {},
  setSlowMode() {},
  stopListening() {},
  stopSpeaking() {},
  async speak(t) { spokenTexts.push(t); },
};
const mockAudio = {
  unlock() {},
  stop() {},
  setSlowMode() {},
  preload() {},
  async speak(id) { spokenTexts.push(`[AUDIO:${id}]`); },
};
const mockListener = {
  abort() {},
  async unlockAudioContext() {},
  async listen() { return { text: '', confidence: 0, reason: 'silence' }; },
};

const flow = new ConversationFlow({
  voice: mockVoice,
  audio: mockAudio,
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

// Sequence A: wages -> police -> landlord (deposit) -> landlord (utilities)
await flow.handleUserInput('Do mahine se pagaar nahi mili, paisa baki hai', 0.95);
assert(flow.state.situation === 'wages' && flow.state.topicId === 'wages.unpaid' && flow.state.slots.duration === '2 mahine', 'SeqA-1: wages.unpaid with duration=2 mahine');
await flow.confirmYes();
assert(flow.state.screen === 'answer', 'SeqA-2: wages answer shown');

await flow.handleUserInput('Police ne raste mein roka hai', 0.95);
assert(flow.state.situation === 'police' && flow.state.topicId === 'police.stopped' && flow.state.slots.duration === null, 'SeqA-3: police.stopped and duration slot did NOT leak');
await flow.confirmYes();

await flow.handleUserInput('Landlord deposit nahi de raha', 0.95);
await flow.confirmYes();
const depositEntry = flow.getEntry();

await flow.handleUserInput('Makan malik ne bijli kaat di', 0.95);
await flow.confirmYes();
const utilEntry = flow.getEntry();

assert(depositEntry.label !== utilEntry.label && depositEntry.whatToSay !== utilEntry.whatToSay, 'SeqA-4: deposit vs bijli produce completely different answers');

// Sequence B: wages -> "kaunse documents chahiye?" -> "free hai?" -> "naya" -> fraud
await flow.handleUserInput('Thekedaar phone nahi utha raha', 0.95);
await flow.confirmYes();
assert(flow.state.topicId === 'wages.contractor', 'SeqB-1: wages.contractor matched');

spokenTexts.length = 0;
await flow.handleUserInput('kaunse documents chahiye?', 0.95);
assert(flow.state.screen === 'answer' && flow.state.focusedField === 'documents' && spokenTexts.length === 1, 'SeqB-2: documents follow-up stayed in context & spoke only documents');

spokenTexts.length = 0;
await flow.handleUserInput('free hai?', 0.95);
assert(flow.state.screen === 'answer' && flow.state.focusedField === 'cost' && spokenTexts.length === 1, 'SeqB-3: cost follow-up spoke only cost');

await flow.handleUserInput('naya', 0.95);
assert(flow.state.screen === 'home' && flow.state.situation === null && flow.state.topicId === null, 'SeqB-4: "naya" cleared all context');

await flow.handleUserInput('UPI se mere paise kat gaye', 0.95);
assert(flow.state.situation === 'fraud' && flow.state.topicId === 'fraud.upi' && flow.state.focusedField === null, 'SeqB-5: fraud.upi started clean after reset');

console.log(`\nSession Score: ${sessionPassed}/${sessionTotal} passed`);
if (failed > 0 || sessionPassed < sessionTotal) {
  process.exit(1);
}
