export class DataError extends Error {
  constructor(code, details = {}) { super(code); this.code = code; this.details = details; }
}
export function errorInfo(error) {
  const code = error instanceof DataError ? error.code
    : error?.name === 'AbortError' || error?.name === 'TimeoutError' ? 'UPSTREAM_TIMEOUT'
      : error?.name === 'ZodError' ? 'INVALID_ARGUMENT' : 'UPSTREAM_UNAVAILABLE';
  return { code, retryable: ['UPSTREAM_TIMEOUT', 'UPSTREAM_UNAVAILABLE', 'UPSTREAM_RATE_LIMITED'].includes(code),
    message: 'Data unavailable. Missing data must not be treated as zero.',
    ...(error instanceof DataError && error.details.retryAfter ? { retryAfter: error.details.retryAfter } : {}) };
}