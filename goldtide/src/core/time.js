// TimeService: the one world clock (doc 1.4: hours 0-24 float plus a weekday index).
// Default 48 real minutes per in-game day (doc 3.9), settable to 24 / 48 / 96.
const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

export class TimeService {
  constructor(events) {
    this.events = events;
    this.hours = 6.0;
    this.day = 0;            // days since the story began; weekday = day % 7 (day 0 is a Monday)
    this.minutesPerDay = 48; // real minutes per in-game day
    this.frozen = false;     // photo mode, cutscenes
    this.scale = 1;          // a mission can slow the clock (never the physics)
    this.realTime = 0;       // seconds of simulated play (never scaled), used by timers and cooldowns
    this._lastHour = Math.floor(this.hours);
  }
  get weekday() { return this.day % 7; }
  get weekdayKey() { return WEEKDAYS[this.weekday]; }
  get totalHours() { return this.day * 24 + this.hours; }
  gameHoursPerSecond() { return 24 / (this.minutesPerDay * 60); }
  update(dt) {
    this.realTime += dt;
    if (this.frozen) return;
    this.advance(dt * this.gameHoursPerSecond() * this.scale);
  }
  advance(h) {
    this.hours += h;
    while (this.hours >= 24) { this.hours -= 24; this.day++; this.events.emit('time:newday', this.day); }
    const hr = Math.floor(this.hours);
    if (hr !== this._lastHour) { this._lastHour = hr; this.events.emit('time:hour', hr); }
  }
  // Skip forward to a target hour (sleep, bench wait). Never goes backwards: it wraps to tomorrow.
  skipTo(hour) {
    let d = hour - this.hours;
    if (d <= 0.01) d += 24;
    this.advance(d);
    this.events.emit('time:skipped', d);
    return d;
  }
  inWindow(a, b) { // hour window that may wrap midnight, e.g. 19 -> 3
    const h = this.hours;
    return a <= b ? h >= a && h < b : h >= a || h < b;
  }
  // 0 at noon .. 1 at midnight; used for lights, windows and density curves.
  nightFactor() {
    const h = this.hours;
    if (h >= 7.2 && h <= 18.6) return 0;
    if (h > 18.6 && h < 20.0) return (h - 18.6) / 1.4;
    if (h > 5.8 && h < 7.2) return 1 - (h - 5.8) / 1.4;
    return 1;
  }
  save() { return { hours: this.hours, day: this.day }; }
  load(s) { if (s) { this.hours = s.hours ?? 8; this.day = s.day ?? 0; this._lastHour = Math.floor(this.hours); } }
}
