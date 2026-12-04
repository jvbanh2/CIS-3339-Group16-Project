// B2: centralized error handling.
// Every error response from this API has exactly one shape:
//   { "error": "Human readable message" }
// Stack traces, raw Mongo/Mongoose errors, and secrets never reach the client;
// the full error is only logged on the server console.

// Errors we throw on purpose, with a status and a message that is safe to show:
//   throw new HttpError(404, 'Client not found')      (sync route)
//   return next(new HttpError(404, 'Client not found'))  (callback/async route)
class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
  }
}

// Registered after all routes: any request no route matched ends up here.
function notFoundHandler(req, res) {
  res.status(404).json({ error: 'Not found' });
}

// Turns any error into { status, message } that is safe to send.
function toSafeError(err) {
  if (err instanceof HttpError) {
    return { status: err.status, message: err.message };
  }
  // Mongoose schema validation, e.g. a required field is missing
  if (err.name === 'ValidationError' && err.errors) {
    const fields = Object.keys(err.errors).join(', ');
    return { status: 400, message: `Invalid or missing fields: ${fields}` };
  }
  // Mongoose couldn't convert a value to the schema type
  if (err.name === 'CastError') {
    // a malformed id can't match any record -> 404 (decision D-4, same as B1)
    if (err.kind === 'ObjectId') {
      return { status: 404, message: 'Not found' };
    }
    return { status: 400, message: `Invalid value for ${err.path}` };
  }
  // express.json() couldn't parse the request body
  if (err.type === 'entity.parse.failed') {
    return { status: 400, message: 'Malformed JSON in request body' };
  }
  // MongoDB unique index violation
  if (err.code === 11000) {
    return { status: 400, message: 'A record with that value already exists' };
  }
  // anything else is a bug or an outage: say nothing specific
  return { status: 500, message: 'Internal server error' };
}

// Express knows this is the error handler because it takes 4 arguments.
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  // log the real error for us (method + URL only, not the request headers,
  // so tokens never end up in the log)
  console.error(`[error] ${req.method} ${req.originalUrl}:`, err);

  // if part of the response was already sent we can't send JSON anymore;
  // let Express's built-in handler close the connection
  if (res.headersSent) {
    return next(err);
  }

  const { status, message } = toSafeError(err);
  res.status(status).json({ error: message });
}

module.exports = { HttpError, notFoundHandler, errorHandler };
