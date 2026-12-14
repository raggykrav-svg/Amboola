// The game kit's characters, cars, ships and pick-ups, drawn with shapes (no image
// files), in any color. kit.js copies the functions a game needs into its page, so
// each one uses only its own arguments. c: the canvas context. K: the kit (for
// shade and rr). t: the time, for animation.

// A character seen from the side, facing right (face 1) or left (face -1), standing
// on (x, y), s tall. pose: 'idle', 'run', 'jump', 'duck' or 'hurt'.
export function drawCritter(c, K, kind, x, y, s, color, face, t, pose) {
  const dark = K.shade(color, -0.38);
  const light = K.shade(color, 0.4);
  const skin = '#ffd2a6';
  const run = pose === 'run';
  const air = pose === 'jump';
  const step = run ? Math.sin(t * 15) : 0;
  c.save();
  c.translate(x, y);
  c.scale((face < 0 ? -1 : 1) * s / 40, s / 40);
  if (pose === 'duck') c.scale(1.15, 0.62);
  if (pose === 'hurt') c.globalAlpha = 0.55 + 0.45 * Math.round((Math.sin(t * 40) + 1) / 2);
  c.translate(0, run ? -Math.abs(Math.cos(t * 15)) * 1.6 : 0);
  const fill = (col) => { c.fillStyle = col; c.fill(); };
  const circle = (cx, cy, r, col) => { c.beginPath(); c.arc(cx, cy, r, 0, 6.29); fill(col); };
  const eye = (ex, ey, r = 3.2) => { circle(ex, ey, r, '#ffffff'); circle(ex + r * 0.35, ey + 0.2, r * 0.55, '#16161d'); };
  const legs = (col, hip = -11, len = 11, gap = 5) => {
    const a = air ? -0.6 : step * 0.7;
    const b = air ? 0.45 : -step * 0.7;
    for (const [lx, ang] of [[-gap, a], [gap, b]]) {
      c.save(); c.translate(lx, hip); c.rotate(ang); K.rr(c, -3, 0, 6, len, 3); fill(col); c.restore();
    }
  };
  const fourLegs = (col, y0, front, back) => {
    for (const [lx, ph] of [[front, 0], [front - 5, Math.PI], [back, Math.PI], [back + 5, 0]]) {
      c.save(); c.translate(lx, y0); c.rotate(air ? 0.5 : Math.sin(t * 15 + ph) * (run ? 0.6 : 0.05)); K.rr(c, -2.2, 0, 4.4, -y0, 2); fill(col); c.restore();
    }
  };
  switch (kind) {
    case 'ninja': {
      legs('#1f2129');
      K.rr(c, -10, -31, 20, 22, 7); fill('#262833');
      c.fillStyle = color; c.fillRect(-10, -18, 20, 3);
      circle(0, -34, 10, '#262833');
      c.fillStyle = color; c.fillRect(-10, -39, 20, 5);
      c.beginPath(); c.moveTo(-9, -37); c.lineTo(-22, -41 + Math.sin(t * 12) * 3); c.lineTo(-19, -33 + Math.sin(t * 12 + 1) * 3); fill(color);
      c.fillStyle = skin; c.fillRect(-1, -35, 11, 5);
      c.fillStyle = '#16161d'; c.fillRect(5, -34, 3, 3);
      break;
    }
    case 'robot': {
      legs('#7b8494');
      K.rr(c, -11, -32, 22, 23, 4); fill(color);
      K.rr(c, -6, -27, 12, 8, 2); fill(dark);
      circle(0, -23, 2.2, Math.sin(t * 6) > 0 ? '#7dff9a' : '#2f6b3d');
      K.rr(c, -9, -47, 18, 14, 4); fill('#c7cfdb');
      K.rr(c, -6, -44, 14, 6, 3); fill('#22d3ee');
      c.fillStyle = '#7b8494'; c.fillRect(-1, -53, 2, 6);
      circle(0, -54, 2.5, Math.sin(t * 8) > 0 ? '#ff3b47' : '#7a1d22');
      break;
    }
    case 'cat':
    case 'fox':
    case 'dog':
    case 'mouse': {
      const body = color;
      const tailUp = kind === 'cat' || kind === 'fox';
      c.lineCap = 'round';
      c.strokeStyle = kind === 'mouse' ? '#f2a7b5' : body;
      c.lineWidth = kind === 'fox' ? 8 : kind === 'mouse' ? 2 : 4;
      c.beginPath(); c.moveTo(-12, -14);
      if (tailUp) c.quadraticCurveTo(-24, -18, -20, -32 + Math.sin(t * 5) * 2);
      else c.quadraticCurveTo(-22, -14 + Math.sin(t * (kind === 'dog' ? 20 : 4)) * 6, -26, -20);
      c.stroke();
      if (kind === 'fox') circle(-20, -32 + Math.sin(t * 5) * 2, 4, '#ffffff');
      fourLegs(dark, -9, 9, -9);
      c.beginPath(); c.ellipse(0, -14, 14, 8, 0, 0, 6.29); fill(body);
      if (kind === 'fox') { c.beginPath(); c.ellipse(6, -11, 7, 4, 0, 0, 6.29); fill('#ffffff'); }
      const hx = 13;
      const hy = -23;
      if (kind === 'mouse') { circle(hx - 3, hy - 7, 6, light); circle(hx - 3, hy - 7, 3.5, '#f2a7b5'); }
      else if (kind === 'dog') { c.beginPath(); c.ellipse(hx - 5, hy - 1, 4, 8, 0.4, 0, 6.29); fill(dark); }
      else {
        for (const ex of [-6, 2]) { c.beginPath(); c.moveTo(hx + ex - 3, hy - 5); c.lineTo(hx + ex, hy - 15); c.lineTo(hx + ex + 4, hy - 5); fill(body); }
      }
      c.beginPath(); c.ellipse(hx, hy, 9, 8, 0, 0, 6.29); fill(body);
      c.beginPath(); c.ellipse(hx + 7, hy + 2, kind === 'fox' ? 6 : 4, 3.5, 0, 0, 6.29); fill(kind === 'fox' ? '#ffffff' : light);
      circle(hx + 11, hy + 1, 1.8, kind === 'mouse' ? '#ff7a9c' : '#16161d');
      eye(hx + 3, hy - 2, 2.6);
      if (kind === 'cat') { c.strokeStyle = 'rgba(0,0,0,0.5)'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(hx + 8, hy + 3); c.lineTo(hx + 16, hy + 1); c.moveTo(hx + 8, hy + 4); c.lineTo(hx + 16, hy + 5); c.stroke(); }
      break;
    }
    case 'knight': {
      legs('#8b94a5');
      K.rr(c, -11, -32, 22, 23, 5); fill('#c7cfdb');
      c.beginPath(); c.moveTo(-8, -31); c.lineTo(8, -31); c.lineTo(6, -12); c.lineTo(0, -9); c.lineTo(-6, -12); fill(color);
      K.rr(c, -10, -48, 20, 17, 8); fill('#c7cfdb');
      c.fillStyle = '#2a2d36'; c.fillRect(-2, -42, 12, 3);
      c.beginPath(); c.moveTo(-2, -48); c.quadraticCurveTo(-14, -60 + Math.sin(t * 6) * 2, -20, -50); c.quadraticCurveTo(-10, -52, -6, -46); fill(color);
      c.strokeStyle = '#e8edf5'; c.lineWidth = 3; c.beginPath(); c.moveTo(12, -30); c.lineTo(12, -50); c.stroke();
      break;
    }
    case 'dino': {
      c.beginPath(); c.moveTo(-8, -18); c.quadraticCurveTo(-24, -14, -30, -6 + Math.sin(t * 8) * 2); c.quadraticCurveTo(-20, -10, -8, -10); fill(color);
      legs(dark, -12, 12, 4);
      c.beginPath(); c.ellipse(0, -20, 12, 11, 0, 0, 6.29); fill(color);
      c.beginPath(); c.ellipse(4, -15, 7, 6, 0, 0, 6.29); fill(light);
      for (let k = 0; k < 4; k++) { c.beginPath(); c.moveTo(-12 + k * 5, -27 + k * -2); c.lineTo(-9 + k * 5, -35 - k * 2); c.lineTo(-6 + k * 5, -28 - k * 2); fill(dark); }
      K.rr(c, 2, -42, 18, 15, 7); fill(color);
      c.fillStyle = dark; c.fillRect(10, -31, 9, 2);
      eye(10, -37, 3);
      c.fillStyle = dark; c.fillRect(8, -18, 7, 3);
      break;
    }
    case 'frog': {
      c.beginPath(); c.ellipse(-8, -5, 9, 5, 0, 0, 6.29); fill(dark);
      c.beginPath(); c.ellipse(9, -4, 8, 4, 0, 0, 6.29); fill(dark);
      c.beginPath(); c.ellipse(0, -14, 16, 12, 0, 0, 6.29); fill(color);
      c.beginPath(); c.ellipse(2, -9, 11, 6, 0, 0, 6.29); fill(light);
      circle(-6, -26, 6, color); circle(7, -26, 6, color);
      eye(-5, -26, 3.6); eye(8, -26, 3.6);
      c.strokeStyle = dark; c.lineWidth = 1.6; c.beginPath(); c.arc(2, -17, 9, 0.25, 2.9); c.stroke();
      break;
    }
    case 'astronaut': {
      legs('#dfe5ee');
      K.rr(c, -15, -31, 6, 18, 2); fill('#9aa3b2');
      K.rr(c, -11, -32, 22, 23, 6); fill('#f2f5fa');
      c.fillStyle = color; c.fillRect(-11, -22, 22, 3);
      circle(0, -40, 11, '#f2f5fa');
      c.beginPath(); c.ellipse(3, -40, 8, 6.5, 0, 0, 6.29); fill(color);
      c.beginPath(); c.ellipse(5, -42, 3, 2, -0.5, 0, 6.29); fill('rgba(255,255,255,0.7)');
      break;
    }
    case 'slime': {
      const w = 1 + Math.sin(t * (run ? 14 : 4)) * 0.08;
      c.save(); c.scale(w, 2 - w);
      c.beginPath(); c.moveTo(-15, 0); c.quadraticCurveTo(-17, -26, 0, -28); c.quadraticCurveTo(17, -26, 15, 0); c.closePath(); fill(color);
      c.beginPath(); c.ellipse(-6, -19, 4, 6, -0.5, 0, 6.29); fill('rgba(255,255,255,0.5)');
      c.restore();
      eye(1, -14, 3.4); eye(9, -14, 3.4);
      break;
    }
    case 'ghost': {
      c.beginPath(); c.moveTo(-13, -2);
      c.quadraticCurveTo(-15, -38, 0, -38); c.quadraticCurveTo(15, -38, 13, -2);
      for (let k = 0; k < 4; k++) c.quadraticCurveTo(13 - k * 6.5 - 3, 2 + Math.sin(t * 8 + k) * 3, 13 - (k + 1) * 6.5, -2);
      c.closePath(); fill(light);
      eye(-2, -24, 3.6); eye(7, -24, 3.6);
      break;
    }
    case 'runner': {
      const arm = run ? Math.sin(t * 15) * 0.9 : 0.1;
      c.save(); c.translate(-2, -28); c.rotate(-arm); K.rr(c, -2.5, 0, 5, 12, 2.5); fill(skin); c.restore();
      legs('#2b3a67');
      K.rr(c, -9, -32, 18, 21, 6); fill(color);
      c.fillStyle = '#ffffff'; c.fillRect(-9, -24, 18, 3);
      circle(1, -38, 8.5, skin);
      c.beginPath(); c.arc(0, -40, 9, Math.PI * 1.05, Math.PI * 2.05); fill('#3b2416');
      eye(5, -38, 2.4);
      c.save(); c.translate(2, -28); c.rotate(arm); K.rr(c, -2.5, 0, 5, 12, 2.5); fill(skin); c.restore();
      break;
    }
    default: { // hero
      c.beginPath(); c.moveTo(-6, -30); c.quadraticCurveTo(-20, -18 + Math.sin(t * 10) * 4, -16 + (run ? -6 : 0), -8); c.lineTo(-4, -12); fill(dark);
      legs('#2b3a67');
      K.rr(c, -10, -31, 20, 21, 7); fill(color);
      c.fillStyle = '#ffd426'; c.fillRect(-10, -16, 20, 3);
      circle(0, -37, 9.5, skin);
      c.beginPath(); c.arc(0, -39, 10, Math.PI, 0); fill(color);
      c.fillStyle = color; c.fillRect(2, -40, 12, 3);
      eye(4, -36, 2.8);
      break;
    }
  }
  c.restore();
}

