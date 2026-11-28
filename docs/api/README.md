# Reviews API Specification

This directory defines the contract for the IA#5 Reviews API. All endpoints under `/api` speak JSON (`Content-Type: application/json`), except `204 No Content` and `HEAD` responses which return no body. Where implementation and specification disagree, this specification wins.

## Endpoints

| Method | Path | What it does |
|---|---|---|
| `GET` | `/api/health` | Health check returning `{"ok": true}` |
| `GET` | `/api/products/:id/reviews` | List reviews for a product, newest first, paginated |
| `POST` | `/api/products/:id/reviews` | Add a review to a product |
| `GET` | `/api/products/:id/rating` | Return the review count and rounded average rating of a product |
| `DELETE` | `/api/reviews/:id` | Remove one review by id |

**Routing conventions:**
- **Trailing slashes:** Trailing slashes on the five documented `/api` route paths are normalized identically to the path without a trailing slash (for example, `GET /api/health/` behaves identically to `GET /api/health`).
- **`HEAD` requests:** Routes that accept `GET` (`/api/health`, `/api/products/:id/reviews`, `/api/products/:id/rating`) also accept `HEAD` via Express default handling (`200` with headers and no response body); routes without `GET` (`/api/reviews/:id`) reject `HEAD` with `405 METHOD_NOT_ALLOWED`.
- **`OPTIONS` requests:** `OPTIONS` requests to any of the four documented `/api` route patterns are rejected with `405 METHOD_NOT_ALLOWED` and the route's `Allow` header.

## Data Model (R1, R3)

Products are the fixed eight items exported by `src/data.js` (`tshirt`, `hoodie`, `somi`, `cap`, `tote`, `socks`, `jacket`, `scarf`). Reviews are stored in memory only and reset on every server restart to `SEED_REVIEWS` (`r1` and `r2` on `cap`; `r3` on `tote`).

Each review object has **exactly** these six fields:

| Field | Type | Set by | Description |
|---|---|---|---|
| `id` | `string` | Server | Unique review identifier; never reused after deletion (seed ids: `r1`, `r2`, `r3`) |
| `productId` | `string` | Server | Product id taken from the `:id` URL parameter |
| `author` | `string` | Client | Reviewer name, trimmed of leading/trailing whitespace (`1`–`60` characters) |
| `rating` | `number` | Client | Whole JSON integer from `1` to `5` |
| `text` | `string` | Client | Review comment, trimmed of leading/trailing whitespace (`0`–`500` characters; `""` if omitted) |
| `createdAt` | `string` | Server | Creation timestamp as an ISO 8601 UTC string (e.g. `2026-11-17T08:00:00.000Z`) |

## Error Shape and Request Processing Order (R2, R10–R12)

