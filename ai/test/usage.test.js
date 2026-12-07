import test from 'node:test';
import assert from 'node:assert/strict';
import { HOUR, DAY, getUsage, addMessage, refundMessage, isExpired, formatDuration } from '../usage.js';

const LIMITS = { sessionHours: 5, sessionMessages: 3, weeklyDays: 7, weeklyMessages: 5 };
const T0 = Date.UTC(2026, 0, 5, 9, 0, 0);

test('a new person has used nothing', () => {
  const u = getUsage(undefined, LIMITS, T0);
  assert.equal(u.session.used, 0);
  assert.equal(u.session.remaining, 3);
  assert.equal(u.weekly.remaining, 5);
  assert.equal(u.blockedBy, null);
  assert.equal(u.session.resetsAt, null);
});

test('each message counts in both windows, and the 5-hour limit blocks', () => {
  let r;
  for (let i = 0; i < 3; i++) r = addMessage(r, LIMITS, T0 + i * 60000);
  const u = getUsage(r, LIMITS, T0 + 3 * 60000);
  assert.equal(u.session.used, 3);
  assert.equal(u.session.percent, 100);
  assert.equal(u.weekly.used, 3);
  assert.equal(u.blockedBy, 'session');
  assert.equal(u.resetsAt, T0 + 5 * HOUR);
});

test('the 5-hour window resets, the weekly one keeps counting', () => {
  let r;
  for (let i = 0; i < 3; i++) r = addMessage(r, LIMITS, T0);
  const later = T0 + 5 * HOUR + 1;
  assert.equal(getUsage(r, LIMITS, later).blockedBy, null);
  r = addMessage(r, LIMITS, later);
  r = addMessage(r, LIMITS, later);
  const u = getUsage(r, LIMITS, later);
  assert.equal(u.session.used, 2);
  assert.equal(u.session.resetsAt, later + 5 * HOUR);
  assert.equal(u.weekly.used, 5);
  assert.equal(u.blockedBy, 'weekly');
  assert.equal(u.resetsAt, T0 + 7 * DAY);
});

test('a refund gives a message back without going below zero', () => {
  let r = addMessage(undefined, LIMITS, T0);
  r = refundMessage(r);
  assert.equal(getUsage(r, LIMITS, T0).session.used, 0);
  r = refundMessage(r);
  assert.equal(getUsage(r, LIMITS, T0).weekly.used, 0);
  assert.deepEqual(refundMessage(undefined), { session: undefined, weekly: undefined });
});

test('a record expires only when both windows have ended', () => {
  const r = addMessage(undefined, LIMITS, T0);
  assert.equal(isExpired(r, LIMITS, T0 + 6 * HOUR), false);
  assert.equal(isExpired(r, LIMITS, T0 + 7 * DAY), true);
});

test('durations read naturally', () => {
  assert.equal(formatDuration(20 * 1000), 'less than a minute');
  assert.equal(formatDuration(12 * 60000), '12 min');
  assert.equal(formatDuration(3 * HOUR + 41 * 60000), '3 hr 41 min');
  assert.equal(formatDuration(2 * HOUR), '2 hr');
  assert.equal(formatDuration(DAY + 4 * HOUR), '1 d 4 hr');
});
