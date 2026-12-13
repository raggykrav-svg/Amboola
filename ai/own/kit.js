// Amboola's game kit: how MEGAcode works on Amboola 1.3 and 1.5.
//
// A small model can't write a whole game line by line, so it does what it can do
// well: it reads the request and writes a build plan,
//
//   ```plan
//   game: racing
//   title: Midnight Turbo
//   player: sports car
//   color: blue
//   theme: night
//   speed: fast
//   difficulty: normal
//   enemies: 6
//   extras: coins, nitro
//   ```
//
// and this kit turns the plan into a complete game in one HTML page: menus, sound,
// touch controls, effects, the best score. The plan's words (games, players, themes,
// extras) are the ones train/megacode.py taught the models, so keep the two in step.

import { runtime } from './kit/runtime.js';
import { drawCritter, drawCar, drawShip, drawAlien, drawFlyer, drawCoin, drawPower } from './kit/draw.js';
import { racing } from './kit/racing.js';
import { platformer, runner } from './kit/side.js';
import { shooter, flappy } from './kit/sky.js';
import { snake, breakout, pong, maze, memory } from './kit/board.js';

export const COLORS = ['red', 'blue', 'green', 'yellow', 'orange', 'purple', 'pink', 'white', 'black', 'gold', 'silver', 'cyan'];
const HEX = { red: '#ff3b47', blue: '#2f80ff', green: '#2fd162', yellow: '#ffd426', orange: '#ff8c1a', purple: '#9d5cff', pink: '#ff5fb0', white: '#f4f6ff', black: '#2a2d36', gold: '#ffc72e', silver: '#c7cfdb', cyan: '#1fd5f0' };

