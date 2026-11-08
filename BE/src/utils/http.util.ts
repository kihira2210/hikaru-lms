import { Response } from 'express';

/**
 * Error carrying an HTTP status code. Modules throw it so Controllers can map
 * business failures (not found, forbidden, invalid input) to standard status codes.
 */
export class HttpError extends Error {
  constructor(public readonly statusCode: number, message: string) {
    super(message);
    this.name = 'HttpError';
  }

  /** 400 Bad Request. */
  static badRequest(message: string): HttpError {
    return new HttpError(400, message);
  }

  /** 403 Forbidden. */
  static forbidden(message = 'You do not have permission to perform this action.'): HttpError {
    return new HttpError(403, message);
  }

  /** 404 Not Found. */
  static notFound(message: string): HttpError {
    return new HttpError(404, message);
  }

  /** 409 Conflict. */
  static conflict(message: string): HttpError {
    return new HttpError(409, message);
  }
}

/**
 * Sends a standard error envelope. HttpError keeps its status code; any other
 * error is treated as an unexpected server failure (500) and logged.
 * @param res - Express response.
 * @param error - The caught error.
 * @param context - Short label used in server logs.
 */
export function sendError(res: Response, error: unknown, context: string): void {
  if (error instanceof HttpError) {
    res.status(error.statusCode).json({ success: false, message: error.message, data: null });
    return;
  }
  console.error(`[Hikaru BE] ${context} failed:`, error);
  res.status(500).json({ success: false, message: 'Internal server error.', data: null });
}

/** Normalized pagination parameters. */
export interface Pagination {
  page: number;
  limit: number;
  skip: number;
}

/**
 * Parses `page` and `limit` query parameters with safe defaults and bounds.
 * @param query - Express request query object.
 * @param defaultLimit - Page size used when `limit` is missing.
 * @returns 1-based page, clamped limit (1..100) and the Prisma `skip` offset.
 */
export function parsePagination(query: Record<string, unknown>, defaultLimit = 20): Pagination {
  const page = Math.max(1, Number.parseInt(String(query.page ?? '1'), 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(String(query.limit ?? defaultLimit), 10) || defaultLimit));
  return { page, limit, skip: (page - 1) * limit };
}

/**
 * Builds a standard paginated payload.
 * @param items - Rows of the current page.
 * @param total - Total number of matching rows.
 * @param page - Current 1-based page.
 * @param limit - Page size.
 */
export function paginated<T>(items: T[], total: number, page: number, limit: number) {
  return { items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
}

/**
 * Reads an optional string query parameter (first value when repeated).
 * @param value - Raw query value.
 * @returns The trimmed string, or undefined when empty.
 */
export function queryString(value: unknown): string | undefined {
  const raw = Array.isArray(value) ? value[0] : value;
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}
