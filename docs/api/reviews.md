# Reviews Endpoints

All examples below are ordered to execute sequentially against a **freshly started** server seeded with `SEED_REVIEWS` (`r1` and `r2` on `cap`; `r3` on `tote`).

---

## 1. `GET /api/health`

Returns server readiness status.

### Request

No path, query, or body parameters.

### Answers

| Status | Code | When |
|---|---|---|
| `200` | — | Always, when the server is running |
| `405` | `METHOD_NOT_ALLOWED` | Request uses a method other than `GET` or `HEAD` on `/api/health` (returns `Allow: GET, HEAD`) |
| `500` | `INTERNAL` | Unexpected server error |

### Examples

#### Example 1: Health check

```http
GET /api/health
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"ok": true}
```

---

## 2. `GET /api/products/:id/reviews`

Lists reviews of one product, ordered newest first (`createdAt` descending; if timestamps match, most recently created first), paginated by `page` and `limit`. Product existence is checked before query parameter validation (`404 NOT_FOUND` takes precedence over `400 VALIDATION`).

### Request

**Path parameters**

| Name | Type | Required | Limits | Default |
|---|---|---|---|---|
| `id` | `string` | Yes | Must match a product `id` in `src/data.js` | — |

**Query parameters**

| Name | Type | Required | Limits | Default |
|---|---|---|---|---|
| `limit` | `integer` (query string) | No | Canonical whole integer string without leading zeros (`/^[1-9]\d*$/`), `1`–`50` (D1) | `10` |
| `page` | `integer` (query string) | No | Canonical whole integer string without leading zeros (`/^[1-9]\d*$/`), `>= 1` (D1) | `1` |

### Response body (`200`)

| Field | Type | Description |
|---|---|---|
| `reviews` | `array` | Page slice of review objects (newest first); `[]` when the product has no reviews or `page` is past the last page |
| `page` | `number` | Current page number (`>= 1`) |
| `limit` | `number` | Effective page size (`1`–`50`) |
| `total` | `number` | Total number of reviews for this product across all pages |

### Answers

| Status | Code | When |
|---|---|---|
| `200` | — | Product exists and query parameters are valid (including empty product or page past the end) |
| `400` | `VALIDATION` | Product exists, and `limit` is not a canonical whole integer `1`–`50` or `page` is not a canonical whole integer `>= 1` (D1) |
| `404` | `NOT_FOUND` | Product `:id` does not exist in `src/data.js` (checked before query validation, R10) |
| `405` | `METHOD_NOT_ALLOWED` | Request uses a method other than `GET`, `HEAD`, or `POST` on `/api/products/:id/reviews` (returns `Allow: GET, HEAD, POST`) |
| `500` | `INTERNAL` | Unexpected server error |

### Examples

#### Example 1: Default listing on `cap` (newest first)

```http
GET /api/products/cap/reviews
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "reviews": [
    {
      "id": "r2",
      "productId": "cap",
      "author": "Lan",
      "rating": 4,
      "text": "Good colour, a little small.",
      "createdAt": "2026-11-05T10:40:00.000Z"
    },
    {
      "id": "r1",
      "productId": "cap",
      "author": "Minh",
      "rating": 5,
      "text": "Fits well, the strap is easy to adjust.",
      "createdAt": "2026-11-02T03:15:00.000Z"
    }
  ],
  "page": 1,
  "limit": 10,
  "total": 2
}
```

#### Example 2: Pagination and page past the end

```http
GET /api/products/cap/reviews?limit=1&page=2
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "reviews": [
    {
      "id": "r1",
      "productId": "cap",
      "author": "Minh",
      "rating": 5,
      "text": "Fits well, the strap is easy to adjust.",
      "createdAt": "2026-11-02T03:15:00.000Z"
    }
  ],
  "page": 2,
  "limit": 1,
  "total": 2
}
```

```http
GET /api/products/cap/reviews?limit=1&page=3
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "reviews": [],
  "page": 3,
  "limit": 1,
  "total": 2
}
```

