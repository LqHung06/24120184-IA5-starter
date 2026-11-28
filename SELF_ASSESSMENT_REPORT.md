# SELF_ASSESSMENT_REPORT — IA#5

| # | Criterion | Marks claimed | Evidence | Not fully verified |
|---|---|---|---|---|
| 1 | The spec — `docs/api/` | 25 / 25 | `docs/api/README.md` (5-endpoint table, 6-field schema with types and owners, `R2` error shape & status/code table noting `fields` is `VALIDATION`-only, decisions `D1`–`D5` each one decisive sentence naming its example, `## Changes`); `docs/api/reviews.md` (request and answer tables for all 5 endpoints, `R2`–`R12` rules, sequential `http` examples, `text` block for `R12`, `## Changes`). | None — every rubric item `a`–`q` is written in `docs/api/`. |
| 2 | The examples run — `contract-check` against your server | 15 / 15 | Freshly started server (`npm start` / `node src/server.js`): `node tools/contract-check.mjs` → `23/23 examples answered as written; 0 FAIL line(s)`, `PASS README.md every endpoint in the table has an example (5/5)`. `node tools/contract-check.mjs --strict-values` on a freshly restarted server → `23/23 examples answered as written; 0 FAIL line(s)` with zero value mismatches. Examples cover `400`/`404`/`409` on `POST`, `400`/`404` on list, `404` on rating, `404` on `DELETE`, `R11` malformed JSON, and `D1`–`D5`. | None. |
| 3 | The given checks — `checks/` | 25 / 25 | `npm test` (`node --test --test-reporter=spec checks/reviews.test.js`) → `ℹ tests 24`, `ℹ pass 24`, `ℹ fail 0` (`C1`–`C24`). `git diff 2860d08 -- checks tools src/data.js package.json` produces empty output. | None. |
| 4 | Spec first, code second — the commit history | 15 / 15 | `git log --reverse --name-only`: `2860d08` (`starter`, untouched 11 starter files) → `08c7221` (complete `docs/api/README.md` and `docs/api/reviews.md` before any `src/` commit) → `61e71e2` (`PROMPT.md` committed before `src/` code) → `6e69ab3` (`src/app.js`, `src/reviews.js`). `git diff 08c7221 -- docs/api` is empty, so `## Changes` has no post-code entries. | None. |
| 5 | `PROMPT.md` — the spec handed to the assistant | 10 / 10 | `PROMPT.md` Section 1 records the exact prompt naming `docs/api/` as authoritative where anything disagrees, listing protected files (`checks/`, `tools/`, `src/data.js`, `docs/api/`, `package.json` dependencies/`test` script, no new dependency), asking the assistant to stop and ask if unclear, and defining done (`npm test` + `contract-check` clean). | None. |
| 6 | `AI-LOG.md` | 10 / 10 | `AI-LOG.md` Entries 1–2 cover both the spec draft (`2860d08` → `08c7221`) and the implementation (`61e71e2` → `6e69ab3`), naming the tool, verbatim requests, files changed, and the exact verification commands run under `Changed`/`Rejected`. Matches `PROMPT.md` and git history. | None. |

**Total claimed: 100 / 100**

## What I did not manage

- The `500 INTERNAL` fallback branch in the global Express error handler (`src/app.js`) was verified by code review rather than triggered by a simulated runtime exception.
- `R12` (`GET /api/nope`) was verified via automated check `C24` in `npm test` rather than a separate manual `curl` invocation.
