import { ZodError } from 'zod';

export function validate(schema, location = 'body') {
  return (req, res, next) => {
    const result = schema.safeParse(req[location]);
    if (!result.success) return next(result.error);
    // Express 5 exposes req.query as a getter, so it cannot be reassigned.
    if (location === 'query') req.validatedQuery = result.data;
    else req[location] = result.data;
    return next();
  };
}

export function isValidationError(error) {
  return error instanceof ZodError;
}
