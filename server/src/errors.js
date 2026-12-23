export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function errorHandler(err, req, res, _next) {
  if (err.name === 'ZodError') {
    const issue = err.issues[0];
    return res.status(400).json({ message: `${issue.path.join('.') || 'body'}: ${issue.message}` });
  }
  const status = err.status || err.statusCode || 500;
  if (status >= 500) console.error(err);
  // Never leak internals to the client.
  res.status(status).json({ message: status >= 500 ? 'Something went wrong' : err.message });
}
