import assert from 'node:assert/strict';
import test from 'node:test';
import {
  selectNextEmployee,
  type AssignableEmployeeCandidate,
} from './employee-assignment';

test('selectNextEmployee distributes users equally and uses least-recently-assigned tie breaker', () => {
  const employees: AssignableEmployeeCandidate[] = [
    {
      id: 'emp-1',
      is_active: true,
      assigned_users_count: 0,
      last_assigned_at: null,
    },
    {
      id: 'emp-2',
      is_active: true,
      assigned_users_count: 0,
      last_assigned_at: null,
    },
    {
      id: 'emp-3',
      is_active: true,
      assigned_users_count: 0,
      last_assigned_at: null,
    },
  ];

  const sequence: string[] = [];
  for (let i = 0; i < 9; i++) {
    const chosen = selectNextEmployee(employees);
    assert.ok(chosen);
    sequence.push(chosen.id);
    chosen.assigned_users_count += 1;
    chosen.last_assigned_at = new Date(1000 + i * 1000);
  }

  assert.deepEqual(sequence, [
    'emp-1',
    'emp-2',
    'emp-3',
    'emp-1',
    'emp-2',
    'emp-3',
    'emp-1',
    'emp-2',
    'emp-3',
  ]);
  assert.deepEqual(
    employees.map((e) => e.assigned_users_count),
    [3, 3, 3]
  );
});

test('selectNextEmployee skips inactive employees and catches up newly added employees', () => {
  const employees: AssignableEmployeeCandidate[] = [
    {
      id: 'emp-inactive',
      is_active: false,
      assigned_users_count: 0,
      last_assigned_at: null,
    },
    {
      id: 'emp-a',
      is_active: true,
      assigned_users_count: 3,
      last_assigned_at: new Date('2026-12-03T10:00:00Z'),
    },
    {
      id: 'emp-b',
      is_active: true,
      assigned_users_count: 3,
      last_assigned_at: new Date('2026-12-03T10:05:00Z'),
    },
    {
      id: 'emp-new',
      is_active: true,
      assigned_users_count: 0,
      last_assigned_at: null,
    },
  ];

  // Newly added employee should receive the next 3 users to equalize load, never picking inactive
  const baseMs = new Date('2026-12-03T10:10:00Z').getTime();
  for (let i = 0; i < 3; i++) {
    const chosen = selectNextEmployee(employees);
    assert.equal(chosen?.id, 'emp-new');
    chosen!.assigned_users_count += 1;
    chosen!.last_assigned_at = new Date(baseMs + i * 1000);
  }

  // Once equal at 3 each, emp-a (oldest last_assigned_at) is next
  const next = selectNextEmployee(employees);
  assert.equal(next?.id, 'emp-a');
});

test('selectNextEmployee returns null when no active employees exist', () => {
  assert.equal(selectNextEmployee([]), null);
  assert.equal(
    selectNextEmployee([
      {
        id: 'emp-1',
        is_active: false,
        assigned_users_count: 0,
        last_assigned_at: null,
      },
    ]),
    null
  );
});
