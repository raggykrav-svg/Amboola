// Programs to ask Amboola for in Coding mode, worded the way people ask, and a check that
// each one really works, for code-eval.mjs. A check runs inside the program's page (in
// Chromium) after it has loaded, with the helpers below in window.__H, and returns
// { ok, why }. The checks are lenient: they look for what any working version would do
// (the item shows in the list, 7 + 8 = shows 15, the game moves once started), not for
// one way of writing it.
// 'tune' tasks may be read while changing the lessons; 'held' ones are kept for the score.
// '3d-tune' and '3d-held' are realistic 3D games (Amboola 4.5's kind, made with Amboola's 3D
// kit): their checks need WebGL (the eval gives the browser a software graphics chip), and see
// that the game is 3D and that what's played moves when it's driven, walked or flown.

// Put into the page once, before a check: window.__H.
export function helpers() {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const shown = (el) => {
    if (!el || !el.getBoundingClientRect) return false;
    const r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) return false;
    const s = getComputedStyle(el);
    return s.visibility !== 'hidden' && s.display !== 'none' && Number(s.opacity) > 0.05;
  };
  const label = (el) => String(el.innerText || el.textContent || el.value || el.getAttribute('aria-label') || el.title || el.getAttribute('alt') || '').replace(/\s+/g, ' ').trim();
  const ptr = (el, type, x, y) => {
    try {
      const P = type.indexOf('pointer') === 0 && window.PointerEvent ? PointerEvent : MouseEvent;
      el.dispatchEvent(new P(type, { bubbles: true, cancelable: true, composed: true, view: window, clientX: x, clientY: y, screenX: x, screenY: y, button: 0, buttons: /down|move/.test(type) ? 1 : 0, pointerId: 1, pointerType: 'mouse', isPrimary: true }));
    } catch (e) { /* an odd element */ }
  };
  const mid = (el) => {
    try { el.scrollIntoView({ block: 'center', inline: 'center' }); } catch (e) { /* fine */ }
    const r = el.getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2];
  };
  // A click, the way a mouse makes one: pointer and mouse down and up, then click.
  const tap = async (el, at = null) => {
    if (!el) return false;
    const [x, y] = at || mid(el);
    ptr(el, 'pointerdown', x, y); ptr(el, 'mousedown', x, y); ptr(el, 'pointerup', x, y); ptr(el, 'mouseup', x, y);
    try { if (!at && typeof el.click === 'function') el.click(); else ptr(el, 'click', x, y); } catch (e) { /* fine */ }
    await sleep(150);
    return true;
  };
  const drag = async (el, from, to, steps = 8) => {
    ptr(el, 'pointerdown', from[0], from[1]); ptr(el, 'mousedown', from[0], from[1]);
    for (let k = 1; k <= steps; k++) {
      const x = from[0] + ((to[0] - from[0]) * k) / steps;
      const y = from[1] + ((to[1] - from[1]) * k) / steps;
      ptr(el, 'pointermove', x, y); ptr(el, 'mousemove', x, y);
      await sleep(16);
    }
    ptr(el, 'pointerup', to[0], to[1]); ptr(el, 'mouseup', to[0], to[1]);
    await sleep(120);
  };
  const clickables = () => [...document.querySelectorAll('button,[role=button],input[type=button],input[type=submit],a,[onclick],.btn,.button')].filter(shown);
  const leaves = () => [...document.querySelectorAll('body *')].filter((el) => shown(el) && !el.children.length && !/^(SCRIPT|STYLE|INPUT|TEXTAREA)$/.test(el.tagName));
  // The first button (or else a small thing on the page) whose words match.
  const find = (re) => clickables().find((el) => re.test(label(el))) || leaves().find((el) => re.test(label(el)));
  const exact = (text) => clickables().find((el) => label(el) === text) || leaves().find((el) => label(el) === text);
  const click = async (re) => tap(typeof re === 'string' ? exact(re) : find(re));
  const fields = () => [...document.querySelectorAll('input,textarea')].filter((el) => shown(el) && !el.disabled && !el.readOnly
    && !/^(button|submit|checkbox|radio|color|range|file|hidden|reset|image|date|time)$/i.test(el.type || ''));
  const type = async (el, value) => {
    try { el.focus(); } catch (e) { /* fine */ }
    const d = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value');
    if (d && d.set) d.set.call(el, value); else el.value = value;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    await sleep(60);
  };
  const KC = { Enter: 13, ' ': 32, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40 };
  const KN = { Enter: 'Enter', ' ': 'Space', ArrowLeft: 'ArrowLeft', ArrowUp: 'ArrowUp', ArrowRight: 'ArrowRight', ArrowDown: 'ArrowDown' };
  // until: hold the key until it says so, for at most ms.
  const key = async (k, ms = 100, el = null, until = null) => {
    const t = el || document.activeElement || document.body;
    const make = (kind) => {
      const ev = new KeyboardEvent(kind, { key: k, code: KN[k] || `Key${k.toUpperCase()}`, bubbles: true, cancelable: true, composed: true, view: window });
      Object.defineProperty(ev, 'keyCode', { get: () => KC[k] || k.toUpperCase().charCodeAt(0) });
      Object.defineProperty(ev, 'which', { get: () => KC[k] || k.toUpperCase().charCodeAt(0) });
      return ev;
    };
    t.dispatchEvent(make('keydown'));
    if (k.length === 1 || k === 'Enter') t.dispatchEvent(make('keypress'));
    if (until) { const end = Date.now() + ms; while (!until() && Date.now() < end) await sleep(30); } else await sleep(ms);
    t.dispatchEvent(make('keyup'));
    await sleep(40);
  };
  // The page's words (without what's typed in boxes), and with it.
  const page = () => String(document.body ? document.body.innerText : '');
  const all = () => [page(), ...[...document.querySelectorAll('input,textarea,output,select')].map((el) => String(el.value || ''))].join('\n');
  const canvas = () => [...document.querySelectorAll('canvas')].filter(shown).sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0] || null;
  const shot = () => {
    const c = canvas();
    if (!c) return '';
    try { return c.toDataURL(); } catch (e) { return ''; }
  };
  // What the page looks like, roughly: the biggest canvas's picture, or else its HTML.
  const look = () => shot() || (document.body ? document.body.innerHTML : '');
  const START = /\b(start|play|begin|go|new game|tap|click|launch|ready|restart|again)\b/i;
  // Starts a game the ways a person would: its Start button, Enter, Space and a tap on it.
  const start = async () => {
    const b = clickables().find((el) => START.test(label(el)));
    if (b) await tap(b);
    await key('Enter');
    await key(' ');
    const c = canvas();
    if (c) await tap(c);
    await sleep(200);
  };
  // A game works when it moves once started (the arrows pressed too). Each way of starting
  // is tried in turn, and the game is watched after each one, because a later key can
  // pause a game an earlier one started (Space often pauses).
  const moving = async () => {
    const a = look();
    await key('ArrowRight', 200);
    await key('ArrowUp', 150);
    await sleep(700);
    return look() !== a;
  };
  const plays = async () => {
    const b = clickables().find((el) => START.test(label(el)));
    if (b) { await tap(b); await sleep(200); if (await moving()) return true; }
    await key('Enter'); await sleep(200);
    if (await moving()) return true;
    await key(' '); await sleep(200);
    if (await moving()) return true;
    const c = canvas();
    if (c) { await tap(c); await sleep(200); if (await moving()) return true; }
    return false;
  };
  // A game's Start (or Play) button, pressed when there is one, as a person would.
  const begin = async () => {
    const b = clickables().find((el) => !el.disabled && /\b(start|play|begin|new game)\b/i.test(label(el)));
    if (b) { await tap(b); await sleep(200); }
    return Boolean(b);
  };
  // The biggest set of things that look alike (same tag and classes, about the same size):
  // the cells of a board, or the cards of a game.
  const tiles = (least) => {
    const groups = new Map();
    for (const el of document.querySelectorAll('body *')) {
      if (!shown(el) || /^(SCRIPT|STYLE|BR|OPTION)$/.test(el.tagName)) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 20 || r.height < 20 || r.width > 400 || r.height > 400) continue;
      const k = `${el.tagName}.${String(el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className).split(/\s+/).filter((c) => !/^(x|o|flipped|flip|open|matched|revealed|active|selected|taken|show|shown)$/i.test(c)).sort().join('.')}|${Math.round(r.width / 10)}x${Math.round(r.height / 10)}`;
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(el);
    }
    return [...groups.values()].filter((g) => g.length >= least).sort((a, b) => b.length - a.length)[0] || [];
  };
  const numbers = (s) => (String(s).match(/-?\d+(?:\.\d+)?/g) || []).map(Number);
  const words = (s) => new Set(String(s).split(/\s+/).filter(Boolean));
  const yes = (why = '') => ({ ok: true, why });
  const no = (why) => ({ ok: false, why });
  // The button that adds or saves something (the checks run in the page, so it's here).
  const ADD = /^\s*(\+|add\b|add (a |an )?(task|item|todo|to-do|note)|save|create|submit|ok\b|new note|post)/i;
  // A 3D game: a WebGL canvas that fills most of the window, started, and (with Amboola's 3D
  // kit, which puts the game in window.amboolaGame) what's played moves when the up arrow is
  // held, or jumps with Space. Without the kit, the picture must change once started.
  const gl3d = () => {
    const c = canvas();
    if (!c || c.clientWidth * c.clientHeight < innerWidth * innerHeight * 0.5) return null;
    try { return c.getContext('webgl2') || c.getContext('webgl') ? c : null; } catch (e) { return null; }
  };
  // Two keys at once: the first held down while key() presses the second.
  const holding = (k) => {
    const t = document.activeElement || document.body;
    const make = (kind) => new KeyboardEvent(kind, { key: k, code: KN[k] || `Key${k.toUpperCase()}`, bubbles: true, cancelable: true, composed: true, view: window });
    t.dispatchEvent(make('keydown'));
    return () => t.dispatchEvent(make('keyup'));
  };
  // kind: what the player must be, as the kit made or controls it ('car', 'person' or 'plane'):
  // a driving game that steers a ball or a person doesn't count. platforms: boxes to jump
  // between, the nearest within 25 m of where the player starts.
  const plays3d = async ({ move = 3, jump = false, turn = true, kind = null, platforms = false } = {}) => {
    if (!gl3d()) return no('not a 3D game: no WebGL picture filling the window');
    const g = window.amboolaGame;
    if (!g) return (await plays()) ? yes('3D, without the kit') : no('the 3D game didn\'t move once started');
    if (!(await begin())) { await key('Enter'); await sleep(200); }
    if (g.state !== 'playing') return no('pressing Start didn\'t start the game');
    const t = g.target;
    if (!t) return no('nothing to play: no car, person or plane');
    const is = { car: Boolean(t.userData.drive), person: Boolean(t.userData.walk && t.userData.limbs), plane: Boolean(t.userData.fly) };
    const what = t.userData.drive ? (t.userData.wheels ? 'a car' : 'something driven') : t.userData.walk ? (t.userData.limbs ? 'a person' : 'something walking') : t.userData.fly ? 'something flying' : 'something';
    if (kind && !is[kind]) return no(`the player isn't a ${kind}: the controls and camera are on ${what}`);
    if (kind === 'car' && !t.userData.wheels) return no(`the player isn't a car: the controls and camera are on ${what}`);
    if (platforms) {
      const boxes = (g.solids || []).filter((b) => b.visible !== false);
      const near = Math.min(...boxes.map((b) => Math.hypot(b.position.x - t.position.x, b.position.z - t.position.z)));
      if (boxes.length < 3) return no(`no platforms to jump between (${boxes.length} boxes)`);
      if (!(near <= 25)) return no(`the nearest platform is ${near.toFixed(0)} m from the start`);
    }
    // Held for 1.5 seconds of the game's own time (the kit's clock), so a slow computer that
    // draws few pictures a second gets as long a drive as a fast one.
    const from = t.position.clone();
    const t0 = g.time;
    await key('ArrowUp', 20000, null, () => g.time - t0 >= 1.5);
    const moved = t.position.distanceTo(from);
    if (!(moved >= move)) return no(`holding the up arrow moved it ${moved.toFixed(1)} m`);
    // Steering: left (with up held, as a car turns only while it moves) for 1 second of game time.
    if (turn) {
      const yaw = () => { const v = t.getWorldDirection(new t.position.constructor()); return Math.atan2(v.x, v.z); };
      const y0 = yaw();
      const letGo = holding('ArrowUp');
      const t3 = g.time;
      await key('ArrowLeft', 20000, null, () => g.time - t3 >= 1);
      letGo();
      await sleep(40);
      let d = Math.abs(yaw() - y0);
      if (d > Math.PI) d = 2 * Math.PI - d;
      if (!(d >= 0.15)) return no(`holding the left arrow didn't turn it (${(d * 180 / Math.PI).toFixed(0)}°)`);
    }
    if (jump) {
      const y0 = t.position.y;
      let top = y0;
      const watch = setInterval(() => { top = Math.max(top, t.position.y); }, 30);
      const t1 = g.time;
      await key(' ', 4000, null, () => g.time - t1 >= 0.15);
      const t2 = g.time;
      const end = Date.now() + 10000;
      while (g.time - t2 < 0.5 && Date.now() < end) await sleep(30);
      clearInterval(watch);
      if (!(top > y0 + 0.5)) return no('Space didn\'t jump');
    }
    return g.state === 'over' ? no(`it ended at once: ${document.querySelector('.a3d-screen h1')?.textContent || ''}`) : yes(`moved ${moved.toFixed(0)} m`);
  };
  window.__H = { sleep, shown, label, ptr, tap, drag, clickables, leaves, find, exact, click, fields, type, key, page, all, canvas, shot, look, start, begin, plays, tiles, numbers, words, yes, no, ADD, gl3d, plays3d };
}

