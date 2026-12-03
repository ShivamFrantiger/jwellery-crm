export interface AssignableEmployeeCandidate {
  id: string;
  is_active: boolean;
  assigned_users_count: number;
  last_assigned_at: Date | string | null;
}

function toTimestampOrNull(value: Date | string | null): number | null {
  if (!value) return null;
  const ms = value instanceof Date ? value.getTime() : new Date(value).getTime();
  return Number.isFinite(ms) ? ms : null;
}

/**
 * Selects the next active employee using:
 * 1. Fewest assigned users first (maintains equal user distribution across employees)
 * 2. Least recently assigned timestamp (nulls first, then oldest)
 * 3. Deterministic ID tie-breaker
 */
export function selectNextEmployee<T extends AssignableEmployeeCandidate>(
  candidates: readonly T[]
): T | null {
  const active = candidates.filter((c) => c.is_active);
  if (active.length === 0) return null;

  const sorted = [...active].sort((a, b) => {
    const countDiff = a.assigned_users_count - b.assigned_users_count;
    if (countDiff !== 0) return countDiff;

    const timeA = toTimestampOrNull(a.last_assigned_at);
    const timeB = toTimestampOrNull(b.last_assigned_at);
    if (timeA === null && timeB !== null) return -1;
    if (timeA !== null && timeB === null) return 1;
    if (timeA !== null && timeB !== null && timeA !== timeB) {
      return timeA - timeB;
    }

    return a.id.localeCompare(b.id);
  });

  return sorted[0] ?? null;
}
