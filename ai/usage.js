// Usage limits: a 5-hour limit and a weekly limit, counted in messages.
// Shared by the app (to show the meters) and the server (to enforce them).
//
// Each limit is a window. The window starts with the first message sent after the
// previous window ended, and resets a fixed time later (5 hours, or 7 days).
// A record looks like { session: { start, count }, weekly: { start, count } }.

export const HOUR = 60 * 60 * 1000;
export const DAY = 24 * HOUR;

function windowState(win, durationMs, limit, now) {
  const active = Boolean(win && win.start && now < win.start + durationMs);
  const used = active ? win.count : 0;
  return {
    used,
    limit,
    remaining: Math.max(0, limit - used),
    percent: limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 100,
    resetsAt: active ? win.start + durationMs : null,
  };
}

// How much of each limit is used right now.
export function getUsage(record, limits, now = Date.now()) {
  const session = windowState(record?.session, limits.sessionHours * HOUR, limits.sessionMessages, now);
  const weekly = windowState(record?.weekly, limits.weeklyDays * DAY, limits.weeklyMessages, now);
  let blockedBy = null;
  if (weekly.remaining <= 0) blockedBy = 'weekly';
  else if (session.remaining <= 0) blockedBy = 'session';
  const resetsAt = blockedBy === 'weekly' ? weekly.resetsAt : blockedBy === 'session' ? session.resetsAt : null;
  return { session, weekly, blockedBy, resetsAt };
}

// Which limit stops a message that uses `cost` messages ('weekly' or 'session'),
// or null when there is room for it.
export function limitFor(usage, cost = 1) {
  if (usage.weekly.remaining < cost) return 'weekly';
  if (usage.session.remaining < cost) return 'session';
  return null;
}

// A new record with one more message counted in both windows.
export function addMessage(record, limits, now = Date.now(), amount = 1) {
  const bump = (win, durationMs) =>
    win && win.start && now < win.start + durationMs
      ? { start: win.start, count: win.count + amount }
      : { start: now, count: amount };
  return {
    session: bump(record?.session, limits.sessionHours * HOUR),
    weekly: bump(record?.weekly, limits.weeklyDays * DAY),
  };
}

// Gives a message back, for example when the AI service failed before answering.
export function refundMessage(record, amount = 1) {
  const give = (win) => (win ? { start: win.start, count: Math.max(0, win.count - amount) } : win);
  return { session: give(record?.session), weekly: give(record?.weekly) };
}

// True when both windows have ended, so the record can be forgotten.
export function isExpired(record, limits, now = Date.now()) {
  const u = getUsage(record, limits, now);
  return u.session.resetsAt === null && u.weekly.resetsAt === null;
}

// "3 hr 41 min", "12 min", "less than a minute"
export function formatDuration(ms) {
  const minutes = Math.ceil(ms / 60000);
  if (minutes <= 1) return 'less than a minute';
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const mins = minutes % 60;
  if (days > 0) return hours > 0 ? `${days} d ${hours} hr` : `${days} d`;
  if (hours > 0) return mins > 0 ? `${hours} hr ${mins} min` : `${hours} hr`;
  return `${mins} min`;
}

// "6:42 PM" today, "Tue 6:42 PM" on another day.
export function formatClock(ts, now = Date.now()) {
  const d = new Date(ts);
  const time = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const sameDay = new Date(now).toDateString() === d.toDateString();
  return sameDay ? time : `${d.toLocaleDateString([], { weekday: 'short' })} ${time}`;
}
