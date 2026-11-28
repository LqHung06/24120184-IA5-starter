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

Lists reviews of one product, ordered newest first (`createdAt` descending; if timestamps match, most recently created first), paginated by `page` and `limit`.

### Request

**Path parameters**

| Name | Type | Required | Limits | Default |
|---|---|---|---|---|
| `id` | `string` | Yes | Must match a product `id` in `src/data.js` | — |

**Query parameters**

| Name | Type | Required | Limits | Default |
|---|---|---|---|---|
| `limit` | `integer` (query string) | No | Whole integer string representing `1`–`50` (D1) | `10` |
| `page` | `integer` (query string) | No | Whole integer string representing `>= 1` (D1) | `1` |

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
| `400` | `VALIDATION` | `limit` is not a whole integer `1`–`50` or `page` is not a whole integer `>= 1` (D1) |
| `404` | `NOT_FOUND` | Product `:id` does not exist in `src/data.js` (R10) |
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

#### Example 3 (D1): Out-of-range or non-integer `limit` and `page`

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

#### Example 4: Unknown product (R10)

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

---

## 3. `POST /api/products/:id/reviews`

Creates a new review on one product. Every invalid body field is validated and reported together in `error.fields`, and nothing is created when any error occurs. Any extra or server-owned body fields (`id`, `productId`, `createdAt`, `average`, etc.) are ignored.

### Request

**Path parameters**

| Name | Type | Required | Limits | Default |
|---|---|---|---|---|
| `id` | `string` | Yes | Must match a product `id` in `src/data.js` | — |

**Body fields (`application/json`)**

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
| `409` | `CONFLICT` | Same author (case-insensitive after trim per D3) already has a review on this product (R7) |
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

Removes one review by id. Once deleted, the review disappears from the product's review list and rating, its id is never reused, and the author may review that product again.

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

## 6. Unknown Paths Under `/api` (R12)

Any request path under `/api` that does not match one of the five endpoints above (for example, `GET /api/nope` or `GET /api/products/cap/reviews/extra`) returns `404 NOT_FOUND` in the standard JSON error shape.

```text
GET /api/nope

HTTP/1.1 404 Not Found
Content-Type: application/json

{"error": {"code": "NOT_FOUND", "message": "Route not found."}}
```

## Changes

<!-- Add dated lines here only if the spec changes after src/ implementation starts. -->
