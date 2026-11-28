# PROMPT

## 1. Implement the Reviews API from `docs/api/`

Implement the Reviews API in `src/` strictly following `docs/api/README.md` and `docs/api/reviews.md` as the authoritative specification; wherever anything else disagrees, `docs/api/` wins. Do not modify `checks/`, `tools/`, `src/data.js`, `docs/api/`, or the dependencies and `test` script in `package.json`, and do not add any new npm dependency. Stop and ask me instead of guessing if any part of `docs/api/` is unclear. Keep `src/server.js` reading `process.env.PORT` (default `3001`). Done means all 24 checks in `npm test` pass and `node tools/contract-check.mjs` (including with `--strict-values`) against a freshly started server finishes with `0 FAIL line(s)` and full endpoint coverage.