export const GAMES = {
  racing: {
    noun: 'racing game', make: racing, draw: [drawCar, drawCoin, drawPower],
    players: ['sports car', 'race car', 'car', 'truck', 'monster truck', 'police car', 'kart', 'motorbike', 'supercar', 'taxi'], player: 'sports car', color: 'red',
    themes: ['day', 'night', 'desert', 'snow', 'city', 'neon', 'forest', 'beach', 'retro'], theme: 'day',
    foes: 'cars', enemies: 6, extras: ['coins', 'nitro', 'shield', 'lives', 'timer', 'police'], defaults: ['coins', 'nitro'],
    words: ['Racer', 'Rush', 'Drive', 'Speed', 'Turbo', 'Highway', 'Rally', 'Velocity', 'Drift'],
    find: /\b(rac(e|ing|er)|car|cars|driv(e|ing)|drift|highway|traffic|kart|truck|road)\b/,
  },
  platformer: {
    noun: 'platformer', make: platformer, draw: [drawCritter, drawCoin, drawPower],
    players: ['hero', 'ninja', 'robot', 'cat', 'knight', 'fox', 'dino', 'frog', 'astronaut', 'slime'], player: 'hero', color: 'red',
    themes: ['day', 'night', 'jungle', 'snow', 'lava', 'candy', 'space', 'castle', 'forest', 'retro'], theme: 'day',
    foes: 'enemies', enemies: 4, extras: ['coins', 'double jump', 'lives', 'boss', 'powerups', 'levels', 'timer'], defaults: ['coins', 'lives'],
    words: ['Quest', 'Jump', 'Leap', 'Adventure', 'Hop', 'Heroes', 'Legends', 'Run'],
    find: /\b(platform(er|s)?|jump and run|side ?scroll(er|ing)?|mario|jump(ing)? on|adventure)\b/,
  },
  shooter: {
    noun: 'space shooter', make: shooter, draw: [drawShip, drawAlien, drawPower],
    players: ['spaceship', 'jet', 'ufo', 'rocket', 'fighter', 'starship'], player: 'spaceship', color: 'cyan',
    themes: ['space', 'night', 'neon', 'retro', 'ocean', 'lava'], theme: 'space',
    foes: 'aliens', enemies: 8, extras: ['powerups', 'boss', 'shield', 'lasers', 'bombs', 'lives', 'levels'], defaults: ['powerups', 'lives'],
    words: ['Blaster', 'Invaders', 'Galaxy', 'Star', 'Strike', 'Defender', 'Nova', 'Storm'],
    find: /\b(shoot(er|ing|em up)?|shmup|aliens?|invaders?|space ?ships?|galaxy|galaga|blast(er)?)\b/,
  },
  snake: {
    noun: 'snake game', make: snake, draw: [],
    players: ['snake', 'worm', 'dragon', 'train'], player: 'snake', color: 'green',
    themes: ['day', 'night', 'neon', 'retro', 'jungle', 'candy', 'space'], theme: 'neon',
    foes: 'walls', enemies: 0, extras: ['walls', 'golden apples', 'lives', 'speed up'], defaults: ['golden apples', 'speed up'],
    words: ['Snake', 'Serpent', 'Slither', 'Viper', 'Coil'],
    find: /\b(snake|worm|slither|nokia)\b/,
  },
  breakout: {
    noun: 'brick breaker', make: breakout, draw: [drawPower],
    players: ['paddle'], player: 'paddle', color: 'blue',
    themes: ['neon', 'space', 'candy', 'retro', 'ocean', 'night'], theme: 'neon',
    foes: 'bricks', enemies: 0, extras: ['powerups', 'lives', 'levels', 'multiball', 'lasers'], defaults: ['powerups', 'lives', 'levels'],
    words: ['Breaker', 'Smash', 'Bricks', 'Bounce', 'Blast'],
    find: /\b(break ?out|bricks?|arkanoid|block breaker)\b/,
  },
  flappy: {
    noun: 'flying game', make: flappy, draw: [drawFlyer, drawCoin, drawPower],
    players: ['bird', 'bat', 'plane', 'dragon', 'bee', 'rocket', 'ghost'], player: 'bird', color: 'yellow',
    themes: ['day', 'night', 'city', 'space', 'candy', 'ocean', 'forest'], theme: 'day',
    foes: 'pipes', enemies: 0, extras: ['coins', 'shield', 'lives'], defaults: ['coins'],
    words: ['Flap', 'Wings', 'Sky', 'Flyer', 'Glide', 'Soar'],
    find: /\b(flapp?y|flap|tap to fly|pipes?|fly(ing)? (bird|game))\b/,
  },
  pong: {
    noun: 'pong game', make: pong, draw: [drawPower],
    players: ['paddle'], player: 'paddle', color: 'white',
    themes: ['neon', 'retro', 'night', 'space', 'ocean'], theme: 'retro',
    foes: 'computer', enemies: 0, extras: ['powerups', 'two players'], defaults: [],
    words: ['Pong', 'Rally', 'Paddle', 'Volley', 'Bounce'],
    find: /\b(pong|ping ?pong|table tennis|tennis|air hockey|paddle game)\b/,
  },
  runner: {
    noun: 'endless runner', make: runner, draw: [drawCritter, drawFlyer, drawCoin, drawPower],
    players: ['runner', 'dino', 'ninja', 'robot', 'cat', 'dog', 'knight'], player: 'runner', color: 'orange',
    themes: ['day', 'night', 'desert', 'city', 'jungle', 'snow', 'lava'], theme: 'desert',
    foes: 'obstacles', enemies: 5, extras: ['coins', 'double jump', 'shield', 'magnet', 'lives'], defaults: ['coins'],
    words: ['Dash', 'Run', 'Sprint', 'Escape', 'Rush', 'Runner'],
    find: /\b(endless|runner|running|subway|temple run|dino (game|runner)|run and jump)\b/,
  },
  maze: {
    noun: 'maze game', make: maze, draw: [drawCritter, drawCoin, drawPower],
    players: ['hero', 'mouse', 'robot', 'knight', 'ghost'], player: 'hero', color: 'yellow',
    themes: ['dungeon', 'neon', 'forest', 'space', 'candy', 'retro'], theme: 'dungeon',
    foes: 'ghosts', enemies: 3, extras: ['keys', 'coins', 'timer', 'levels', 'lives'], defaults: ['coins', 'levels'],
    words: ['Maze', 'Labyrinth', 'Escape', 'Dungeon', 'Maze Runner'],
    find: /\b(maze|labyrinth|dungeon|pac ?man|ghosts?)\b/,
  },
  memory: {
    noun: 'memory game', make: memory, draw: [],
    players: ['cards'], player: 'cards', color: 'purple',
    themes: ['animals', 'space', 'food', 'sports', 'emoji', 'neon'], theme: 'animals',
    foes: 'cards', enemies: 0, extras: ['timer', 'levels'], defaults: ['timer'],
    words: ['Memory', 'Match', 'Pairs', 'Flip', 'Recall'],
    find: /\b(memory|matching|match(ing)? (game|cards|pairs)|pairs|concentration|card game)\b/,
  },
};
export const GAME_IDS = Object.keys(GAMES);