Every error response from every endpoint — including malformed JSON, oversized payloads, unsupported media types/encodings, unsupported HTTP methods, and unknown `/api` routes (never Express's HTML error page and never raw library exception messages) — uses `Content-Type: application/json` and has this exact shape:

```json
{
  "error": {
    "code": "VALIDATION",
    "message": "One sentence describing the error for a human.",
    "fields": {
      "rating": "Must be a whole number from 1 to 5."
    }
  }
}
```

- `error.code`: **only** one of the eight codes declared in the table below (no undeclared codes).
- `error.message`: a non-empty, static human-readable sentence owned by the server (never raw decompression or parser exception strings such as `"Unknown frame descriptor"`).
- `error.fields`: appears **only** when `error.code` is `VALIDATION`; maps each invalid request field (or query parameter) to a non-empty string error message, omitting valid fields.

| `code` | HTTP Status | `fields` allowed? | When used |
|---|---|---|---|
| `VALIDATION` | `400` | Yes (required) | One or more request body fields or query parameters violate validation rules |
| `INVALID_JSON` | `400` | No | Request body on `POST` is malformed JSON syntax or a corrupt/undecodable compressed payload |
| `NOT_FOUND` | `404` | No | Unknown product id, unknown/already-deleted review id, or unknown path under `/api` |
| `METHOD_NOT_ALLOWED` | `405` | No | Unsupported HTTP method sent to an existing `/api` path (must include RFC 9110 `Allow` header) |
| `CONFLICT` | `409` | No | Duplicate review by the same author on the same product |
| `PAYLOAD_TOO_LARGE` | `413` | No | Request JSON body on `POST` exceeds the `8 KB` (`8192`-byte) limit |
| `UNSUPPORTED_MEDIA_TYPE` | `415` | No | `POST` `Content-Type` media type is not `application/json`, or `Content-Encoding`/charset is unsupported |
| `INTERNAL` | `500` | No | Unexpected internal server error (never triggered by client input errors) |

**Request processing order (strictly enforced):**
1. **Route & method matching under `/api` (before any body parsing):**
   - Unknown `/api` path → `404 NOT_FOUND` (even if a request body contains malformed JSON).
   - Existing `/api` path with unsupported HTTP method → `405 METHOD_NOT_ALLOWED` with an RFC 9110 `Allow` header (`/api/health`: `GET, HEAD`; `/api/products/:id/reviews`: `GET, HEAD, POST`; `/api/products/:id/rating`: `GET, HEAD`; `/api/reviews/:id`: `DELETE`), even if the request carries an oversized or malformed body.
   - `GET`, `HEAD`, and `DELETE` routes **never** parse a request body; e.g., `GET /api/products/cap/reviews` with malformed JSON returns `200`, and `DELETE /api/reviews/r3` with malformed JSON returns `204`.
2. **`POST` header & body parsing (only on `POST /api/products/:id/reviews`):**
   - `Content-Type` media type (ignoring parameters such as `; charset=utf-8`) must be `application/json`; otherwise → `415 UNSUPPORTED_MEDIA_TYPE`.
   - `Content-Encoding` supports `identity`, `gzip`, `deflate`, `br`, and (on Node `22+` with zlib zstd support) `zstd`; unsupported encodings or charsets → `415 UNSUPPORTED_MEDIA_TYPE`. Corrupt/undecodable streams for a supported encoding → `400 INVALID_JSON` with a static server message. (Note: `Content-Encoding: zstd` returns `415` on Node `20` and `400` on Node `22+` when given plain uncompressed JSON.)
   - Decompressed JSON body size exceeding `8 KB` (`8192` bytes) → `413 PAYLOAD_TOO_LARGE`.
   - Malformed JSON syntax → `400 INVALID_JSON`.
3. **Product existence check (`GET .../reviews`, `POST .../reviews`, `GET .../rating`):**
   - Unknown product `:id` → `404 NOT_FOUND` (checked before query or body validation, so e.g. `GET /api/products/kimono/reviews?limit=abc` returns `404 NOT_FOUND`).
4. **Query / body field validation** → `400 VALIDATION`.
5. **Duplicate author check (`POST`)** → `409 CONFLICT`.

## Decisions (D1–D5)

- **D1 (Invalid `limit` or `page`):** Any supplied `limit` that is not a canonical whole integer string without leading zeros (`/^[1-9]\d*$/`) from `1` to `50` or any supplied `page` that is not a canonical whole integer string without leading zeros (`/^[1-9]\d*$/`) `>= 1` (`0`, `-1`, `abc`, `2.5`, `100`, `050`, `01`, or empty string) returns `400 VALIDATION` with a message in `error.fields` for each invalid parameter (shown in `reviews.md` under *GET /api/products/:id/reviews — Example 3 (D1)*).
- **D2 (`text` missing, empty, or padded):** The `text` field in `POST` is optional (stored as `""` when omitted or empty after trimming), and when provided as a string its leading and trailing whitespace is trimmed before checking the 500-character limit and storing (shown in `reviews.md` under *POST /api/products/:id/reviews — Example 2 (D2)* and *Example 3 (D2)*).
- **D3 (Author case sensitivity for R7):** Author uniqueness per product is compared case-insensitively after trimming leading and trailing whitespace (`"An"` and `"an"` are treated as the same author), while the stored `author` keeps the trimmed casing of the accepted request (shown in `reviews.md` under *POST /api/products/:id/reviews — Example 6 (D3)*).
- **D4 (`average` with no reviews):** When a product has `0` reviews (`count: 0`), `average` is `null` (shown in `reviews.md` under *GET /api/products/:id/rating — Example 2 (D4)*).
- **D5 (Unknown product with invalid body):** A `POST /api/products/:id/reviews` request for an unknown product id returns `404 NOT_FOUND` even when the JSON body violates R5 validation rules, because product existence is checked before body field validation, whereas wrong `Content-Type` (`415`), oversized payloads (`413`), or malformed JSON syntax (`400 INVALID_JSON`) still fail during step 2 body parsing (shown in `reviews.md` under *POST /api/products/:id/reviews — Example 7 (D5)*).

## Verification / Done Means

In addition to `npm test` (`24/24` checks) and `node tools/contract-check.mjs` (both default and `--strict-values`, `0 FAIL line(s)` on a freshly started server), verify these edge conditions:
- Request processing order:
  - `PUT /api/products/cap/reviews` with a `200 KB` body → `405 METHOD_NOT_ALLOWED` with `Allow: GET, HEAD, POST` (not `413`).
  - `PUT /api/reviews/r1` with malformed JSON → `405 METHOD_NOT_ALLOWED` with `Allow: DELETE` (not `400`).
  - `GET /api/nope` with malformed JSON → `404 NOT_FOUND` (not `400`).
  - `GET /api/products/cap/reviews` with malformed JSON → `200` (`GET` never parses a JSON body).
  - `DELETE /api/reviews/r3` with malformed JSON → `204` (`DELETE` never parses a JSON body).
- `OPTIONS /api/products/cap/reviews` → `405 METHOD_NOT_ALLOWED` with `Allow: GET, HEAD, POST`.
- `POST /api/products/cap/reviews` with a `200 KB` JSON body → `413 PAYLOAD_TOO_LARGE` (never `500`).
- `POST /api/products/cap/reviews` with `Content-Type: text/plain` → `415 UNSUPPORTED_MEDIA_TYPE`.
- `POST /api/products/cap/reviews` with `Content-Encoding: br` and plain JSON body → `400 INVALID_JSON` with a static server message (never leaking library text like `"Decompression failed"`). Note: `Content-Encoding: zstd` depends on Node's zlib support (`415` on Node 20, `400` on Node 22+), so `br` is the deterministic decompression check.
- `HEAD /api/health` → `200` (no body); `GET /api/health/` → `200 {"ok": true}`.
- `GET /api/products/kimono/reviews?limit=abc` → `404 NOT_FOUND` before query validation; `?limit=050&page=01` → `400 VALIDATION`.

## Changes

- `2026-11-28`: Added `413 PAYLOAD_TOO_LARGE` (`8 KB` JSON body limit), `405 METHOD_NOT_ALLOWED` for unsupported HTTP methods on existing `/api` paths, explicit request processing/validation order, strict no-leading-zero rule (`/^[1-9]\d*$/`) in D1, and the `Verification / Done Means` edge-case checklist after discovering that a `200 KB` body returned `500 INTERNAL` and edge rules were unspecified.
- `2026-11-28`: Clarified strict order so route/method matching precedes `POST`-only JSON parsing (`GET`/`DELETE` never parse request bodies), declared `415 UNSUPPORTED_MEDIA_TYPE` (`Content-Type` and `Content-Encoding`/charset), banned undeclared error codes and raw library messages in error responses, added RFC 9110 `Allow` header requirement on `405`, documented `HEAD` and trailing-slash normalization, and added the four request-order edge cases to `Verification / Done Means`.
- `2026-11-28`: Clarified `zstd` Node-version dependence (`415` on Node 20 vs `400` on Node 22+) using `br` as the fixed decompression check in `Verification / Done Means`, explicitly documented `OPTIONS` returning `405` with `Allow`, and documented `DELETE` ignoring malformed JSON bodies (`204`).