// A car from behind (racing), standing on (x, y), w wide.
export function drawCar(c, K, kind, x, y, w, color, t, opts) {
  const o = opts || {};
  const dark = K.shade(color, -0.42);
  const light = K.shade(color, 0.3);
  const glass = '#1d2a3f';
  c.save();
  c.translate(x, y);
  c.scale(w / 100, w / 100);
  const fill = (col) => { c.fillStyle = col; c.fill(); };
  c.beginPath(); c.ellipse(0, -2, 58, 9, 0, 0, 6.29); fill('rgba(0,0,0,0.32)');
  const wheels = (wx, wy, ww, wh) => { c.fillStyle = '#16171c'; c.fillRect(-wx - ww, wy, ww, wh); c.fillRect(wx, wy, ww, wh); };
  const lights = (lx, ly, lw, lh) => {
    c.fillStyle = o.brake ? '#ff6a6a' : '#d61f2a';
    c.fillRect(-lx - lw, ly, lw, lh); c.fillRect(lx, ly, lw, lh);
    if (o.brake || o.night) { c.fillStyle = 'rgba(255,60,60,0.35)'; c.fillRect(-lx - lw - 4, ly - 3, lw + 8, lh + 6); c.fillRect(lx - 4, ly - 3, lw + 8, lh + 6); }
  };
  const flame = (fx, fy) => {
    if (!o.nitro) return;
    for (const sx of [-fx, fx]) {
      c.beginPath(); c.moveTo(sx - 5, fy); c.lineTo(sx, fy + 14 + Math.random() * 14); c.lineTo(sx + 5, fy); fill(Math.random() > 0.5 ? '#ffb02e' : '#4fd2ff');
    }
  };
  if (kind === 'motorbike') {
    c.fillStyle = '#16171c'; K.rr(c, -7, -26, 14, 26, 6); c.fill();
    K.rr(c, -16, -46, 32, 22, 8); fill(color);
    K.rr(c, -12, -70, 24, 26, 10); fill(dark);
    c.beginPath(); c.arc(0, -78, 11, 0, 6.29); fill(color);
    c.fillStyle = glass; c.fillRect(-8, -80, 16, 5);
    c.fillStyle = o.brake ? '#ff6a6a' : '#d61f2a'; c.fillRect(-6, -30, 12, 5);
    flame(0, -6);
  } else if (kind === 'kart') {
    wheels(30, -18, 18, 18);
    K.rr(c, -38, -22, 76, 12, 4); fill(color);
    c.fillStyle = dark; c.fillRect(-30, -12, 60, 6);
    K.rr(c, -14, -44, 28, 24, 8); fill('#2a2d36');
    c.beginPath(); c.arc(0, -52, 12, 0, 6.29); fill(light);
    c.fillStyle = glass; c.fillRect(-9, -55, 18, 6);
    lights(24, -20, 8, 5);
    flame(14, -8);
  } else if (kind === 'truck') {
    wheels(34, -16, 14, 16);
    K.rr(c, -46, -112, 92, 98, 4); fill(color);
    c.fillStyle = dark; c.fillRect(-1, -108, 2, 90);
    c.strokeStyle = light; c.lineWidth = 3; c.strokeRect(-40, -104, 80, 82);
    c.fillStyle = '#2a2d36'; c.fillRect(-46, -16, 92, 6);
    lights(36, -26, 8, 10);
  } else if (kind === 'monster truck') {
    for (const sx of [-1, 1]) {
      c.beginPath(); c.arc(sx * 38, -24, 24, 0, 6.29); fill('#16171c');
      c.beginPath(); c.arc(sx * 38, -24, 10, 0, 6.29); fill('#7b8494');
    }
    c.fillStyle = '#3a3d46'; c.fillRect(-30, -48, 60, 10);
    K.rr(c, -46, -82, 92, 34, 6); fill(color);
    K.rr(c, -30, -104, 60, 24, 6); fill(dark);
    c.fillStyle = glass; c.fillRect(-24, -100, 48, 15);
    lights(34, -74, 9, 8);
    flame(20, -48);
  } else if (kind === 'race car') {
    wheels(30, -26, 22, 26);
    c.fillStyle = '#2a2d36'; c.fillRect(-4, -62, 3, 22); c.fillRect(2, -62, 3, 22);
    K.rr(c, -50, -70, 100, 10, 3); fill(color);
    K.rr(c, -22, -40, 44, 36, 8); fill(color);
    c.beginPath(); c.arc(0, -44, 11, Math.PI, 0); fill('#2a2d36');
    c.fillStyle = '#ffffff'; c.font = '900 16px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('1', 0, -22);
    lights(10, -14, 8, 6);
    flame(12, -6);
  } else {
    // sedans and sports cars: how low and wide, and the cabin
    const low = kind === 'supercar' ? 0.7 : kind === 'sports car' ? 0.82 : 1;
    const bodyH = 30 * low;
    const top = -8 - bodyH;
    wheels(32, -16, 16, 16);
    K.rr(c, -50, top, 100, bodyH, 8); fill(color);
    c.beginPath();
    c.moveTo(-36 * (kind === 'supercar' ? 0.8 : 1), top + 2);
    c.lineTo(-26, top - 26 * low);
    c.lineTo(26, top - 26 * low);
    c.lineTo(36 * (kind === 'supercar' ? 0.8 : 1), top + 2);
    fill(kind === 'police car' ? '#f4f6ff' : dark);
    c.beginPath(); c.moveTo(-28, top + 1); c.lineTo(-21, top - 21 * low); c.lineTo(21, top - 21 * low); c.lineTo(28, top + 1); fill(glass);
    c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(-18, top - 18 * low, 10, 14 * low);
    lights(32, top + 6, 14, 7);
    c.fillStyle = '#f4f6ff'; c.fillRect(-12, top + 14 * low, 24, 8);
    c.fillStyle = '#2a2d36'; c.fillRect(-50, -12, 100, 4);
    if (kind === 'sports car' || kind === 'supercar') {
      c.fillStyle = dark; c.fillRect(-46, top - 6, 92, 5); c.fillRect(-40, top - 4, 4, 6); c.fillRect(36, top - 4, 4, 6);
    }
    if (kind === 'supercar') { c.fillStyle = '#ff3b47'; c.fillRect(-36, top + 5, 72, 3); }
    if (kind === 'taxi') {
      K.rr(c, -14, top - 26 * low - 11, 28, 11, 3); fill('#ffd426');
      c.fillStyle = '#16171c'; c.font = '900 8px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('TAXI', 0, top - 26 * low - 5);
      for (let k = 0; k < 10; k++) { c.fillStyle = k % 2 ? '#16171c' : '#f4f6ff'; c.fillRect(-50 + k * 10, top + bodyH - 12, 10, 4); }
    }
    if (kind === 'police car') {
      const on = Math.sin(t * 18) > 0;
      c.fillStyle = on ? '#ff2b3b' : '#5a1016'; c.fillRect(-20, top - 26 * low - 8, 18, 8);
      c.fillStyle = on ? '#1d3b8a' : '#2f80ff'; c.fillRect(2, top - 26 * low - 8, 18, 8);
      if (!K.SAFE) { c.fillStyle = on ? 'rgba(255,40,60,0.25)' : 'rgba(40,110,255,0.25)'; c.beginPath(); c.arc(on ? -11 : 11, top - 26 * low - 4, 26, 0, 6.29); c.fill(); }
    }
    flame(22, -8);
  }
  c.restore();
}