#### Example 3 (D1): Out-of-range, non-integer, or leading-zero `limit` and `page`

```http
GET /api/products/cap/reviews?limit=100&page=0
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{
  "error": {
    "code": "VALIDATION",
    "message": "…",
    "fields": {
      "limit": "…",
      "page": "…"
    }
  }
}
```

```http
GET /api/products/cap/reviews?limit=2.5&page=abc
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{
  "error": {
    "code": "VALIDATION",
    "message": "…",
    "fields": {
      "limit": "…",
      "page": "…"
    }
  }
}
```

```http
GET /api/products/cap/reviews?limit=-1
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{
  "error": {
    "code": "VALIDATION",
    "message": "…",
    "fields": {
      "limit": "…"
    }
  }
}
```

```http
GET /api/products/cap/reviews?limit=050&page=01
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{
  "error": {
    "code": "VALIDATION",
    "message": "…",
    "fields": {
      "limit": "…",
      "page": "…"
    }
  }
}
```

#### Example 4: Unknown product and validation order (R10)

```http
GET /api/products/kimono/reviews
```

```http
HTTP/1.1 404 Not Found
Content-Type: application/json

{
  "error": {
    "code": "NOT_FOUND",
    "message": "…"
  }
}
```

```http
GET /api/products/kimono/reviews?limit=abc
```

```http
HTTP/1.1 404 Not Found
Content-Type: application/json

{
  "error": {
    "code": "NOT_FOUND",
    "message": "…"
  }
}
```

---

## 3. `POST /api/products/:id/reviews`

Creates a new review on one product. Body parsing runs only on `POST` and enforces `Content-Type: application/json`, supported `Content-Encoding`/charset (`415`), an `8 KB` (`8192`-byte) JSON size limit (`413`), and valid JSON syntax (`400`) before route handling. Next, product existence is verified (`404 NOT_FOUND`), then every body field is validated and all invalid fields are reported together in `error.fields`. Nothing is created when any error occurs. Any extra or server-owned body fields (`id`, `productId`, `createdAt`, `average`, etc.) are ignored.

### Request

**Path parameters**

| Name | Type | Required | Limits | Default |
|---|---|---|---|---|
| `id` | `string` | Yes | Must match a product `id` in `src/data.js` | — |

**Body fields (`application/json`, max `8 KB`)**

| Name | Type | Required | Limits | Default |
|---|---|---|---|---|
| `author` | `string` | Yes | Must be a JSON string; trimmed of leading/trailing whitespace, then length `1`–`60` | — |
| `rating` | `number` | Yes | Must be a whole JSON number (integer) `1`–`5` (`"5"`, `4.5`, `0`, `6`, `null` are rejected) | — |
| `text` | `string` | No | If provided, must be a JSON string; trimmed of leading/trailing whitespace, then length `0`–`500` (D2) | `""` |

### Answers

| Status | Code | When |
|---|---|---|
| `201` | — | Product exists, body is valid, and author has not already reviewed this product |
| `400` | `INVALID_JSON` | Request body is malformed JSON syntax (R11) |
| `400` | `VALIDATION` | Product exists and one or more body fields fail R5 rules; every invalid field has a message in `error.fields` |
| `404` | `NOT_FOUND` | Product `:id` does not exist in `src/data.js` (checked before body field validation per D5, R10) |
| `405` | `METHOD_NOT_ALLOWED` | Request uses a method other than `GET`, `HEAD`, or `POST` on `/api/products/:id/reviews` (returns `Allow: GET, HEAD, POST`) |
| `409` | `CONFLICT` | Same author (case-insensitive after trim per D3) already has a review on this product (R7) |
| `413` | `PAYLOAD_TOO_LARGE` | Request JSON body exceeds `8 KB` (`8192` bytes) |
| `415` | `UNSUPPORTED_MEDIA_TYPE` | `Content-Type` media type is not `application/json`, or `Content-Encoding`/charset is unsupported |
| `500` | `INTERNAL` | Unexpected server error |

