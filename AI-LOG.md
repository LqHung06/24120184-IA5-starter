# AI-LOG

Tool: Antigravity (Gemini 4)

## 1. Draft the API specification from the brief (spec first)
- **Commit before:** `2860d08` (`starter`)
- **Commit after:** `08c7221` (`spec: add reviews API specification in docs/api`)
- **Request:**
  > Read brief-ia5.md, README.md, and src/data.js. Do not edit src/, checks/, tools/, or package.json. Draft docs/api/README.md and docs/api/reviews.md covering all requirements R1–R12 and decisions D1–D5 (D1: 400 VALIDATION for out-of-range/non-integer limit or page; D2: text optional, trimmed, defaults to ""; D3: case-insensitive author uniqueness after trim; D4: average is null when count is 0; D5: unknown product returns 404 before body validation). Include request and answer tables for all five endpoints, sequential http examples matching a fresh server, a text block for R12, and empty ## Changes sections.
- **Result:** Created `docs/api/README.md` (5-endpoint table, 6-field review schema, `R2` error shape and status/code table, decisions `D1`–`D5` with named examples, empty `## Changes`) and `docs/api/reviews.md` (request and answer tables for all 5 endpoints, 23 sequential `http` examples on a fresh server, `text` block for `R12`, empty `## Changes`). No files in `src/`, `checks/`, `tools/`, or `package.json` were modified.
- **Changed:** none — verified by reviewing `docs/api/README.md` and `docs/api/reviews.md` against `brief-ia5.md` (`R1`–`R12`, `D1`–`D5`) and running `node tools/contract-check.mjs` against the untouched starter server (`2860d08`), which confirmed clean spec parsing and `5/5` endpoint coverage (`PASS README.md every endpoint in the table has an example (5/5)`; `1/23` passing on `GET /api/health` and `22` failing on unimplemented routes as expected before writing `src/`).
- **Rejected:** none — no protected files or `src/` files were touched.

## 2. Implement the Reviews API from `docs/api/`
- **Commit before:** `61e71e2` (`prompt: record initial implementation request in PROMPT.md`, committing `PROMPT.md` before any `src/` code)
- **Commit after:** `6e69ab3` (`feat: implement reviews API from docs/api spec`)
- **Request:**
  > Implement the Reviews API in src/ strictly following docs/api/README.md and docs/api/reviews.md as the authoritative specification; wherever anything else disagrees, docs/api/ wins. Do not modify checks/, tools/, src/data.js, docs/api/, or the dependencies and test script in package.json, and do not add any new npm dependency. Stop and ask me instead of guessing if any part of docs/api/ is unclear. Keep src/server.js reading process.env.PORT (default 3001). Done means all 24 checks in `npm test` pass and `node tools/contract-check.mjs` (including with `--strict-values`) against a freshly started server finishes with 0 FAIL line(s) and full endpoint coverage.
- **Result:** Created `src/reviews.js` (in-memory store cloned from `SEED_REVIEWS`, monotonic non-reused `r4+` ids, query and body validators reporting all invalid fields together, case-insensitive duplicate author check after trimming, 2-decimal rounded rating average with `null` when empty) and updated `src/app.js` (Express 5 routes for all 5 endpoints, `express.json()` malformed JSON handler returning `400 INVALID_JSON`, `/api` 404 JSON catch-all, and JSON error handler).
- **Changed:** none — verified after the implementation by running:
  - `npm test`: `ℹ tests 24`, `ℹ pass 24`, `ℹ fail 0` (`C1`–`C24`);
  - `node tools/contract-check.mjs` on a freshly started server: `23/23 examples answered as written; 0 FAIL line(s)` and `PASS README.md every endpoint in the table has an example (5/5)`;
  - `node tools/contract-check.mjs --strict-values` on a freshly started server: `23/23 examples answered as written; 0 FAIL line(s)` with zero value mismatch notes;
  - `git diff 2860d08 -- checks tools src/data.js package.json` (empty) and `git diff 08c7221 -- docs/api` (empty).
- **Rejected:** none — all constraints held (`src/data.js`, `src/server.js`, `docs/api/`, `checks/`, `tools/`, and `package.json` remained unchanged).
