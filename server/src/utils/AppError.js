/** Operational error with an HTTP status and a machine-readable code. */
class AppError extends Error {
  constructor(status, code, message, details, extra) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
    this.extra = extra; // additional machine-readable fields merged into the error body (e.g. limit, plan)
  }

  static badRequest(message, details) {
    return new AppError(400, 'VALIDATION_ERROR', message, details);
  }
  static unauthorized(message = 'Authentication required.') {
    return new AppError(401, 'UNAUTHORIZED', message);
  }
  static forbidden(message = 'You do not have access to this resource.') {
    return new AppError(403, 'FORBIDDEN', message);
  }
  static notFound(message = 'Resource not found.') {
    return new AppError(404, 'NOT_FOUND', message);
  }
  static planLimit(message, extra) {
    return new AppError(403, 'PLAN_LIMIT_REACHED', message, undefined, extra);
  }
  static conflict(message, code = 'CONFLICT') {
    return new AppError(409, code, message);
  }
}

module.exports = AppError;