// A ship from above, nose up (shooter), centered on (x, y), about s across.
export function drawShip(c, K, kind, x, y, s, color, t) {
  const dark = K.shade(color, -0.4);
  const light = K.shade(color, 0.45);
  c.save();
  c.translate(x, y);
  c.scale(s / 40, s / 40);
  const fill = (col) => { c.fillStyle = col; c.fill(); };
  const flame = (fx, fy, size = 1) => {
    const f = 8 + Math.sin(t * 40 + fx) * 3;
    c.beginPath(); c.moveTo(fx - 4 * size, fy); c.lineTo(fx, fy + f * size); c.lineTo(fx + 4 * size, fy); fill('#ffb02e');
    c.beginPath(); c.moveTo(fx - 2 * size, fy); c.lineTo(fx, fy + f * 0.6 * size); c.lineTo(fx + 2 * size, fy); fill('#fff3b0');
  };
  if (kind === 'ufo') {
    c.beginPath(); c.ellipse(0, 2, 22, 9, 0, 0, 6.29); fill(color);
    c.beginPath(); c.ellipse(0, -3, 11, 10, 0, Math.PI, 0); fill('rgba(170,240,255,0.85)');
    for (let k = 0; k < 6; k++) { c.beginPath(); c.arc(-16 + k * 6.4, 4, 2, 0, 6.29); fill(Math.sin(t * 10 + k) > 0 ? '#fff36b' : dark); }
  } else if (kind === 'rocket') {
    flame(0, 18, 1.4);
    c.beginPath(); c.moveTo(0, -24); c.quadraticCurveTo(11, -10, 9, 16); c.lineTo(-9, 16); c.quadraticCurveTo(-11, -10, 0, -24); fill('#eef2f8');
    c.beginPath(); c.moveTo(0, -24); c.quadraticCurveTo(7, -17, 8, -11); c.lineTo(-8, -11); c.quadraticCurveTo(-7, -17, 0, -24); fill(color);
    for (const sx of [-1, 1]) { c.beginPath(); c.moveTo(sx * 8, 4); c.lineTo(sx * 17, 18); c.lineTo(sx * 8, 16); fill(color); }
    c.beginPath(); c.arc(0, -2, 4.5, 0, 6.29); fill('#22d3ee');
  } else if (kind === 'jet') {
    flame(-4, 20); flame(4, 20);
    c.beginPath(); c.moveTo(0, -26); c.lineTo(5, -8); c.lineTo(22, 6); c.lineTo(22, 10); c.lineTo(5, 6); c.lineTo(6, 16); c.lineTo(12, 20); c.lineTo(-12, 20); c.lineTo(-6, 16); c.lineTo(-5, 6); c.lineTo(-22, 10); c.lineTo(-22, 6); c.lineTo(-5, -8); c.closePath(); fill(color);
    c.beginPath(); c.ellipse(0, -10, 2.8, 7, 0, 0, 6.29); fill('#1d2a3f');
    c.fillStyle = dark; c.fillRect(-1, -4, 2, 20);
  } else if (kind === 'fighter') {
    flame(0, 18);
    for (const sx of [-1, 1]) {
      c.save(); c.scale(sx, 1);
      c.beginPath(); c.moveTo(3, 2); c.lineTo(22, -8); c.lineTo(24, -6); c.lineTo(6, 10); fill(dark);
      c.beginPath(); c.moveTo(3, 6); c.lineTo(22, 14); c.lineTo(22, 17); c.lineTo(4, 12); fill(dark);
      c.fillStyle = '#ff3b47'; c.fillRect(21, -11, 3, 6);
      c.restore();
    }
    c.beginPath(); c.moveTo(0, -26); c.lineTo(5, -4); c.lineTo(5, 18); c.lineTo(-5, 18); c.lineTo(-5, -4); c.closePath(); fill(color);
    c.beginPath(); c.ellipse(0, -6, 2.6, 5, 0, 0, 6.29); fill('#22d3ee');
  } else if (kind === 'starship') {
    flame(-10, 20); flame(10, 20);
    c.beginPath(); c.ellipse(0, -14, 16, 11, 0, 0, 6.29); fill(light);
    c.fillStyle = color; c.fillRect(-3, -6, 6, 18);
    for (const sx of [-1, 1]) { K.rr(c, sx * 10 - 3, -2, 6, 22, 3); fill(color); c.fillStyle = dark; c.fillRect(sx * 6 - 1, 4, 2 * sx, 8); }
    c.beginPath(); c.arc(0, -14, 4, 0, 6.29); fill('#22d3ee');
  } else { // spaceship
    flame(-7, 16); flame(7, 16);
    c.beginPath(); c.moveTo(0, -26); c.lineTo(9, -6); c.lineTo(24, 10); c.lineTo(22, 16); c.lineTo(8, 12); c.lineTo(0, 16); c.lineTo(-8, 12); c.lineTo(-22, 16); c.lineTo(-24, 10); c.lineTo(-9, -6); c.closePath(); fill(color);
    c.beginPath(); c.moveTo(0, -26); c.lineTo(9, -6); c.lineTo(0, 0); c.lineTo(-9, -6); c.closePath(); fill(light);
    c.beginPath(); c.ellipse(0, -6, 4, 8, 0, 0, 6.29); fill('#1d2a3f');
    c.beginPath(); c.ellipse(-1, -9, 1.5, 3, 0, 0, 6.29); fill('rgba(255,255,255,0.6)');
  }
  c.restore();
}

