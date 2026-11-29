import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dateSchema, monthlyTotal, moveInTotal, registerSchema } from '../src/index.js';
test('known recurring cost and move-in cost exclude unpriced variable utilities', () => {
  const room = {
    rent: 10000,
    maintenance: 1200,
    deposit: 20000,
    oneTimeFee: 500,
    utilities: 'Not provided',
  };
  assert.equal(monthlyTotal(room), 11200);
  assert.equal(moveInTotal(room), 31700);
});
test('calendar dates reject rollover dates but accept leap days', () => {
  assert.equal(dateSchema.safeParse('2026-02-29').success, false);
  assert.equal(dateSchema.safeParse('2028-02-29').success, true);
});
test('registration disallows an elevated role supplied by the client', () => {
  assert.equal(
    registerSchema.safeParse({
      name: 'Someone',
      email: 'me@example.com',
      password: 'long-password-123',
      role: 'admin',
    }).success,
    false,
  );
});
