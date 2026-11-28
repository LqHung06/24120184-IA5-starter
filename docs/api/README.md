# Reviews API Specification

This directory defines the contract for the IA#5 Reviews API. All endpoints under `/api` speak JSON (`Content-Type: application/json`), except `204 No Content` responses which return no body. Where implementation and specification disagree, this specification wins.

## Endpoints

| Method | Path | What it does |
|---|---|---|
| `GET` | `/api/health` | Health check returning `{"ok": true}` |
| `GET` | `/api/products/:id/reviews` | List reviews for a product, newest first, paginated |
| `POST` | `/api/products/:id/reviews` | Add a review to a product |
| `GET` | `/api/products/:id/rating` | Return the review count and rounded average rating of a product |
| `DELETE` | `/api/reviews/:id` | Remove one review by id |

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

Every error response from every endpoint — including malformed JSON, oversized payloads, unsupported HTTP methods, and unknown `/api` routes (never Express's HTML error page) — uses `Content-Type: application/json` and has this exact shape:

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

- `error.code`: one of the codes listed below.
- `error.message`: a non-empty, human-readable sentence.
- `error.fields`: appears **only** when `error.code` is `VALIDATION`; maps each invalid request field (or query parameter) to a non-empty string error message, omitting valid fields.

| `code` | HTTP Status | `fields` allowed? | When used |
|---|---|---|---|
| `VALIDATION` | `400` | Yes (required) | One or more request body fields or query parameters violate validation rules |
| `INVALID_JSON` | `400` | No | Request body is malformed JSON syntax |
| `NOT_FOUND` | `404` | No | Unknown product id, unknown/already-deleted review id, or unknown path under `/api` |
| `METHOD_NOT_ALLOWED` | `405` | No | Unsupported HTTP method sent to an existing `/api` path (e.g., `PUT /api/reviews/r1`) |
| `CONFLICT` | `409` | No | Duplicate review by the same author on the same product |
| `PAYLOAD_TOO_LARGE` | `413` | No | Request JSON body exceeds the `8 KB` (`8192`-byte) limit |
| `INTERNAL` | `500` | No | Unexpected internal server error (never triggered by client input errors) |

**Request processing order:**
1. Route matching under `/api`: known path with unsupported method → `405 METHOD_NOT_ALLOWED`; unknown path → `404 NOT_FOUND`.
2. JSON body parsing (`POST` with `application/json`, max `8 KB` / `8192` bytes): oversized body → `413 PAYLOAD_TOO_LARGE`; malformed JSON → `400 INVALID_JSON`.
3. Product existence check (`GET .../reviews`, `POST .../reviews`, `GET .../rating`): unknown product `:id` → `404 NOT_FOUND` (checked before query or body validation, so e.g. `GET /api/products/kimono/reviews?limit=abc` returns `404 NOT_FOUND`).
4. Query/body validation → `400 VALIDATION`.
5. Duplicate author check (`POST`) → `409 CONFLICT`.

## Decisions (D1–D5)

- **D1 (Invalid `limit` or `page`):** Any supplied `limit` that is not a canonical whole integer string without leading zeros (`/^[1-9]\d*$/`) from `1` to `50` or any supplied `page` that is not a canonical whole integer string without leading zeros (`/^[1-9]\d*$/`) `>= 1` (`0`, `-1`, `abc`, `2.5`, `100`, `050`, `01`, or empty string) returns `400 VALIDATION` with a message in `error.fields` for each invalid parameter (shown in `reviews.md` under *GET /api/products/:id/reviews — Example 3 (D1)*).
- **D2 (`text` missing, empty, or padded):** The `text` field in `POST` is optional (stored as `""` when omitted or empty after trimming), and when provided as a string its leading and trailing whitespace is trimmed before checking the 500-character limit and storing (shown in `reviews.md` under *POST /api/products/:id/reviews — Example 2 (D2)* and *Example 3 (D2)*).
- **D3 (Author case sensitivity for R7):** Author uniqueness per product is compared case-insensitively after trimming leading and trailing whitespace (`"An"` and `"an"` are treated as the same author), while the stored `author` keeps the trimmed casing of the accepted request (shown in `reviews.md` under *POST /api/products/:id/reviews — Example 6 (D3)*).
- **D4 (`average` with no reviews):** When a product has `0` reviews (`count: 0`), `average` is `null` (shown in `reviews.md` under *GET /api/products/:id/rating — Example 2 (D4)*).
- **D5 (Unknown product with invalid body):** A `POST /api/products/:id/reviews` request for an unknown product id returns `404 NOT_FOUND` even when the JSON body violates R5 validation rules, because product existence is checked before body field validation, whereas malformed JSON syntax (`400 INVALID_JSON`) or oversized payloads (`413 PAYLOAD_TOO_LARGE`) still fail during body parsing (shown in `reviews.md` under *POST /api/products/:id/reviews — Example 7 (D5)*).

## Verification / Done Means

In addition to `npm test` (`24/24` checks) and `node tools/contract-check.mjs` (both default and `--strict-values`, `0 FAIL line(s)` on a freshly started server), verify these edge conditions:
- A JSON body exceeding `8 KB` (`8192` bytes, e.g., `200 KB`) on `POST /api/products/cap/reviews` returns `413 PAYLOAD_TOO_LARGE` in `R2` JSON shape, never `500`.
- Unsupported HTTP methods on existing paths (`PUT /api/products/cap/reviews`, `PUT /api/reviews/r1`) return `405 METHOD_NOT_ALLOWED` in `R2` JSON shape.
- An unknown product with invalid query parameters (`GET /api/products/kimono/reviews?limit=abc`) returns `404 NOT_FOUND` before query validation.
- Leading-zero pagination parameters (`?limit=050`, `?page=01`) return `400 VALIDATION`.
- An unknown `/api` path (`GET /api/nope`) returns `404 NOT_FOUND` in `R2` JSON shape.

## Changes

- `2026-11-28`: Added `413 PAYLOAD_TOO_LARGE` (`8 KB` JSON body limit), `405 METHOD_NOT_ALLOWED` for unsupported HTTP methods on existing `/api` paths, explicit request processing/validation order, strict no-leading-zero rule (`/^[1-9]\d*$/`) in D1, and the `Verification / Done Means` edge-case checklist after discovering that a `200 KB` body returned `500 INTERNAL` and edge rules were unspecified.
