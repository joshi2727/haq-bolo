# Answer Specificity & Session State Audit (`AUDIT-ANSWERS.md`)

## Reproduction Sequence (`wages -> police -> landlord -> follow-up`)

| Step | Input / Action | Screen | State Variables Observed | Bug / Leak Found |
|---|---|---|---|---|
| 1 | `"Do mahine se pagaar nahi mili, thekedaar phone nahi utha raha"` → `confirmYes()` | `confirm` → `answer` | `situation: 'wages'`, `lastDuration: '2 mahine'`, `followupCount: 0` | Sets `lastDuration: '2 mahine'`; no `topic` or `slots` object; no `turnId`. |
| 2 | `"Police ne mujhe roka hai"` → `confirmYes()` | `confirm` → `answer` | `situation: 'police'`, **`lastDuration: '2 mahine'`**, `rejections: 0` | **`lastDuration` leaked from Step 1 (Wages) into Police.** `followupCount`, `noiseFailures`, and pending timers/listeners are not reset by a unified `startTurn()`. |
| 3a | `"Landlord deposit nahi de raha"` → `confirmYes()` | `confirm` → `answer` | `situation: 'landlord'`, `entryLabel: 'मकान मालिक / किराया / डिपॉज़िट'`, **`lastDuration: '2 mahine'`** | Same generic landlord answer; `lastDuration` still leaked. |
| 3b | `"Makan malik ne bijli kaat di"` → `confirmYes()` | `confirm` → `answer` | `situation: 'landlord'`, `entryLabel: 'मकान मालिक / किराया / डिपॉज़िट'`, **`lastDuration: '2 mahine'`** | **Bug 1 (Same Answer):** Identical title, rights, whatToSay, and nextStep as deposit! |
| 4 | `"kaunse documents chahiye?"` | **`followup`** (`followupCount: 1`) | `situation: 'landlord'`, `followupCount: 1`, **`lastDuration: '2 mahine'`** | **Bug 2 (Broken follow-up):** Question-type (`documents`) is not detected on the answer screen; drops into `followup1` (*"job or rent?"*) instead of answering what proof/documents to keep. Answer screen also lacks a typed input box and "Ask another question" / "New problem" buttons. |

## Exact Variables & Flags Not Reset / Missing
- `lastDuration` (never cleared between unrelated questions)
- `followupCount`, `noiseFailures`, `rejections` (only partially reset on `startHome` or `selectCard`, not on a new typed/demo/voice question)
- `handsFree`, `slowMode` / `turnId` (no `turnId` guard after `await speak()` / `await listen()` / `setTimeout`, so stale async callbacks can mutate state or start listening after a new turn began)
- `topic`, `slots` (`duration`, `amount`, `who`) — missing completely

## Planned Changes
1. **Session & `startTurn()` (`js/flow.js`, `js/ui.js`)**: Single `session` object (`turnId`, `situation`, `topic`, `slots`, `lang`, `noiseFailures`, `rejections`, `followupCount`, `handsFree`), unified `startTurn({ keepContext })`, stale-turn guards after every `await`, and unified typed + mic + demo entry point. Add "Ask another question" / "New problem" + follow-up input on the answer screen.
2. **Topic-level Knowledge Base (`data/topics.json`)**: Restructure into `situation -> topics` covering all 28+ specific topics across all 5 situations (each with `id`, `title`, `keywords`, `confirm`, `rights` [3 points], `whatToSay`, `nextStep`, `documents`, `cost`, `timeNote`, `helpline`, and `// TODO_VERIFY`), in `hi`, `en`, `mr` (plus fallback/entries for `ta`, `te`, `bn`, `kn`, `gu`).
3. **Topic, Question-Type & Slot Engine (`js/classifier.js`, `js/flow.js`)**: Weighted keyword + Levenshtein topic scoring, clarifying question when top 2 topics are close, question-type detection (`rights`, `say`, `documents`, `cost`, `time`, `who`, `next`), slot extraction (`duration`, `amount`, `who`) with dynamic personalized opening line spoken via fallback TTS, and context-aware follow-ups.
4. **Automated Tests (`tests/phrases.json`, `tests/run.js`)**: 45+ phrases + multi-turn session leak tests, plus `?demo=1` browser check.