const THEME_WORDS = {
  night: /\b(night|dark|midnight)\b/, desert: /\b(desert|sand|dunes?|sahara)\b/, snow: /\b(snow|snowy|winter|ice|icy|frozen)\b/,
  city: /\b(city|town|downtown|street)\b/, neon: /\b(neon|synthwave|glow(ing)?)\b/, forest: /\b(forest|woods?|trees)\b/, beach: /\b(beach|sea ?side|by the sea)\b/,
  retro: /\b(retro|pixel|8 ?bit|old arcade|arcade style)\b/, jungle: /\b(jungle|rainforest)\b/, lava: /\b(lava|volcano|fire world|inferno)\b/,
  candy: /\b(candy|sweets?|sugar)\b/, space: /\b(space|stars|galaxy|planets?)\b/, castle: /\b(castle|kingdom)\b/, ocean: /\b(ocean|underwater|under the sea)\b/,
  dungeon: /\b(dungeon|crypt|cave)\b/, animals: /\banimals?\b/, food: /\bfood\b/, sports: /\bsports?\b/, emoji: /\bemojis?\b/, day: /\b(day|daytime|sunny)\b/,
};
const EXTRA_WORDS = {
  coins: /\b(coins?|money|gold)\b/, nitro: /\b(nitro|turbo|boost)\b/, shield: /\bshields?\b/, lives: /\b(lives|hearts?)\b/, timer: /\b(timer|countdown|time limit)\b/,
  police: /\b(police|cops?)\b/, 'double jump': /\bdouble jump\b/, boss: /\bboss\b/, powerups: /\bpower ?-?ups?\b/, levels: /\blevels?\b/,
  lasers: /\blasers?\b/, bombs: /\bbombs?\b/, walls: /\bwalls?\b/, 'golden apples': /\b(golden apples?|bonus food)\b/, 'speed up': /\b(speeds? up|gets faster)\b/,
  multiball: /\b(multi ?ball|many balls|extra balls)\b/, 'two players': /\b(two|2) players?\b|\bfriend mode\b/, magnet: /\bmagnet\b/, keys: /\bkeys?\b/,
};

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// The game a request asks for, from its words ('' when it doesn't say).
export function gameFromWords(text) {
  const t = ` ${String(text || '').toLowerCase()} `;
  for (const id of ['memory', 'maze', 'pong', 'breakout', 'flappy', 'snake', 'runner', 'shooter', 'platformer', 'racing']) if (GAMES[id].find.test(t)) return id;
  return '';
}

