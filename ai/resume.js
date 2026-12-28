// Carrying on after the app was closed (app.js). While Amboola writes, the chat is saved every
// couple of seconds, so when the app is closed, or the phone stops it, the chat is still there
// when it opens again: the reply that was being written carries on from where it stopped, and a
// program that wasn't tested yet is tested (and its build goes on).

// What Claude reads after its answer so far, to write the rest. It starts like the app's
// other automatic messages, which the server knows (server.js, REPORT_RE): carrying on counts as
// 1 message there, like a fix.
export const RESUME_NOTE = '[Automatic message from the Amboola app, not typed by the person] The app was closed while you were writing your answer above, so it stopped part way, ' +
  'at the very end of it. Carry on writing it from exactly where it stops, as if it never stopped: ' +
  "don't repeat any of it, don't start again, and don't say that you're carrying on. If it stops inside a code block, keep writing that code block.";

// What Claude reads when the app closed before it wrote anything: it answers now.
export const RESUME_EMPTY = '[Automatic message from the Amboola app, not typed by the person] The app was closed before you answered the message above, so answer it now, as you would have.';

// The answer so far with the rest after it. When the rest starts with the end of what was
// there (12 characters or more of it), that part shows once.
export function joinOn(from, more) {
  const most = Math.min(400, from.length, more.length);
  for (let k = most; k >= 12; k -= 1) if (from.endsWith(more.slice(0, k))) return from + more.slice(k);
  return from + more;
}

// When the chats load: a reply that was still being written when the app closed is
// 'interrupted' if it's its chat's last message (it carries on), or 'stopped'. A test that
// hadn't finished is 'interrupted' on the last message (it runs when the app opens), and
// dropped on an earlier one.
export function markUnfinished(chats) {
  for (const c of chats) {
    const last = c.messages[c.messages.length - 1];
    for (const m of c.messages) {
      if (m.status === 'thinking' || m.status === 'streaming') m.status = m === last ? 'interrupted' : 'stopped';
      if (m.test && (m.test.state === 'waiting' || m.test.state === 'running')) {
        if (m === last) m.test.state = 'interrupted';
        else delete m.test; // never finished
      }
    }
  }
}

// A chat whose last reply carries on: still being written, or its program not tested yet.
export function unfinished(chat) {
  const m = chat.messages[chat.messages.length - 1];
  return m?.role === 'assistant' && (m.status === 'interrupted' || m.test?.state === 'interrupted');
}

// The chat that opens with the app: the newest one that carries on, or the one that was open
// (was: its id) if the app was closed less than an hour ago (away, in ms), or none (a new chat).
export function chatToOpen(chats, { was = '', away = Infinity } = {}) {
  const going = chats.filter(unfinished).sort((a, b) => b.updatedAt - a.updatedAt)[0];
  if (going) return going.id;
  return away < 60 * 60 * 1000 && was && chats.some((c) => c.id === was) ? was : null;
}
