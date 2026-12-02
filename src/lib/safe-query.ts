import { isDatabaseConfigured } from './db';

export type SafeQueryResult<T> =
  | { ok: true; data: T }
  | { ok: false; configured: boolean; error?: string };

export async function safeQuery<T>(
  fn: () => Promise<T>,
  fallbackMessage = 'Unable to connect to MongoDB Atlas.'
): Promise<SafeQueryResult<T>> {
  if (!isDatabaseConfigured()) {
    return { ok: false, configured: false };
  }

  try {
    const data = await fn();
    return { ok: true, data };
  } catch (err) {
    return {
      ok: false,
      configured: true,
      error: err instanceof Error ? err.message : fallbackMessage,
    };
  }
}