### Examples

#### Example 1: Valid review with trimmed `author` and ignored extra body fields (R6)

```http
POST /api/products/hoodie/reviews
Content-Type: application/json

{"author": "  Thu  ", "rating": 5, "text": "Warm and soft.", "id": "r1", "productId": "cap", "createdAt": "2000-01-01T00:00:00.000Z", "average": 1}
```

```http
HTTP/1.1 201 Created
Content-Type: application/json

{
  "id": "…",
  "productId": "hoodie",
  "author": "Thu",
  "rating": 5,
  "text": "Warm and soft.",
  "createdAt": "…"
}
```

#### Example 2 (D2): Omitted `text` defaults to `""`

```http
POST /api/products/tote/reviews
Content-Type: application/json

{"author": "Binh", "rating": 5}
```

```http
HTTP/1.1 201 Created
Content-Type: application/json

{
  "id": "…",
  "productId": "tote",
  "author": "Binh",
  "rating": 5,
  "text": "",
  "createdAt": "…"
}
```

#### Example 3 (D2): Provided `text` is trimmed before storing

```http
POST /api/products/tote/reviews
Content-Type: application/json

{"author": "Cuong", "rating": 5, "text": "  Sturdy canvas!  "}
```

```http
HTTP/1.1 201 Created
Content-Type: application/json

{
  "id": "…",
  "productId": "tote",
  "author": "Cuong",
  "rating": 5,
  "text": "Sturdy canvas!",
  "createdAt": "…"
}
```

#### Example 4: Multiple invalid fields reported all at once (R5)

```http
POST /api/products/cap/reviews
Content-Type: application/json

{"author": "   ", "rating": "5", "text": 123}
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{
  "error": {
    "code": "VALIDATION",
    "message": "…",
    "fields": {
      "author": "…",
      "rating": "…",
      "text": "…"
    }
  }
}
```

#### Example 5: Malformed JSON body (R11)

```http
POST /api/products/cap/reviews
Content-Type: application/json

{"author": "An", "rating": 5,
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{
  "error": {
    "code": "INVALID_JSON",
    "message": "…"
  }
}
```

#### Example 6 (D3): Duplicate author on the same product in different letter case (R7)

```http
POST /api/products/cap/reviews
Content-Type: application/json

{"author": " lan ", "rating": 4, "text": "Trying again."}
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{
  "error": {
    "code": "CONFLICT",
    "message": "…"
  }
}
```

#### Example 7 (D5): Unknown product with invalid body returns `404`

```http
POST /api/products/kimono/reviews
Content-Type: application/json

{"author": "", "rating": "5"}
```

```http
HTTP/1.1 404 Not Found
Content-Type: application/json

{
  "error": {
    "code": "NOT_FOUND",
    "message": "…"
  }
}
```

#### Example 8: Oversized JSON body exceeding `8 KB` returns `413 PAYLOAD_TOO_LARGE`

```http
POST /api/products/cap/reviews
Content-Type: application/json

{
  "author": "An",
  "rating": 5,
  "text": "Nice.",
  "padding": [
    "001-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "002-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "003-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "004-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "005-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "006-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "007-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "008-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "009-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "010-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "011-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "012-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "013-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "014-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "015-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "016-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "017-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "018-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "019-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "020-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "021-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "022-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "023-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "024-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "025-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "026-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "027-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "028-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "029-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "030-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "031-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "032-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "033-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "034-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "035-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "036-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "037-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "038-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "039-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "040-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "041-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "042-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "043-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "044-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "045-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "046-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "047-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "048-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "049-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "050-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "051-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "052-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "053-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "054-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "055-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "056-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "057-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "058-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "059-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "060-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "061-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "062-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "063-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "064-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "065-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "066-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "067-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "068-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "069-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "070-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "071-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "072-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "073-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "074-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "075-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "076-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "077-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "078-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "079-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "080-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "081-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "082-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "083-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "084-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "085-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "086-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "087-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "088-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "089-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "090-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "091-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "092-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "093-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "094-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "095-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "096-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "097-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "098-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "099-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "100-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "101-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "102-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "103-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "104-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "105-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "106-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "107-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "108-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "109-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "110-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "111-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "112-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "113-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "114-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "115-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "116-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "117-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "118-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "119-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "120-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
  ]
}
```