// An alien (shooter): four kinds (n 0 to 3), wiggling.
export function drawAlien(c, K, n, x, y, s, color, t) {
  const dark = K.shade(color, -0.45);
  c.save();
  c.translate(x, y);
  c.scale(s / 32, s / 32);
  const fill = (col) => { c.fillStyle = col; c.fill(); };
  const eyes = (ey, gap, r) => { for (const sx of [-gap, gap]) { c.beginPath(); c.arc(sx, ey, r, 0, 6.29); fill('#ffffff'); c.beginPath(); c.arc(sx, ey + r * 0.2, r * 0.5, 0, 6.29); fill('#16161d'); } };
  const w = Math.sin(t * 8 + x * 0.05);
  if (n % 4 === 0) {
    c.beginPath(); c.arc(0, -2, 12, Math.PI, 0); c.lineTo(12, 6); c.lineTo(-12, 6); fill(color);
    for (let k = 0; k < 4; k++) { c.beginPath(); c.moveTo(-10 + k * 6.6, 5); c.lineTo(-8 + k * 6.6 + w * 3, 15); c.lineTo(-6 + k * 6.6, 5); fill(color); }
    eyes(-2, 5, 3.2);
  } else if (n % 4 === 1) {
    K.rr(c, -13, -9, 26, 16, 7); fill(color);
    for (const sx of [-1, 1]) { c.beginPath(); c.moveTo(sx * 12, -2); c.lineTo(sx * 19, -10 + w * 4); c.lineTo(sx * 15, -1); fill(color); c.fillStyle = dark; c.fillRect(sx * 9 - 1.5, 7, 3, 6 + w * 2); }
    eyes(-2, 5, 3);
  } else if (n % 4 === 2) {
    c.beginPath(); c.arc(0, -1, 12, 0, 6.29); fill(color);
    c.strokeStyle = color; c.lineWidth = 3; c.lineCap = 'round';
    for (let k = -1; k <= 1; k++) { c.beginPath(); c.moveTo(k * 7, 9); c.quadraticCurveTo(k * 9 + w * 4, 14, k * 7, 18); c.stroke(); }
    c.beginPath(); c.arc(0, -2, 5.5, 0, 6.29); fill('#ffffff');
    c.beginPath(); c.arc(w * 1.5, -1, 2.8, 0, 6.29); fill('#16161d');
  } else {
    c.beginPath(); c.ellipse(0, 3, 15, 6, 0, 0, 6.29); fill(dark);
    c.beginPath(); c.ellipse(0, -1, 9, 9, 0, Math.PI, 0); fill(color);
    eyes(-3, 3.5, 2.4);
  }
  c.restore();
}

