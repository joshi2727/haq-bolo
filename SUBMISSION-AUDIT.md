# Haq Bolo — Organisers' Submission Audit (`SUBMISSION-AUDIT.md`)

## 1. Organisers' Requirements Table

| # | Requirement | Status | Evidence / Location |
|---|---|---|---|
| 1 | Public GitHub repo with `docker-compose.yml` (`docker compose up`) | **Missing** | No `Dockerfile`, `nginx.conf`, `docker-compose.yml`, or `.dockerignore` yet (planned in Step 2). |
| 2 | Opens on port `3000` showing app's main screen (not default server page) | **Missing** | Planned in Step 2 (`nginx.conf` listening on `3000` + `try_files`). |
| 3 | Starts with NO secret keys and NO `.env` file | **Done** | Verified via `git grep` & `ls .env*`: zero secrets/keys in code or history; `tools/generate_audio.py` only reads `ELEVENLABS_API_KEY` optionally at build time. |
| 4 | `.env.example` with placeholder values | **Missing** | No `.env.example` yet (planned in Step 3). |
| 5 | At least ~300 lines of own code | **Done** | **4,125 lines** of HTML/CSS/JS/PWA code (**3,122 lines** of JS alone) + **4,722 lines** of JSON data (excluding `DESIGN.md`, `audio/`, and docs). |
| 6 | <= 3-minute public/unlisted YouTube demo video | **Missing** | Manual user deliverable; `DEMO_SCRIPT.md` is ready. |
| 7 | Pitch deck PDF with real selectable text | **Missing** | Manual user deliverable. |
| 8 | Optional live link (bonus) | **Missing** | Manual GitHub Pages deploy (steps in `README.md`). |

## 2. Technical Checks
- **Secrets / Keys scan**: Clean. No API keys, passwords, or `.env` files in the repo or git history. (`playToken`/`seqToken`/`speechToken` in `js/audio.js` and `js/voice.js` are local cancellation counters.)
- **Relative paths check**: Clean (`NO_ABS_PATHS`). All references in `index.html`, `js/`, `manifest.webmanifest`, and `service-worker.js` use `./` relative paths.
- **Leftover / untracked files**: `.agents/` and `skills-lock.json` are untracked in the root (should be excluded in `.dockerignore` / `.gitignore` if not needed).
- **Starts without `.env`**: Yes — 100% static client-side app; runs on any static server with zero env vars.

## 3. Source Line Counts (Own Code Only)
*(Excludes `DESIGN.md`, generated `audio/*.mp3`, `.agents/`, `skills-lock.json`, and markdown docs)*

| File | Lines |
|---|---:|
| `index.html` | 104 |
| `css/styles.css` | 881 |
| `js/audio.js` | 233 |
| `js/classifier.js` | 363 |
| `js/flow.js` | 884 |
| `js/listener.js` | 505 |
| `js/ui.js` | 642 |
| `js/voice.js` | 419 |
| `manifest.webmanifest` | 18 |
| `service-worker.js` | 76 |
| **Subtotal (App Code)** | **4,125** |
| `data/knowledge.json` | 740 |
| `data/strings.json` | 2,079 |
| `data/topics.json` | 1,903 |
| `tools/generate_audio.py` | 236 |
| `tests/run.js` | 124 |
| `tests/phrases.json` | 48 |
| **Grand Total** | **9,255** |

## 4. Planned Changes (Steps 2–5)
- **Step 2**: Add `Dockerfile`, `nginx.conf` (port `3000`, MIME types, gzip, no-cache for `service-worker.js`), `docker-compose.yml` (`3000:3000`, healthcheck), and `.dockerignore`; test with Docker (or report if Docker is unavailable).
- **Step 3**: Add `.env.example` with placeholders, verify `.gitignore` (`.env`, `node_modules`, `.DS_Store`, etc.), and confirm `tools/generate_audio.py` handles missing optional keys cleanly.
- **Step 4**: Review code formatting/readability, remove any dead code/unused files, and verify zero console/syntax errors.
- **Step 5**: Rewrite `README.md` so reviewers can run `docker compose up --build` and open `http://localhost:3000` in under a minute, with all required sections and an honest Wispr Flow placeholder.
