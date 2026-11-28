import express from 'express';
import {
  createProductReview,
  deleteReview,
  getProductRating,
  listProductReviews,
  parseIntQueryParam,
  productExists,
  validateReviewBody,
} from './reviews.js';

export const app = express();

app.use(express.json());

function sendError(res, status, code, message, fields) {
  const error = { code, message };
  if (code === 'VALIDATION' && fields) {
    error.fields = fields;
  }
  return res.status(status).json({ error });
}

app.get('/api/health', (req, res) => {
  res.json({ ok: true });
});

app.get('/api/products/:id/reviews', (req, res) => {
  const productId = req.params.id;
  if (!productExists(productId)) {
    return sendError(res, 404, 'NOT_FOUND', `Product "${productId}" was not found.`);
  }

  const limitParsed = parseIntQueryParam(req.query.limit, {
    defaultValue: 10,
    min: 1,
    max: 50,
    label: 'limit',
  });
  const pageParsed = parseIntQueryParam(req.query.page, {
    defaultValue: 1,
    min: 1,
    label: 'page',
  });

  const fields = {};
  if (!limitParsed.ok) fields.limit = limitParsed.message;
  if (!pageParsed.ok) fields.page = pageParsed.message;
  if (Object.keys(fields).length > 0) {
    return sendError(res, 400, 'VALIDATION', 'Invalid pagination query parameters.', fields);
  }

  return res.status(200).json(
    listProductReviews(productId, {
      page: pageParsed.value,
      limit: limitParsed.value,
    }),
  );
});

app.post('/api/products/:id/reviews', (req, res) => {
  const productId = req.params.id;
  if (!productExists(productId)) {
    return sendError(res, 404, 'NOT_FOUND', `Product "${productId}" was not found.`);
  }

  const validation = validateReviewBody(req.body);
  if (!validation.ok) {
    return sendError(res, 400, 'VALIDATION', 'The review has invalid fields.', validation.fields);
  }

  const created = createProductReview(productId, validation.data);
  if (created.conflict) {
    return sendError(res, 409, 'CONFLICT', 'This author has already reviewed this product.');
  }

  return res.status(201).json(created.review);
});

app.get('/api/products/:id/rating', (req, res) => {
  const productId = req.params.id;
  if (!productExists(productId)) {
    return sendError(res, 404, 'NOT_FOUND', `Product "${productId}" was not found.`);
  }

  return res.status(200).json(getProductRating(productId));
});

app.delete('/api/reviews/:id', (req, res) => {
  if (!deleteReview(req.params.id)) {
    return sendError(res, 404, 'NOT_FOUND', `Review "${req.params.id}" was not found.`);
  }
  return res.status(204).end();
});

app.use('/api', (req, res) => {
  return sendError(res, 404, 'NOT_FOUND', 'API route not found.');
});

app.use((err, req, res, _next) => {
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return sendError(res, 400, 'INVALID_JSON', 'Request body is not valid JSON.');
  }
  return sendError(res, 500, 'INTERNAL', 'An unexpected server error occurred.');
});

export default app;