```http
HTTP/1.1 413 Payload Too Large
Content-Type: application/json

{
  "error": {
    "code": "PAYLOAD_TOO_LARGE",
    "message": "…"
  }
}
```

#### Example 9: Non-JSON `Content-Type` returns `415 UNSUPPORTED_MEDIA_TYPE`

```http
POST /api/products/cap/reviews
Content-Type: text/plain

{"author": "An", "rating": 5, "text": "Nice."}
```

```http
HTTP/1.1 415 Unsupported Media Type
Content-Type: application/json

{
  "error": {
    "code": "UNSUPPORTED_MEDIA_TYPE",
    "message": "…"
  }
}
```

---

## 4. `GET /api/products/:id/rating`

Computes and returns the current review count and average rating (rounded to 2 decimal places) of one product.

### Request

**Path parameters**

| Name | Type | Required | Limits | Default |
|---|---|---|---|---|
| `id` | `string` | Yes | Must match a product `id` in `src/data.js` | — |

### Response body (`200`)

| Field | Type | Description |
|---|---|---|
| `productId` | `string` | Product id |
| `count` | `number` | Number of reviews currently stored for this product |
| `average` | `number \| null` | Mean of ratings rounded to 2 decimal places (`4.33` for `3, 5, 5`), or `null` when `count` is `0` (D4) |

### Answers

| Status | Code | When |
|---|---|---|
| `200` | — | Product exists |
| `404` | `NOT_FOUND` | Product `:id` does not exist in `src/data.js` (R10) |
| `405` | `METHOD_NOT_ALLOWED` | Request uses a method other than `GET` or `HEAD` on `/api/products/:id/rating` (returns `Allow: GET, HEAD`) |
| `500` | `INTERNAL` | Unexpected server error |

### Examples

#### Example 1: Average rounded to 2 decimal places (`tote` has ratings `3`, `5`, `5`)

```http
GET /api/products/tote/rating
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "productId": "tote",
  "count": 3,
  "average": 4.33
}
```

#### Example 2 (D4): Product with zero reviews

```http
GET /api/products/somi/rating
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "productId": "somi",
  "count": 0,
  "average": null
}
```

#### Example 3: Unknown product (R10)

```http
GET /api/products/kimono/rating
```

```http
HTTP/1.1 404 Not Found
Content-Type: application/json

{
  "error": {
    "code": "NOT_FOUND",
    "message": "…"
  }
}
```

---

## 5. `DELETE /api/reviews/:id`

Removes one review by id. Once deleted, the review disappears from the product's review list and rating, its id is never reused, and the author may review that product again. `DELETE` never parses a request body, so sending malformed JSON with `DELETE` still succeeds (`204`).

### Request

**Path parameters**

| Name | Type | Required | Limits | Default |
|---|---|---|---|---|
| `id` | `string` | Yes | Review id to delete | — |

### Answers

| Status | Code | When |
|---|---|---|
| `204` | — | Review existed and was deleted (response has no body) |
| `404` | `NOT_FOUND` | Review `:id` does not exist or was already deleted (R9) |
| `405` | `METHOD_NOT_ALLOWED` | Request uses a method other than `DELETE` on `/api/reviews/:id` (returns `Allow: DELETE`) |
| `500` | `INTERNAL` | Unexpected server error |

### Examples

#### Example 1: Delete seed review `r3`

```http
DELETE /api/reviews/r3
```

```http
HTTP/1.1 204 No Content
```

#### Example 2: Deleting an already-deleted review returns `404`

```http
DELETE /api/reviews/r3
```