// Something that flies, seen from the side facing right (flappy), centered on (x, y).
export function drawFlyer(c, K, kind, x, y, s, color, t, tilt) {
  const dark = K.shade(color, -0.4);
  const light = K.shade(color, 0.45);
  c.save();
  c.translate(x, y);
  c.rotate(tilt || 0);
  c.scale(s / 34, s / 34);
  const fill = (col) => { c.fillStyle = col; c.fill(); };
  const eye = (ex, ey, r) => { c.beginPath(); c.arc(ex, ey, r, 0, 6.29); fill('#ffffff'); c.beginPath(); c.arc(ex + r * 0.35, ey, r * 0.5, 0, 6.29); fill('#16161d'); };
  const flap = Math.sin(t * 22);
  const wing = (col, wx, wy, len, curve) => {
    c.beginPath(); c.moveTo(wx - 6, wy); c.quadraticCurveTo(wx - 2, wy - len * flap * curve, wx + 8, wy); fill(col);
  };
  if (kind === 'plane') {
    c.beginPath(); c.ellipse(0, 0, 18, 7, 0, 0, 6.29); fill(color);
    c.beginPath(); c.moveTo(-14, -2); c.lineTo(-22, -12); c.lineTo(-18, 0); fill(dark);
    c.fillStyle = dark; c.fillRect(-6, 1, 14, 3);
    c.beginPath(); c.ellipse(5, -4, 5, 3.5, 0, Math.PI, 0); fill('#1d2a3f');
    c.fillStyle = 'rgba(40,40,50,0.6)'; c.fillRect(18, -9 * Math.abs(Math.sin(t * 50)) - 1, 2, 18 * Math.abs(Math.sin(t * 50)) + 2);
  } else if (kind === 'rocket') {
    for (let k = 0; k < 2; k++) { c.beginPath(); c.moveTo(-14, -4 + k * 4); c.lineTo(-24 - Math.random() * 8, -2 + k * 4); c.lineTo(-14, 0 + k * 4); fill(k ? '#ffb02e' : '#fff3b0'); }
    c.beginPath(); c.moveTo(20, 0); c.quadraticCurveTo(10, -9, -14, -7); c.lineTo(-14, 7); c.quadraticCurveTo(10, 9, 20, 0); fill('#eef2f8');
    c.beginPath(); c.moveTo(20, 0); c.quadraticCurveTo(15, -6, 10, -7.5); c.lineTo(10, 7.5); c.quadraticCurveTo(15, 6, 20, 0); fill(color);
    c.beginPath(); c.moveTo(-8, -7); c.lineTo(-16, -14); c.lineTo(-14, -6); fill(color);
    c.beginPath(); c.moveTo(-8, 7); c.lineTo(-16, 14); c.lineTo(-14, 6); fill(color);
    c.beginPath(); c.arc(3, 0, 3.5, 0, 6.29); fill('#22d3ee');
  } else if (kind === 'ghost') {
    c.beginPath(); c.moveTo(14, -2); c.quadraticCurveTo(12, -16, 0, -16); c.quadraticCurveTo(-12, -16, -14, 0);
    for (let k = 0; k < 3; k++) c.quadraticCurveTo(-18 - k * 4, 8 + Math.sin(t * 9 + k) * 4, -12 + k * 6, 12 - k);
    c.quadraticCurveTo(10, 14, 14, -2); fill(light);
    eye(2, -5, 3.5); eye(9, -5, 3.5);
  } else if (kind === 'bee') {
    c.beginPath(); c.ellipse(-2, -10 - flap * 3, 9, 5, -0.4, 0, 6.29); fill('rgba(220,240,255,0.75)');
    c.beginPath(); c.ellipse(0, 0, 14, 10, 0, 0, 6.29); fill(color);
    c.save(); c.beginPath(); c.ellipse(0, 0, 14, 10, 0, 0, 6.29); c.clip();
    c.fillStyle = '#1d1f27'; c.fillRect(-7, -12, 4, 24); c.fillRect(1, -12, 4, 24); c.restore();
    c.beginPath(); c.moveTo(-14, -2); c.lineTo(-20, 0); c.lineTo(-14, 2); fill('#1d1f27');
    eye(9, -3, 3.2);
    c.beginPath(); c.ellipse(4, -9 - flap * 3, 8, 4.5, 0.3, 0, 6.29); fill('rgba(220,240,255,0.85)');
  } else if (kind === 'bat' || kind === 'dragon') {
    const col = kind === 'bat' ? K.shade(color, -0.55) : color;
    c.beginPath(); c.moveTo(-4, -2); c.lineTo(-22, -16 * flap - 4); c.lineTo(-14, -2); c.lineTo(-20, -10 * flap); c.lineTo(-8, 2); fill(kind === 'bat' ? K.shade(color, -0.3) : dark);
    if (kind === 'dragon') { c.beginPath(); c.moveTo(-10, 2); c.quadraticCurveTo(-24, 4, -28, -4 + Math.sin(t * 6) * 3); c.quadraticCurveTo(-22, 8, -8, 6); fill(col); }
    c.beginPath(); c.ellipse(0, 2, 12, 8, 0, 0, 6.29); fill(col);
    c.beginPath(); c.ellipse(11, -3, 8, 7, 0, 0, 6.29); fill(col);
    c.beginPath(); c.moveTo(7, -8); c.lineTo(9, -16); c.lineTo(12, -9); fill(kind === 'bat' ? col : light);
    c.beginPath(); c.moveTo(12, -9); c.lineTo(15, -16); c.lineTo(16, -8); fill(kind === 'bat' ? col : light);
    if (kind === 'dragon') { c.beginPath(); c.ellipse(15, 0, 6, 3.5, 0, 0, 6.29); fill(light); c.beginPath(); c.ellipse(2, 5, 8, 3.5, 0, 0, 6.29); fill(light); }
    eye(13, -4, 2.6);
    if (kind === 'bat') { c.fillStyle = '#ffffff'; c.fillRect(13, 1, 1.5, 2.5); c.fillRect(16, 1, 1.5, 2.5); }
    c.beginPath(); c.moveTo(-4, -2); c.lineTo(-14, -18 * flap); c.lineTo(-6, -8 * flap); c.lineTo(4, -4); fill(kind === 'bat' ? K.shade(color, -0.2) : K.shade(color, -0.2));
  } else { // bird
    c.beginPath(); c.moveTo(-12, 0); c.lineTo(-20, -6); c.lineTo(-19, 4); fill(dark);
    c.beginPath(); c.ellipse(0, 0, 15, 13, 0, 0, 6.29); fill(color);
    c.beginPath(); c.ellipse(3, 5, 9, 6, 0, 0, 6.29); fill(light);
    c.beginPath(); c.moveTo(12, -2); c.lineTo(22, 1); c.lineTo(12, 5); fill('#ff9f1a');
    eye(7, -5, 4.5);
    wing(dark, -4, 0, 14, 1);
  }
  c.restore();
}

