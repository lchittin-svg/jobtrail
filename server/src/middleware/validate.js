import { ApiError } from '../utils/ApiError.js';

function formatIssues(issues) {
  return issues.map((issue) => ({
    field: issue.path.join('.') || undefined,
    message: issue.message,
  }));
}

/**
 * Validates and sanitises `req.body` or `req.query` against a Zod schema.
 * Parsed body replaces req.body; parsed query goes to req.validatedQuery
 * (req.query is read-only in Express 5).
 */
export const validate =
  (schema, source = 'body') =>
  (req, _res, next) => {
    const result = schema.safeParse(req[source] ?? {});
    if (!result.success) {
      return next(ApiError.badRequest('Validation failed', formatIssues(result.error.issues)));
    }
    if (source === 'query') req.validatedQuery = result.data;
    else req[source] = result.data;
    return next();
  };
