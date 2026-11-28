import { PRODUCTS, SEED_REVIEWS } from './data.js';

const VALID_PRODUCT_IDS = new Set(PRODUCTS.map((p) => p.id));

let nextOrder = 1;
let nextIdNumber =
  SEED_REVIEWS.reduce((max, r) => {
    const m = /^r(\d+)$/.exec(r.id);
    return m ? Math.max(max, Number(m[1])) : max;
  }, 0) + 1;

// Clone seed data so src/data.js exports remain untouched across requests.
const reviews = SEED_REVIEWS.map((r) => ({ ...r, _order: nextOrder++ }));

function toPublicReview(entry) {
  return {
    id: entry.id,
    productId: entry.productId,
    author: entry.author,
    rating: entry.rating,
    text: entry.text,
    createdAt: entry.createdAt,
  };
}

/** Check whether a product id exists in the static catalog. */
export function productExists(productId) {
  return VALID_PRODUCT_IDS.has(productId);
}

/** Parse and validate an optional positive integer query parameter within [min, max] without leading zeros. */
export function parseIntQueryParam(raw, { defaultValue, min, max, label }) {
  if (raw === undefined) {
    return { ok: true, value: defaultValue };
  }
  if (typeof raw !== 'string' || !/^[1-9]\d*$/.test(raw)) {
    return { ok: false, message: `${label} must be a whole number from ${min}${max ? ` to ${max}` : ' or greater'} without leading zeros.` };
  }
  const num = Number(raw);
  if (!Number.isSafeInteger(num) || num < min || (max !== undefined && num > max)) {
    return { ok: false, message: `${label} must be a whole number from ${min}${max ? ` to ${max}` : ' or greater'} without leading zeros.` };
  }
  return { ok: true, value: num };
}

/** Validate POST review payload and return all field errors at once. */
export function validateReviewBody(rawBody) {
  const body = rawBody && typeof rawBody === 'object' && !Array.isArray(rawBody) ? rawBody : {};
  const fields = {};

  let trimmedAuthor = '';
  if (typeof body.author !== 'string') {
    fields.author = 'Author must be a string of 1 to 60 characters.';
  } else {
    trimmedAuthor = body.author.trim();
    if (trimmedAuthor.length < 1 || trimmedAuthor.length > 60) {
      fields.author = 'Author must be 1 to 60 characters after trimming spaces.';
    }
  }

  if (
    typeof body.rating !== 'number' ||
    !Number.isInteger(body.rating) ||
    body.rating < 1 ||
    body.rating > 5
  ) {
    fields.rating = 'Rating must be a whole number from 1 to 5.';
  }

  let trimmedText = '';
  if (body.text !== undefined) {
    if (typeof body.text !== 'string') {
      fields.text = 'Text must be a string of at most 500 characters.';
    } else {
      trimmedText = body.text.trim();
      if (trimmedText.length > 500) {
        fields.text = 'Text must be at most 500 characters after trimming spaces.';
      }
    }
  }

  if (Object.keys(fields).length > 0) {
    return { ok: false, fields };
  }

  return {
    ok: true,
    data: {
      author: trimmedAuthor,
      rating: body.rating,
      text: trimmedText,
    },
  };
}

/** List paginated reviews for a product, newest first. */
export function listProductReviews(productId, { page, limit }) {
  const matching = reviews
    .filter((r) => r.productId === productId)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt) || b._order - a._order);

  const start = (page - 1) * limit;
  const pageItems = matching.slice(start, start + limit).map(toPublicReview);

  return {
    reviews: pageItems,
    page,
    limit,
    total: matching.length,
  };
}

/** Create a review for a product unless the same author (case-insensitive) already reviewed it. */
export function createProductReview(productId, { author, rating, text }) {
  const normalizedAuthor = author.toLowerCase();
  const duplicate = reviews.some(
    (r) => r.productId === productId && r.author.trim().toLowerCase() === normalizedAuthor,
  );
  if (duplicate) {
    return { conflict: true };
  }

  const entry = {
    id: `r${nextIdNumber++}`,
    productId,
    author,
    rating,
    text,
    createdAt: new Date().toISOString(),
    _order: nextOrder++,
  };
  reviews.push(entry);

  return { conflict: false, review: toPublicReview(entry) };
}

/** Compute review count and 2-decimal rounded average rating for a product. */
export function getProductRating(productId) {
  const matching = reviews.filter((r) => r.productId === productId);
  const count = matching.length;
  if (count === 0) {
    return { productId, count: 0, average: null };
  }
  const sum = matching.reduce((acc, r) => acc + r.rating, 0);
  const average = Math.round((sum / count) * 100) / 100;
  return { productId, count, average };
}

/** Delete a review by id; returns true if removed, false if not found. */
export function deleteReview(reviewId) {
  const idx = reviews.findIndex((r) => r.id === reviewId);
  if (idx === -1) {
    return false;
  }
  reviews.splice(idx, 1);
  return true;
}
