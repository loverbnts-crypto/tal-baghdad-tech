/**
 * common/errors.ts — normalized API errors.
 *
 * Every error that crosses the HTTP boundary is an ApiError with a stable
 * `code` (English machine key), an HTTP status, and an Arabic user-facing
 * message (the storefront is Arabic). Unknown/uncaught errors become 500s by
 * the error-handler plugin.
 */

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const badRequest = (message: string, code = "bad_request", details?: unknown) =>
  new ApiError(400, code, message, details);

export const unauthorized = (message = "يجب تسجيل الدخول أولاً", code = "unauthorized") =>
  new ApiError(401, code, message);

export const forbidden = (message = "غير مصرح", code = "forbidden") =>
  new ApiError(403, code, message);

export const notFound = (message = "غير موجود", code = "not_found") =>
  new ApiError(404, code, message);

export const conflict = (message: string, code = "conflict") =>
  new ApiError(409, code, message);

export const tooManyRequests = (message: string, code = "rate_limited") =>
  new ApiError(429, code, message);

export const internal = (message = "حدث خطأ غير متوقع — حاول مرة أخرى", code = "internal") =>
  new ApiError(500, code, message);

/** Map an unknown thrown value to an ApiError (500 fallback). */
export function toApiError(err: unknown): ApiError {
  if (err instanceof ApiError) return err;
  if (err instanceof Error) return internal(err.message);
  return internal();
}