export const TASKS = [
  // ---------- tune ----------
  {
    id: 'todo', set: 'tune', ask: 'make a to do list app',
    check: async () => {
      const H = window.__H;
      const f = H.fields()[0];
      if (!f) return H.no('no text box to type a task in');
      await H.type(f, 'Buy milk');
      if (!(await H.click(/^\s*(\+|add\b|add (a |an )?(task|item|todo|to-do)|save|create|submit|ok\b)/i))) await H.key('Enter', 60, f);
      await H.sleep(200);
      return /buy milk/i.test(H.page()) ? H.yes() : H.no('typing "Buy milk" and adding it didn\'t show it in the list');
    },
  },
  {
    id: 'calc', set: 'tune', ask: 'make a calculator',
    check: async () => {
      const H = window.__H;
      for (const k of ['7', '+', '8', '=']) {
        const el = H.exact(k) || (k === '+' ? H.exact('＋') : null);
        if (!el) return H.no(`no ${k} button`);
        await H.tap(el);
      }
      await H.sleep(150);
      return /(^|[^\d.])15(\.0+)?([^\d.]|$)/.test(H.all()) ? H.yes() : H.no('7 + 8 = didn\'t show 15');
    },
  },
  {
    id: 'clicker', set: 'tune', ask: 'make a cookie clicker game',
    check: async () => {
      const H = window.__H;
      await H.begin();
      const before = H.numbers(H.all());
      // The cookie: the biggest thing named or labeled cookie or click, but not a shop's
      // button (buy, upgrade, reset) and not a score (it has numbers).
      const area = (el) => el.getBoundingClientRect().width * el.getBoundingClientRect().height;
      const cookie = [...document.querySelectorAll('body *')].filter((el) => H.shown(el) && !el.disabled
        && (/cookie|🍪|click|tap/i.test(H.label(el)) || /cookie|click/i.test(`${el.id} ${el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className}`))
        && !/\d|buy|upgrade|shop|store|reset|cost|price|sell/i.test(H.label(el))).sort((a, b) => area(b) - area(a))[0];
      const target = cookie || H.canvas() || H.clickables()[0];
      if (!target) return H.no('nothing to click');
      for (let i = 0; i < 5; i++) await H.tap(target);
      await H.sleep(150);
      const after = H.numbers(H.all());
      const up = after.some((n, i) => i < before.length && n > before[i]) || (after.length > before.length && after.some((n) => n >= 1));
      return up ? H.yes() : H.no('clicking the cookie 5 times didn\'t add points');
    },
  },
  {
    id: 'stopwatch', set: 'tune', ask: 'make a stopwatch with start, stop and reset buttons',
    check: async () => {
      const H = window.__H;
      if (!(await H.click(/\bstart\b/i))) return H.no('no Start button');
      await H.sleep(1300);
      const a = H.all();
      await H.sleep(600);
      if (H.all() === a) return H.no('the time didn\'t run after Start');
      if (!(await H.click(/\b(stop|pause)\b/i))) return H.no('no Stop button');
      await H.sleep(100);
      const b = H.all();
      await H.sleep(500);
      if (H.all() !== b) return H.no('Stop didn\'t stop the time');
      if (!(await H.click(/\b(reset|clear)\b/i))) return H.no('no Reset button');
      await H.sleep(150);
      return H.all() !== b ? H.yes() : H.no('Reset didn\'t change the time');
    },
  },
  {
    id: 'tictactoe', set: 'tune', ask: 'make tic tac toe',
    check: async () => {
      const H = window.__H;
      const cells = H.tiles(9);
      if (cells.length >= 9) {
        const before = document.body.innerHTML;
        await H.tap(cells[0]);
        await H.sleep(200);
        return document.body.innerHTML !== before ? H.yes() : H.no('clicking a square did nothing');
      }
      const c = H.canvas();
      if (!c) return H.no('no board of 9 squares');
      const r = c.getBoundingClientRect();
      const a = H.shot();
      await H.tap(c, [r.left + r.width / 6, r.top + r.height / 6]);
      await H.sleep(200);
      return H.shot() !== a ? H.yes() : H.no('clicking the board did nothing');
    },
  },
  {
    id: 'snake', set: 'tune', ask: 'can you make a snake game',
    check: async () => {
      const H = window.__H;
      return (await H.plays()) ? H.yes() : H.no('the game didn\'t move once started');
    },
  },
  {
    id: 'password', set: 'tune', ask: 'make a password generator',
    check: async () => {
      const H = window.__H;
      const before = H.words(H.all());
      if (!(await H.click(/generate|new password|create|make|password|go\b/i))) return H.no('no Generate button');
      await H.sleep(150);
      const fresh = [...H.words(H.all())].filter((w) => !before.has(w) && w.length >= 8);
      return fresh.length ? H.yes() : H.no('Generate didn\'t show a new password of 8 or more characters');
    },
  },
  {
    id: 'quiz', set: 'tune', ask: 'make a quiz game about animals',
    check: async () => {
      const H = window.__H;
      if (!/\?/.test(H.all())) await H.click(/\b(start|play|begin)\b/i);
      await H.sleep(150);
      if (!/\?/.test(H.all())) return H.no('no question on the page');
      const before = document.body.innerHTML;
      const answer = H.clickables().find((el) => !/\b(start|next|submit|check|restart|play|again|reset)\b/i.test(H.label(el)));
      const radio = [...document.querySelectorAll('input[type=radio]')].find(H.shown);
      if (answer) await H.tap(answer);
      else if (radio) { await H.tap(radio); await H.click(/\b(submit|check|next|answer)\b/i); }
      else return H.no('no answers to pick');
      await H.sleep(300);
      return document.body.innerHTML !== before ? H.yes() : H.no('picking an answer did nothing');
    },
  },
  {
    id: 'draw', set: 'tune', ask: 'make a drawing app where i can draw with the mouse and choose colors',
    check: async () => {
      const H = window.__H;
      const c = H.canvas();
      if (!c) return H.no('no canvas to draw on');
      try { c.scrollIntoView({ block: 'center' }); } catch (e) { /* fine */ }
      const r = c.getBoundingClientRect();
      const a = H.shot();
      await H.drag(c, [r.left + r.width * 0.3, r.top + r.height * 0.4], [r.left + r.width * 0.6, r.top + r.height * 0.6]);
      return H.shot() !== a ? H.yes() : H.no('dragging on the canvas drew nothing');
    },
  },
  {
    id: 'pong', set: 'tune', ask: 'make pong',
    check: async () => {
      const H = window.__H;
      return (await H.plays()) ? H.yes() : H.no('the game didn\'t move once started');
    },
  },
  {
    id: 'dice', set: 'tune', ask: 'make a dice roller',
    check: async () => {
      const H = window.__H;
      const before = H.look();
      const roll = H.find(/\b(roll|throw|shake)\b|🎲/i) || H.find(/dice|die/i);
      if (!roll) return H.no('no Roll button');
      await H.tap(roll);
      await H.sleep(900);
      if (H.look() !== before) return H.yes();
      await H.tap(roll);
      await H.sleep(900);
      return H.look() !== before ? H.yes() : H.no('rolling didn\'t show a result');
    },
  },
  {
    id: 'temp', set: 'tune', ask: 'make a temperature converter from celsius to fahrenheit',
    check: async () => {
      const H = window.__H;
      const f = H.fields()[0];
      if (!f) return H.no('no box to type a temperature in');
      await H.type(f, '100');
      if (!(await H.click(/convert|calculate|go\b|=/i))) await H.key('Enter', 60, f);
      await H.sleep(150);
      return /(^|[^\d.])(212|37\.7|37\.8)/.test(H.all()) ? H.yes() : H.no('100 didn\'t convert to 212 (or 37.8)');
    },
  },
  // ---------- held out ----------
  {
    id: 'notes', set: 'held', ask: 'make a notes app that saves my notes',
    check: async () => {
      const H = window.__H;
      const boxOf = () => H.fields().find((el) => el.tagName === 'TEXTAREA') || H.fields()[0];
      // The box can be behind a "+ New note" button, as a person would find it.
      let box = boxOf();
      if (!box && (await H.click(H.ADD))) { await H.sleep(300); box = boxOf(); }
      if (!box) return H.no('no box to write a note in');
      for (const f of H.fields()) if (f !== box && f.type !== 'search') await H.type(f, 'Grandma');
      await H.type(box, 'Call grandma');
      // Save (or Add) before the button that opened the box, which would only open it again.
      const saved = (await H.click(/^\s*(save|add|create|submit|ok|done|post)\b/i)) || (await H.click(H.ADD));
      if (!saved && box.tagName !== 'TEXTAREA') await H.key('Enter', 60, box);
      await H.sleep(200);
      return /call grandma/i.test(H.page()) ? H.yes() : H.no('writing a note and saving it didn\'t show it');
    },
  },
  {
    id: 'rps', set: 'held', ask: 'make rock paper scissors where i play against the computer',
    check: async () => {
      const H = window.__H;
      const rock = /rock|🪨|✊/i;
      const said = (before) => H.page() !== before && /\b(win|won|wins|lose|lost|loses|tie|tied|draw|beats)\b/i.test(H.page());
      // Some games show the computer's hand after a moment: wait up to 2 s, as a person would.
      const waits = async (before) => { for (let k = 0; k < 20; k += 1) { await H.sleep(100); if (said(before)) return true; } return false; };
      if (!H.find(rock)) await H.begin();
      let before = H.page();
      if (!(await H.click(rock))) return H.no('no Rock button');
      if (!(await waits(before))) {
        // A round that needs its Start, Play or Shoot button too.
        before = H.page();
        if (!((await H.begin()) || (await H.click(/\b(shoot|go|throw|fight)\b/i)))) return H.no('picking Rock didn\'t say who won');
        await H.click(rock);
        if (!(await waits(before))) return H.no('picking Rock didn\'t say who won');
      }
      // A person plays more than one round: Paper (or else Scissors) plays the next one, after
      // the game's Play Again or Next button when it has one.
      const next = async () => {
        for (const pick of [/paper|✋|📄/i, /scissors|✌|✂/i]) {
          const b4 = H.page();
          if ((await H.click(pick)) && (await waits(b4))) return true;
        }
        return false;
      };
      if (await next()) return H.yes();
      if ((await H.click(/\b(again|next|new round|replay|restart|reset|continue)\b/i)) && (await next())) return H.yes();
      return H.no('it played one round, but not another');
    },
  },
  {
    id: 'memory', set: 'held', ask: 'make a memory card matching game',
    check: async () => {
      const H = window.__H;
      if (H.tiles(8).length < 8) await H.click(/\b(start|play|begin|new game)\b/i);
      const cards = H.tiles(8);
      if (cards.length >= 8) {
        let before = document.body.innerHTML;
        await H.tap(cards[0]);
        await H.sleep(300);
        if (document.body.innerHTML !== before) return H.yes();
        if (!(await H.begin())) return H.no('clicking a card did nothing');
        const again = H.tiles(8);
        before = document.body.innerHTML;
        if (again[0]) await H.tap(again[0]);
        await H.sleep(300);
        return document.body.innerHTML !== before ? H.yes() : H.no('clicking a card did nothing');
      }
      const c = H.canvas();
      if (!c) return H.no('no cards (8 or more) on the page');
      const r = c.getBoundingClientRect();
      const a = H.shot();
      await H.tap(c, [r.left + r.width / 8, r.top + r.height / 6]);
      await H.sleep(300);
      return H.shot() !== a ? H.yes() : H.no('clicking a card did nothing');
    },
  },
  {
    id: 'guess', set: 'held', ask: 'make a guess the number game',
    check: async () => {
      const H = window.__H;
      if (!H.fields()[0]) await H.click(/\b(start|play|begin|new game)\b/i);
      const f = H.fields()[0];
      if (!f) return H.no('no box to type a guess in');
      const before = H.page();
      await H.type(f, '50');
      if (!(await H.click(/\b(guess|check|submit|go|try|enter|ok)\b/i))) await H.key('Enter', 60, f);
      await H.sleep(250);
      const after = H.page();
      return after !== before && /(high|low|big|small|correct|right|got it|more|less|up\b|down\b|too)/i.test(after) ? H.yes() : H.no('guessing 50 didn\'t say higher, lower or right');
    },
  },
  {
    id: 'clock', set: 'held', ask: 'make a digital clock',
    check: async () => {
      const H = window.__H;
      if (/\b\d{1,2}:\d{2}\b/.test(H.all())) return H.yes();
      const a = H.shot();
      if (!a) return H.no('no time on the page');
      await H.sleep(1200);
      return H.shot() !== a ? H.yes() : H.no('no time on the page');
    },
  },
  {
    id: 'flappy', set: 'held', ask: 'make a game where a bird flies between pipes when you tap',
    check: async () => {
      const H = window.__H;
      return (await H.plays()) ? H.yes() : H.no('the game didn\'t move once started');
    },
  },
  {
    id: 'tip', set: 'held', ask: 'make a tip calculator',
    check: async () => {
      const H = window.__H;
      const f = H.fields();
      if (!f.length) return H.no('no box for the bill');
      const before = new Set(H.numbers(H.all()));
      await H.type(f[0], '100');
      if (f[1]) await H.type(f[1], '15');
      await H.click(/\b15\s*%/);
      await H.click(/calculate|tip\b|go\b|=/i);
      await H.sleep(150);
      const now = H.numbers(H.all()).filter((n) => !before.has(n) || n === 15 || n === 115);
      const tips = [10, 12, 15, 18, 20, 25];
      return now.some((n) => tips.includes(n) || tips.includes(n - 100)) ? H.yes() : H.no('a bill of 100 didn\'t show a tip');
    },
  },
  {
    id: 'colors', set: 'held', ask: 'make a button that changes the background to a random color',
    check: async () => {
      const H = window.__H;
      const bg = () => [document.body, document.documentElement, ...document.querySelectorAll('body > *')].map((el) => getComputedStyle(el).backgroundColor + getComputedStyle(el).backgroundImage).join('|');
      const before = bg();
      const b = H.find(/change|colou?r|random|click|new|press/i) || H.clickables()[0];
      if (!b) return H.no('no button');
      await H.tap(b);
      await H.sleep(700);
      if (bg() !== before) return H.yes();
      await H.tap(b);
      await H.sleep(700);
      return bg() !== before ? H.yes() : H.no('the button didn\'t change the background');
    },
  },
  {
    id: 'breakout', set: 'held', ask: 'make a brick breaker game',
    check: async () => {
      const H = window.__H;
      return (await H.plays()) ? H.yes() : H.no('the game didn\'t move once started');
    },
  },
  {
    id: 'typing', set: 'held', ask: 'make a typing speed test',
    check: async () => {
      const H = window.__H;
      if (!H.fields()[0]) await H.click(/\b(start|play|begin|go)\b/i);
      const f = H.fields()[0];
      if (!f) return H.no('no box to type in');
      await H.click(/\b(start|begin|go)\b/i);
      const before = document.body.innerHTML.replace(/value="[^"]*"/g, '');
      let typed = '';
      for (const ch of 'The quick brown') {
        typed += ch;
        await H.key(ch, 10, f);
        await H.type(f, typed);
      }
      await H.sleep(1100);
      return document.body.innerHTML.replace(/value="[^"]*"/g, '') !== before ? H.yes() : H.no('typing didn\'t change anything on the page');
    },
  },
  {
    id: 'countdown', set: 'held', ask: 'make a countdown timer',
    check: async () => {
      const H = window.__H;
      const f = H.fields();
      if (f.length === 1) await H.type(f[0], '10');
      else if (f.length > 1) await H.type(f[f.length - 1], '10');
      if (!(await H.click(/\b(start|go|begin|count)\b/i))) return H.no('no Start button');
      await H.sleep(1300);
      const a = H.look();
      await H.sleep(1100);
      return H.look() !== a ? H.yes() : H.no('the time didn\'t count down after Start');
    },
  },
  {
    id: 'shopping', set: 'held', ask: 'make a shopping list where i add items with prices and it shows the total',
    check: async () => {
      const H = window.__H;
      const f = H.fields();
      if (f.length < 2) return H.no('no boxes for an item and its price');
      const price = f.find((el) => el.type === 'number' || /price|cost|\$|amount/i.test(`${el.placeholder} ${el.id} ${el.name}`)) || f[1];
      const name = f.find((el) => el !== price);
      const add = async (item, cost) => {
        await H.type(name, item);
        await H.type(price, cost);
        if (!(await H.click(H.ADD))) await H.key('Enter', 60, price);
        await H.sleep(200);
      };
      await add('Apples', '2.5');
      const p = H.page();
      if (!(/apples/i.test(p) && /2\.50?\b/.test(p))) return H.no('adding Apples at 2.50 didn\'t show it');
      await add('Bread', '1.5');
      return /bread/i.test(H.page()) && /(^|[^\d.])4(\.00?)?(?![\d.])/.test(H.page()) ? H.yes() : H.no('adding Bread at 1.50 didn\'t show a total of 4.00');
    },
  },
  // ---------- realistic 3D games ----------
  {
    id: 'race3d', set: '3d-tune', gl: true, ask: 'make a realistic 3d racing game',
    check: async () => window.__H.plays3d({ move: 2, kind: 'car' }),
  },
  {
    id: 'plane3d', set: '3d-tune', gl: true, ask: 'make a 3d game where you fly a plane through rings',
    check: async () => window.__H.plays3d({ move: 10, kind: 'plane' }),
  },
  {
    id: 'coins3d', set: '3d-tune', gl: true, ask: 'make a 3d game where you walk around and collect coins',
    check: async () => window.__H.plays3d({ move: 2, kind: 'person' }),
  },
  {
    id: 'city3d', set: '3d-held', gl: true, ask: 'make a realistic driving game in a city at night',
    check: async () => window.__H.plays3d({ move: 2, kind: 'car' }),
  },
  {
    id: 'snow3d', set: '3d-held', gl: true, ask: 'make a 3d game where you drive through a snowy forest and avoid the trees',
    check: async () => window.__H.plays3d({ move: 2, kind: 'car' }),
  },
  {
    id: 'parkour3d', set: '3d-held', gl: true, ask: 'make a 3d parkour game where you jump between platforms',
    check: async () => window.__H.plays3d({ move: 2, jump: true, kind: 'person', platforms: true }),
  },
  // ---------- 3d-held2: written after the first 3D games kept back (3d-held) had been scored
  // and the kit changed for what went wrong in them, so these are the fair test of the kit as
  // it is now. Kept back like the others: never used to change the kit or the lessons. ----------
  {
    id: 'rally3d', set: '3d-held2', gl: true, ask: 'make a 3d desert rally game where you race through checkpoints',
    check: async () => window.__H.plays3d({ move: 2, kind: 'car' }),
  },
  {
    id: 'stars3d', set: '3d-held2', gl: true, ask: 'make a 3d game where you fly a plane over the mountains and collect stars',
    check: async () => window.__H.plays3d({ move: 10, kind: 'plane' }),
  },
  {
    id: 'treasure3d', set: '3d-held2', gl: true, ask: 'make a 3d game where you explore a forest on foot and find hidden treasure chests',
    check: async () => window.__H.plays3d({ move: 2, kind: 'person' }),
  },
  // ---------- 3d-held3: written after 3d-held2 had been scored and the kit changed for it
  // (mountains, checkpoints, fly in km/h, the keys for a player the game forgot), so these
  // are the fair test of the kit and the lesson as they are now. Never used to change them. ----------
  {
    id: 'fuel3d', set: '3d-held3', gl: true, ask: 'make a realistic 3d game where you drive through the mountains and collect fuel cans',
    check: async () => window.__H.plays3d({ move: 2, kind: 'car' }),
  },
  {
    id: 'pilot3d', set: '3d-held3', gl: true, ask: 'make a 3d game where you fly a plane over a city at night and fly through rings',
    check: async () => window.__H.plays3d({ move: 10, kind: 'plane' }),
  },
  {
    id: 'runner3d', set: '3d-held3', gl: true, ask: 'make a 3d game where you run around a city and collect coins before the time runs out',
    check: async () => window.__H.plays3d({ move: 2, kind: 'person' }),
  },
];