```http
HTTP/1.1 404 Not Found
Content-Type: application/json

{
  "error": {
    "code": "NOT_FOUND",
    "message": "…"
  }
}
```

#### Example 3: Unknown review id returns `404`

```http
DELETE /api/reviews/no-such-review
```

```http
HTTP/1.1 404 Not Found
Content-Type: application/json

{
  "error": {
    "code": "NOT_FOUND",
    "message": "…"
  }
}
```

#### Example 4: Product rating updates and deleted author can review again

```http
GET /api/products/tote/rating
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "productId": "tote",
  "count": 2,
  "average": 5
}
```

```http
POST /api/products/tote/reviews
Content-Type: application/json

{"author": "Huy", "rating": 4, "text": "Updated review."}
```

```http
HTTP/1.1 201 Created
Content-Type: application/json

{
  "id": "…",
  "productId": "tote",
  "author": "Huy",
  "rating": 4,
  "text": "Updated review.",
  "createdAt": "…"
}
```

---

## 6. Unknown Paths and Unsupported Methods Under `/api` (R12)

Unknown paths and unsupported HTTP methods on existing paths are **not** endpoints in the API endpoint table of `docs/api/README.md`. For that reason, the examples below use `text` fenced blocks (because `tools/contract-check.mjs` treats any `http` block whose method + path is absent from the endpoint table as a failure).

### Answers

| Status | Code | When |
|---|---|---|
| `404` | `NOT_FOUND` | Any path under `/api` that does not match one of the five documented route patterns (R12) |
| `405` | `METHOD_NOT_ALLOWED` | Request matches a documented `/api` route pattern using an unsupported HTTP method (e.g., `PUT /api/products/cap/reviews`, `PUT /api/reviews/r1`) |

### Examples

```text
GET /api/nope

HTTP/1.1 404 Not Found
Content-Type: application/json

{"error": {"code": "NOT_FOUND", "message": "API route not found."}}
```

```text
PUT /api/products/cap/reviews

HTTP/1.1 405 Method Not Allowed
Allow: GET, HEAD, POST
Content-Type: application/json

{"error": {"code": "METHOD_NOT_ALLOWED", "message": "Method PUT is not allowed for this route."}}
```

```text
PUT /api/reviews/r1

HTTP/1.1 405 Method Not Allowed
Allow: DELETE
Content-Type: application/json

{"error": {"code": "METHOD_NOT_ALLOWED", "message": "Method PUT is not allowed for this route."}}
```

```text
OPTIONS /api/products/cap/reviews

HTTP/1.1 405 Method Not Allowed
Allow: GET, HEAD, POST
Content-Type: application/json

{"error": {"code": "METHOD_NOT_ALLOWED", "message": "Method OPTIONS is not allowed for this route."}}
```

```text
DELETE /api/reviews/r1
Content-Type: application/json

{"broken":

HTTP/1.1 204 No Content
```

## Changes

- `2026-11-28`: Added `405 METHOD_NOT_ALLOWED` across endpoint answer tables and Section 6, added `413 PAYLOAD_TOO_LARGE` (`8 KB` limit) + runnable `http` Example 8, added `?limit=050&page=01` (leading-zero rejection) to Example 3, added `GET /api/products/kimono/reviews?limit=abc` (`404` before query validation) to Example 4, and documented why Section 6 uses `text` blocks instead of `http` blocks.
- `2026-11-28`: Added `415 UNSUPPORTED_MEDIA_TYPE` to `POST` Answers and Example 9 (`Content-Type: text/plain`), replaced the single-line `413` payload in Example 8 with a readable multi-line `"padding"` array, and added RFC 9110 `Allow` headers and `HEAD` rules to the endpoint answer tables and Section 6. Fixed a stray closing code fence in Example 8 detected by `contract-check`.
- `2026-11-28`: Added `DELETE` malformed-JSON rule (`204`, body not parsed) in Section 5 and `text` examples for `OPTIONS` (`405` + `Allow`) and `DELETE` with malformed JSON (`204`) in Section 6.
