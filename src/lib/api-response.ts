import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { DatabaseNotConfiguredError } from './db';

export class AppError extends Error {
  readonly statusCode: number;
  readonly code: string;

  constructor(message: string, statusCode = 400, code = 'BAD_REQUEST') {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

export function handleApiError(error: unknown): NextResponse {
  if (
    error &&
    typeof error === 'object' &&
    'digest' in error &&
    (error as { digest?: unknown }).digest === 'NEXT_PRERENDER_INTERRUPTED'
  ) {
    throw error;
  }

  if (error instanceof DatabaseNotConfiguredError) {
    return NextResponse.json(
      { error: error.message, code: error.code },
      { status: 503 }
    );
  }

  if (error instanceof AppError) {
    return NextResponse.json(
      { error: error.message, code: error.code },
      { status: error.statusCode }
    );
  }

  if (error instanceof ZodError) {
    const firstIssue = error.issues[0];
    return NextResponse.json(
      {
        error: firstIssue?.message || 'Validation failed',
        issues: error.issues,
        code: 'VALIDATION_ERROR',
      },
      { status: 400 }
    );
  }

  console.error('API Error:', error);
  const message =
    error instanceof Error ? error.message : 'Unexpected server error';
  return NextResponse.json(
    { error: message, code: 'INTERNAL_ERROR' },
    { status: 500 }
  );
}
