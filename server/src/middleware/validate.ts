import type { RequestHandler } from 'express';
import type { ZodType } from 'zod';

interface Schemas {
  body?: ZodType;
  params?: ZodType;
}

/**
 * Validates and replaces req.body / req.params with the parsed values. Unknown
 * keys are stripped, so a client can't sneak in fields like `role`.
 * A ZodError is thrown and turned into a 400 by the error handler.
 */
export function validate(schemas: Schemas): RequestHandler {
  return (req, _res, next) => {
    if (schemas.body) req.body = schemas.body.parse(req.body);
    if (schemas.params) req.params = schemas.params.parse(req.params) as typeof req.params;
    next();
  };
}