// A spinning coin.
export function drawCoin(c, x, y, r, t) {
  const w = Math.abs(Math.cos(t * 4 + x * 0.01));
  c.save();
  c.translate(x, y);
  c.scale(Math.max(0.15, w), 1);
  c.beginPath(); c.arc(0, 0, r, 0, 6.29); c.fillStyle = '#e8a10f'; c.fill();
  c.beginPath(); c.arc(0, 0, r * 0.78, 0, 6.29); c.fillStyle = '#ffd426'; c.fill();
  c.fillStyle = '#fff4b0'; c.fillRect(-r * 0.15, -r * 0.5, r * 0.3, r);
  c.restore();
}

// A pick-up in a glowing bubble: shield, star, nitro, magnet, life, wide, slow, multi, laser, bomb, rapid, double, key, time.
export function drawPower(c, K, kind, x, y, r, t) {
  const COL = { shield: '#2f80ff', star: '#ffd426', nitro: '#ff8c1a', magnet: '#ff3b47', life: '#ff5fb0', wide: '#2fd162', slow: '#22d3ee',
    multi: '#9d5cff', laser: '#ff3b47', bomb: '#f4f6ff', rapid: '#ffd426', double: '#2fd162', key: '#ffc72e', time: '#22d3ee', jump: '#9d5cff' };
  const col = COL[kind] || '#ffffff';
  const bob = Math.sin(t * 4 + x * 0.02) * 3;
  c.save();
  c.translate(x, y + bob);
  c.beginPath(); c.arc(0, 0, r, 0, 6.29); c.fillStyle = K.rgba(col, 0.25); c.fill();
  c.lineWidth = 2.5; c.strokeStyle = col; c.stroke();
  c.fillStyle = col; c.strokeStyle = col; c.lineWidth = 3; c.lineCap = 'round';
  const s = r * 0.55;
  c.beginPath();
  if (kind === 'star') {
    for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5; const rr2 = k % 2 ? s * 0.45 : s; c.lineTo(Math.cos(a) * rr2, Math.sin(a) * rr2); }
    c.closePath(); c.fill();
  } else if (kind === 'life') {
    c.moveTo(0, s * 0.8); c.bezierCurveTo(-s * 1.4, -s * 0.2, -s * 0.5, -s * 1.1, 0, -s * 0.35); c.bezierCurveTo(s * 0.5, -s * 1.1, s * 1.4, -s * 0.2, 0, s * 0.8); c.fill();
  } else if (kind === 'shield') {
    c.moveTo(0, -s); c.lineTo(s * 0.85, -s * 0.55); c.lineTo(s * 0.7, s * 0.4); c.lineTo(0, s); c.lineTo(-s * 0.7, s * 0.4); c.lineTo(-s * 0.85, -s * 0.55); c.closePath(); c.fill();
  } else if (kind === 'magnet') {
    c.arc(0, 0, s * 0.7, Math.PI, 0, true); c.stroke();
    c.beginPath(); c.moveTo(-s * 0.7, 0); c.lineTo(-s * 0.7, -s * 0.7); c.moveTo(s * 0.7, 0); c.lineTo(s * 0.7, -s * 0.7); c.stroke();
  } else if (kind === 'key') {
    c.arc(-s * 0.35, 0, s * 0.4, 0, 6.29); c.stroke();
    c.beginPath(); c.moveTo(0, 0); c.lineTo(s, 0); c.lineTo(s, s * 0.4); c.moveTo(s * 0.6, 0); c.lineTo(s * 0.6, s * 0.35); c.stroke();
  } else if (kind === 'bomb') {
    c.arc(0, s * 0.15, s * 0.7, 0, 6.29); c.fillStyle = '#2a2d36'; c.fill();
    c.beginPath(); c.moveTo(s * 0.3, -s * 0.4); c.lineTo(s * 0.7, -s * 0.9); c.strokeStyle = '#ffb02e'; c.stroke();
  } else {
    const label = { nitro: 'N', wide: 'W', slow: 'S', multi: 'M', laser: 'L', rapid: 'R', double: '2', time: '⏱', jump: 'J' }[kind] || '?';
    c.font = `900 ${Math.round(r * 1.1)}px system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(label, 0, 1);
  }
  c.restore();
}