// A plan worked out from the request's own words: what the kit falls back on when
// the model's plan is missing or has parts it can't use.
export function guessPlan(text, game = '') {
  const t = ` ${String(text || '').toLowerCase()} `;
  const id = GAMES[game] ? game : gameFromWords(t) || 'racing';
  const g = GAMES[id];
  const plan = { game: id };
  const color = COLORS.find((c) => new RegExp(`\\b${c}\\b`).test(t));
  if (color) plan.color = color;
  const player = [...g.players].sort((a, b) => b.length - a.length).find((p) => t.includes(` ${p}`));
  if (player) plan.player = player;
  const theme = g.themes.find((th) => THEME_WORDS[th]?.test(t));
  if (theme) plan.theme = theme;
  if (/\b(super |really |very )?(fast|quick|high speed)\b/.test(t)) plan.speed = 'fast';
  else if (/\b(slow|relaxed)\b/.test(t)) plan.speed = 'slow';
  if (/\b(hard|difficult|challenging|impossible|for pros|for experts)\b/.test(t)) plan.difficulty = 'hard';
  else if (/\b(easy|simple|for (little )?kids|for beginners)\b/.test(t)) plan.difficulty = 'easy';
  const extras = g.extras.filter((e) => EXTRA_WORDS[e]?.test(t));
  if (extras.length) plan.extras = [...new Set([...g.defaults, ...extras])];
  const lives = t.match(/\b(\d)\s+(lives|life|hearts?)\b/);
  if (lives) plan.lives = clamp(Number(lives[1]), 1, 9);
  if (g.enemies) {
    const n = t.match(/\b(\d{1,2})\s+(enemies|cars|aliens|obstacles|ghosts|monsters)\b/);
    if (n) plan.enemies = clamp(Number(n[1]), 1, 30);
    else if (/\b(lots of|many|tons of|a lot of)\b/.test(t)) plan.enemies = Math.min(30, g.enemies * 2 + 2);
    else if (/\b(few|not many|only a few)\b/.test(t)) plan.enemies = Math.max(1, Math.floor(g.enemies / 2));
  }
  const title = String(text || '').match(/\b(?:called|named|call it)\s+["“']?([A-Za-z0-9][\w '!-]{1,30}?)["”']?\s*(?:[.!?,]|$|\s(?:with|and|that|where|please|pls)\b)/i);
  if (title) plan.title = title[1].trim();
  return plan;
}

// The ```plan block in a reply, read into an object (null when there's none).
export function readPlan(text) {
  const m = String(text || '').match(/```plan[^\n]*\n([\s\S]*?)(?:```|$)/);
  if (!m) return null;
  const out = {};
  for (const line of m[1].split('\n')) {
    const kv = line.match(/^\s*([a-z ]+?)\s*:\s*(.*?)\s*$/i);
    if (!kv) continue;
    const key = kv[1].toLowerCase();
    const v = kv[2];
    if (key === 'extras') out.extras = /^none$/i.test(v) ? [] : v.split(',').map((e) => e.trim().toLowerCase()).filter(Boolean);
    else if (key === 'enemies' || key === 'lives') { const n = parseInt(v, 10); if (Number.isFinite(n)) out[key] = n; }
    else out[key] = key === 'title' ? v : v.toLowerCase();
  }
  return out;
}

function makeTitle(plan) {
  const g = GAMES[plan.game];
  const word = g.words[Math.floor(Math.random() * g.words.length)];
  const theme = { night: 'Midnight', desert: 'Desert', snow: 'Frost', city: 'City', neon: 'Neon', forest: 'Forest', beach: 'Beach', retro: 'Retro', jungle: 'Jungle',
    lava: 'Lava', candy: 'Candy', space: 'Cosmic', castle: 'Castle', ocean: 'Ocean', dungeon: 'Dungeon', animals: 'Zoo', food: 'Snack', sports: 'Sports', emoji: 'Emoji' }[plan.theme] || 'Super';
  return `${theme} ${word}`;
}

// A plan the kit can build: the model's plan, with anything missing or unknown
// taken from the request's words, and then from the game's defaults.
export function fixPlan(raw, request = '') {
  const r = raw || {};
  const guess = guessPlan(request, GAMES[r.game] ? r.game : '');
  const id = GAMES[r.game] ? r.game : guess.game;
  const g = GAMES[id];
  const pickOf = (key, list, fallback) => (list.includes(r[key]) ? r[key] : list.includes(guess[key]) ? guess[key] : fallback);
  const plan = {
    game: id,
    title: '',
    player: pickOf('player', g.players, g.player),
    color: pickOf('color', COLORS, g.color),
    theme: pickOf('theme', g.themes, g.theme),
    speed: pickOf('speed', ['slow', 'normal', 'fast'], 'normal'),
    difficulty: pickOf('difficulty', ['easy', 'normal', 'hard'], 'normal'),
    enemies: Number.isFinite(r.enemies) ? clamp(Math.round(r.enemies), 0, 30) : Number.isFinite(guess.enemies) ? guess.enemies : g.enemies,
    extras: [...new Set((Array.isArray(r.extras) ? r.extras : guess.extras || g.defaults).filter((e) => g.extras.includes(e)))],
  };
  if (!g.enemies) plan.enemies = 0;
  else if (!plan.enemies) plan.enemies = 1;
  const lives = Number.isFinite(r.lives) ? r.lives : guess.lives;
  if (Number.isFinite(lives)) {
    plan.lives = clamp(Math.round(lives), 1, 9);
    if (g.extras.includes('lives') && !plan.extras.includes('lives')) plan.extras.push('lives');
  }
  const title = String(r.title || guess.title || '').replace(/[^\p{L}\p{N} '!&:.-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 40);
  plan.title = title || makeTitle(plan);
  return plan;
}

// The words someone used, laid over a plan: what they asked for wins over the
// model's guess, because a small model sometimes gets one detail wrong. prev: the
// plan of the game they have, for a change like "make it faster" or "too easy".
function applyWords(base, request, prev) {
  const t = ` ${String(request || '').toLowerCase()} `;
  const g = GAMES[base.game];
  const guess = guessPlan(request, base.game);
  for (const k of ['color', 'player', 'theme', 'enemies', 'lives', 'title']) if (guess[k] !== undefined) base[k] = guess[k];
  if (/\btoo (fast|quick)\b|\bslower\b|\bslow (it )?down\b/.test(t)) base.speed = 'slow';
  else if (/\btoo slow\b|\bfaster\b|\bspeed (it )?up\b|\bquicker\b/.test(t)) base.speed = 'fast';
  else if (guess.speed) base.speed = guess.speed;
  if (/\btoo (hard|difficult)\b|\beasier\b|\bless hard\b/.test(t)) base.difficulty = 'easy';
  else if (/\btoo easy\b|\bharder\b|\bmore difficult\b|\bmore challenging\b/.test(t)) base.difficulty = 'hard';
  else if (guess.difficulty) base.difficulty = guess.difficulty;
  const extras = new Set(Array.isArray(base.extras) ? base.extras : prev ? prev.extras : g.defaults);
  for (const e of g.extras) {
    const m = EXTRA_WORDS[e]?.exec(t);
    if (!m) continue;
    const before = t.slice(Math.max(0, m.index - 24), m.index);
    if (/\b(no|without|remove|delete|take away|get rid of|turn off|stop the)\b[\w ]*$/.test(before)) extras.delete(e);
    else extras.add(e);
  }
  base.extras = [...extras];
  if (g.enemies) {
    const now = Number.isFinite(base.enemies) ? base.enemies : g.enemies;
    if (/\bmore (enemies|cars|aliens|obstacles|ghosts|traffic|monsters)\b/.test(t)) base.enemies = Math.min(30, now + Math.max(2, Math.round(now * 0.5)));
    else if (/\b(less|fewer) (enemies|cars|aliens|obstacles|ghosts|traffic|monsters)\b/.test(t)) base.enemies = Math.max(1, Math.round(now * 0.6));
  }
  if (prev && guess.title === undefined && prev.game === base.game) base.title = prev.title;
  return base;
}

// The parts of a game someone talks about when they ask for a change.
const ASKED = {
  color: /\b(colou?rs?|paint(ed)?|skin)\b/,
  player: /\b(player|character|hero|vehicle|skin|ride)\b/,
  theme: /\b(theme|world|place|setting|background|map|scenery|weather)\b/,
  speed: /\b(speed|fast(er)?|slow(er)?|quick(er)?)\b/,
  difficulty: /\b(difficulty|difficult|hard(er)?|easy|easier|challeng\w*)\b/,
  enemies: /\b(enem(y|ies)|obstacles?|traffic|monsters?|aliens?|ghosts?|bad guys)\b/,
  extras: /\b(add|more|extras?|power\w*|features?|stuff|things|cool|fun|better|new)\b/,
  lives: /\b(li(fe|ves)|hearts?)\b/,
  title: /\b(name|title|call(ed)?)\b/,
};

// A change to the game someone has: the model's plan counts only for the parts they
// talked about, so "make it faster" keeps the colour even when the model picked a new
// one. When they named nothing ("change it"), the model's ideas are the answer.
function onlyAsked(r, prev, t) {
  const said = guessPlan(t, prev.game);
  const asked = Object.keys(ASKED).filter((k) => ASKED[k].test(t) || said[k] !== undefined);
  if (!asked.length) return r;
  const out = { ...prev, extras: [...prev.extras] };
  for (const k of asked) if (r[k] !== undefined) out[k] = Array.isArray(r[k]) ? [...r[k]] : r[k];
  return out;
}

// The plan to build, from the model's plan (raw, or null when it didn't write one),
// the request, and the plan of the game made before in this chat (prev).
export function planFor(raw, request, prev = null) {
  const t = ` ${String(request || '').toLowerCase()} `;
  const named = gameFromWords(t);
  const r = raw && GAMES[raw.game] ? { ...raw } : null;
  if (prev && GAMES[prev.game]) {
    const swap = named && named !== prev.game && /\b(instead|now|change it|make it|switch)\b/.test(t);
    if (!named || named === prev.game) {
      const base = r && r.game === prev.game ? onlyAsked(r, prev, t) : { ...prev, extras: [...prev.extras] };
      return fixPlan(applyWords(base, request, prev), '');
    }
    if (swap) {
      const base = r && r.game === named ? r : { game: named, color: prev.color };
      return fixPlan(applyWords(base, request, null), request);
    }
  }
  const game = named || (r ? r.game : '');
  const base = r && (!named || r.game === named) ? r : { game: game || guessPlan(request).game };
  return fixPlan(applyWords(base, request, null), request);
}

// The plan as the model writes it (kept with the reply, so a follow-up can change it).
export function planBlock(plan) {
  const lines = [`game: ${plan.game}`, `title: ${plan.title}`, `player: ${plan.player}`, `color: ${plan.color}`, `theme: ${plan.theme}`,
    `speed: ${plan.speed}`, `difficulty: ${plan.difficulty}`, `enemies: ${plan.enemies}`, `extras: ${plan.extras.length ? plan.extras.join(', ') : 'none'}`];
  if (plan.lives) lines.push(`lives: ${plan.lives}`);
  return '```plan\n' + lines.join('\n') + '\n```';
}

const THEME_PHRASE = {
  day: '', night: 'at night', desert: 'in the desert', snow: 'in the snow', city: 'in the city', neon: 'in a neon world', forest: 'in the forest',
  beach: 'by the beach', retro: 'in retro arcade style', jungle: 'in the jungle', lava: 'in a lava world', candy: 'in a candy world', space: 'in space',
  castle: 'in a castle', ocean: 'under the sea', dungeon: 'in a dungeon', animals: 'with animal cards', food: 'with food cards', sports: 'with sports cards', emoji: 'with emoji cards',
};
const EXTRA_SAY = {
  coins: 'coins to collect', nitro: 'nitro boosts', shield: 'a shield', lives: 'lives', timer: 'a timer', police: 'police', 'double jump': 'a double jump',
  boss: 'a boss', powerups: 'power-ups', levels: 'levels', lasers: 'lasers', bombs: 'bombs', walls: 'walls', 'golden apples': 'golden apples',
  'speed up': 'speed that goes up', multiball: 'multiball', 'two players': 'a two-player mode', magnet: 'a coin magnet', keys: 'keys',
};
const article = (w) => (/^[aeiou]/i.test(w) ? 'an' : 'a');

// "a racing game with a blue sports car at night, with coins to collect and nitro boosts"
export function describePlan(plan) {
  const g = GAMES[plan.game];
  let s = `${article(g.noun)} ${g.noun}`;
  if (plan.player !== 'cards') s += ` with ${article(plan.color)} ${plan.color} ${plan.player}`;
  if (THEME_PHRASE[plan.theme]) s += ` ${THEME_PHRASE[plan.theme]}`;
  const ex = plan.extras.slice(0, 3).map((e) => EXTRA_SAY[e] || e);
  if (ex.length) s += `, with ${ex.length === 1 ? ex[0] : `${ex.slice(0, -1).join(', ')} and ${ex[ex.length - 1]}`}`;
  return s;
}

const andList = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
const SPEEDS = ['slow', 'normal', 'fast'];
const LEVELS = ['easy', 'normal', 'hard'];

// What changed from the game someone had (prev) to the new one (plan), in a sentence:
// "Done! I made it faster and added a shield." Empty when it's another kind of game.
export function changeSentence(prev, plan) {
  if (!prev || !plan || prev.game !== plan.game) return '';
  const g = GAMES[plan.game];
  const bits = [];
  if (plan.speed !== prev.speed) bits.push(SPEEDS.indexOf(plan.speed) > SPEEDS.indexOf(prev.speed) ? 'made it faster' : 'slowed it down');
  if (plan.difficulty !== prev.difficulty) bits.push(LEVELS.indexOf(plan.difficulty) > LEVELS.indexOf(prev.difficulty) ? 'made it harder' : 'made it easier');
  if (plan.theme !== prev.theme) {
    const where = THEME_PHRASE[plan.theme];
    bits.push(!where ? 'set it in the daytime' : where.startsWith('with ') ? `switched to ${where.slice(5)}` : `set it ${where}`);
  }
  if (plan.player !== prev.player && plan.player !== 'cards') bits.push(`made you ${article(plan.color)} ${plan.color} ${plan.player}`);
  else if (plan.color !== prev.color && plan.player !== 'cards') bits.push(`made the ${plan.player} ${plan.color}`);
  const moreLives = plan.lives && plan.lives !== prev.lives;
  const added = plan.extras.filter((e) => !prev.extras.includes(e) && !(e === 'lives' && moreLives));
  const gone = prev.extras.filter((e) => !plan.extras.includes(e));
  if (added.length) bits.push(`added ${andList(added.map((e) => EXTRA_SAY[e] || e))}`);
  if (gone.length) bits.push(`took out the ${andList(gone.map((e) => (EXTRA_SAY[e] || e).replace(/^an? /, '')))}`);
  if (g.enemies && plan.enemies > prev.enemies) bits.push(`added more ${g.foes}`);
  else if (g.enemies && plan.enemies < prev.enemies) bits.push(`made fewer ${g.foes}`);
  if (moreLives) bits.push(`gave you ${plan.lives} lives`);
  if (plan.title !== prev.title) bits.push(`named it **${plan.title}**`);
  if (!bits.length) return 'Your game already has that, so here it is again.';
  return `Done! I ${andList(bits)}.`;
}

const escapeHtml = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);

// The whole game: one HTML page. safe: a calmer build (no sound, fewer effects) for
// when a test found a problem.
export function buildGame(plan, { safe = false } = {}) {
  const g = GAMES[plan.game];
  const accent = HEX[plan.color] || '#ff3b47';
  const button = ['white', 'silver', 'yellow', 'gold', 'cyan'].includes(plan.color) ? '#101320' : '#ffffff';
  const fns = [...g.draw, g.make].map((f) => f.toString()).join('\n\n');
  const json = JSON.stringify(plan).replace(/</g, '\\u003c');
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">
<title>${escapeHtml(plan.title)}</title>
<style>
  :root { --accent: ${accent}; --on-accent: ${button}; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { height: 100%; overflow: hidden; background: #05060d; touch-action: none; user-select: none; -webkit-user-select: none;
    -webkit-tap-highlight-color: transparent; font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
  canvas { display: block; position: fixed; inset: 0; }
  #hud { position: fixed; top: 0; left: 0; right: 0; display: flex; justify-content: space-between; align-items: center; gap: 10px;
    padding: max(10px, env(safe-area-inset-top)) 14px 0; color: #fff; font-weight: 800; font-size: 18px; pointer-events: none;
    text-shadow: 0 2px 4px rgba(0, 0, 0, 0.55); }
  #hud .side { display: flex; align-items: center; gap: 12px; }
  #h-score { font-size: 24px; font-variant-numeric: tabular-nums; }
  #h-lives { color: #ff5f7a; letter-spacing: 2px; }
  #h-info, #h-best { opacity: 0.9; font-size: 15px; }
  #hud button { pointer-events: auto; width: 38px; height: 38px; border: 0; border-radius: 50%; background: rgba(0, 0, 0, 0.3); color: #fff;
    font-size: 16px; cursor: pointer; }
  [hidden] { display: none !important; }
  .screen { position: fixed; inset: 0; display: none; place-items: center; background: rgba(4, 6, 18, 0.5); backdrop-filter: blur(3px); }
  .screen.show { display: grid; }
  .card { width: min(440px, 90vw); text-align: center; color: #fff; padding: 28px 26px 24px; border-radius: 24px; background: rgba(14, 17, 34, 0.82);
    box-shadow: 0 24px 70px rgba(0, 0, 0, 0.5); border: 1px solid rgba(255, 255, 255, 0.1); animation: rise 0.35s ease; }
  #s-kicker { color: var(--accent); font-weight: 800; letter-spacing: 0.14em; text-transform: uppercase; font-size: 13px; }
  #s-title { font-size: clamp(30px, 7vw, 46px); line-height: 1.05; margin: 8px 0 10px; font-weight: 900; }
  #s-text { opacity: 0.85; margin-bottom: 12px; }
  #s-help { list-style: none; margin: 6px 0 18px; display: grid; gap: 6px; font-size: 15px; opacity: 0.92; }
  #s-help .small { font-size: 13px; opacity: 0.65; }
  #s-play { font: inherit; font-weight: 900; font-size: 20px; color: var(--on-accent); background: var(--accent); border: 0; border-radius: 999px;
    padding: 14px 44px; cursor: pointer; box-shadow: 0 6px 0 rgba(0, 0, 0, 0.3); }
  #s-play:active { transform: translateY(3px); box-shadow: 0 3px 0 rgba(0, 0, 0, 0.3); }
  #s-best { margin-top: 12px; opacity: 0.7; font-size: 14px; min-height: 1em; }
  #banner { position: fixed; top: 24%; left: 0; right: 0; text-align: center; color: #fff; font-size: clamp(26px, 6vw, 46px); font-weight: 900;
    text-shadow: 0 4px 16px rgba(0, 0, 0, 0.6); opacity: 0; transition: opacity 0.3s, transform 0.3s; pointer-events: none; }
  #banner.show { opacity: 1; transform: translateY(-8px); }
  #pad { position: fixed; left: 0; right: 0; bottom: 0; display: none; justify-content: space-between; align-items: flex-end;
    padding: 0 16px max(16px, env(safe-area-inset-bottom)); pointer-events: none; }
  #pad.show { display: flex; }
  #pad > div { display: flex; gap: 14px; flex-wrap: wrap; max-width: 50%; }
  .pb { pointer-events: auto; width: 72px; height: 72px; border-radius: 50%; border: 2px solid rgba(255, 255, 255, 0.4); background: rgba(255, 255, 255, 0.16);
    color: #fff; font: 800 26px system-ui, sans-serif; touch-action: none; backdrop-filter: blur(4px); }
  .pb.word { font-size: 15px; }
  .pb.on { background: rgba(255, 255, 255, 0.42); }
  @keyframes rise { from { transform: translateY(14px) scale(0.97); opacity: 0; } }
</style>
</head>
<body>
<canvas id="game"></canvas>
<div id="hud">
  <div class="side"><span id="h-score">0</span><span id="h-lives"></span><span id="h-info"></span></div>
  <div class="side"><span id="h-best"></span><button id="b-pause" aria-label="Pause" hidden>❚❚</button><button id="b-sound" aria-label="Sound on or off">🔊</button></div>
</div>
<div id="pad"></div>
<div id="banner"></div>
<div id="screen" class="screen show">
  <div class="card">
    <div id="s-kicker">Amboola MEGAcode</div>
    <h1 id="s-title">${escapeHtml(plan.title)}</h1>
    <p id="s-text"></p>
    <ul id="s-help"></ul>
    <button id="s-play">Play</button>
    <p id="s-best"></p>
  </div>
</div>
<script>
// ${plan.title}: ${describePlan(plan).replace(/[\r\n]/g, ' ')}.
// Made by Amboola's game kit from this plan (MEGAcode). Everything is drawn with
// code, and the sounds are made on the spot, so the game is this one file.
const PLAN = ${json};
const SAFE = ${safe ? 'true' : 'false'};

${fns}

${runtime.toString()}

runtime(PLAN, SAFE, ${g.make.name});
</script>
</body>
</html>
`;
}

// How to play, for the reply under the game.
export function howToPlay(plan) {
  const g = GAMES[plan.game];
  const lines = {
    racing: ['**← →** (or **A D**) to steer, **↓** to brake', plan.extras.includes('nitro') ? 'Hold **Space** for nitro' : '', 'On a phone: the buttons at the bottom'],
    platformer: ['**← →** (or **A D**) to run, **Space** or **↑** to jump', plan.extras.includes('double jump') ? 'Jump again in the air for a double jump' : '', 'Jump on enemies to beat them, and reach the flag'],
    shooter: ['**Arrow keys** (or **W A S D**) to fly: your ship fires by itself', plan.extras.includes('bombs') ? 'Press **B** for a bomb' : '', 'On a phone: drag to fly'],
    snake: ['**Arrow keys** (or **W A S D**) to turn', 'On a phone: swipe', 'Eat the food to grow, and don\'t bite yourself'],
    breakout: ['**← →** or the mouse to move the paddle', '**Space** or a tap to launch the ball', 'Break every brick'],
    flappy: ['**Space**, **↑** or a tap to flap', 'Fly through the gaps'],
    pong: [plan.extras.includes('two players') ? 'Player 1: **W S**, player 2: **↑ ↓**' : '**↑ ↓** (or **W S**) or the mouse to move', 'First to 7 points wins'],
    runner: ['**Space**, **↑** or a tap to jump, **↓** to duck', plan.extras.includes('double jump') ? 'Jump again in the air for a double jump' : '', 'Run as far as you can'],
    maze: ['**Arrow keys** (or **W A S D**) to move, or swipe', plan.extras.includes('keys') ? 'Find the key, then the door' : 'Find the door out', `Watch out for the ${g.foes}`],
    memory: ['Click or tap two cards to turn them over', 'Find all the pairs', 'Keys: arrows to choose, **Space** to turn'],
  }[plan.game].filter(Boolean);
  return lines.map((l) => `- ${l}`).join('\n') + '\n- **P** pauses, **M** turns the sound off';
}
