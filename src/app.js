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

const parseJsonBody = express.json({ limit: '8kb' });

function sendError(res, status, code, message, fields) {
  const error = { code, message };
  if (code === 'VALIDATION' && fields) {
    error.fields = fields;
  }
  return res.status(status).json({ error });
}

function requireJsonContentType(req, res, next) {
  const mediaType = (req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
  if (mediaType !== 'application/json') {
    return sendError(res, 415, 'UNSUPPORTED_MEDIA_TYPE', 'Content-Type must be application/json.');
  }
  return next();
}

function requireProduct(req, res, next) {
  const productId = req.params.id;
  if (!productExists(productId)) {
    return sendError(res, 404, 'NOT_FOUND', `Product "${productId}" was not found.`);
  }
  return next();
}

function methodNotAllowed(allowed) {
  const allowHeader = allowed.join(', ');
  return (req, res) => {
    res.set('Allow', allowHeader);
    return sendError(res, 405, 'METHOD_NOT_ALLOWED', `Method ${req.method} is not allowed for this route.`);
  };
}

app
  .route('/api/health')
  .get((req, res) => {
    res.json({ ok: true });
  })
  .all(methodNotAllowed(['GET', 'HEAD']));

app
  .route('/api/products/:id/reviews')
  .get(requireProduct, (req, res) => {
    const productId = req.params.id;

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
  })
  .post(requireJsonContentType, parseJsonBody, requireProduct, (req, res) => {
    const productId = req.params.id;

    const validation = validateReviewBody(req.body);
    if (!validation.ok) {
      return sendError(res, 400, 'VALIDATION', 'The review has invalid fields.', validation.fields);
    }

    const created = createProductReview(productId, validation.data);
    if (created.conflict) {
      return sendError(res, 409, 'CONFLICT', 'This author has already reviewed this product.');
    }

    return res.status(201).json(created.review);
  })
  .all(methodNotAllowed(['GET', 'HEAD', 'POST']));

app
  .route('/api/products/:id/rating')
  .get(requireProduct, (req, res) => {
    return res.status(200).json(getProductRating(req.params.id));
  })
  .all(methodNotAllowed(['GET', 'HEAD']));

app
  .route('/api/reviews/:id')
  .delete((req, res) => {
    if (!deleteReview(req.params.id)) {
      return sendError(res, 404, 'NOT_FOUND', `Review "${req.params.id}" was not found.`);
    }
    return res.status(204).end();
  })
  .all(methodNotAllowed(['DELETE']));

app.use('/api', (req, res) => {
  return sendError(res, 404, 'NOT_FOUND', 'API route not found.');
});

app.use((err, req, res, _next) => {
  const status = err?.statusCode ?? err?.status;
  if (err?.type === 'entity.too.large' || status === 413) {
    return sendError(res, 413, 'PAYLOAD_TOO_LARGE', 'Request body exceeds the 8 KB size limit.');
  }
  if (err?.type === 'encoding.unsupported' || err?.type === 'charset.unsupported' || status === 415) {
    return sendError(
      res,
      415,
      'UNSUPPORTED_MEDIA_TYPE',
      'Unsupported Content-Type, Content-Encoding, or charset.',
    );
  }
  if (
    (err instanceof SyntaxError && status === 400 && 'body' in err) ||
    err?.type === 'entity.parse.failed' ||
    status === 400
  ) {
    return sendError(res, 400, 'INVALID_JSON', 'Request body is not valid JSON or could not be decoded.');
  }
  return sendError(res, 500, 'INTERNAL', 'An unexpected server error occurred.');
});

export default app;
