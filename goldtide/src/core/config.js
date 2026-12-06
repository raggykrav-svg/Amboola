// ConfigService: settings, accessibility, graphics (doc 10.3). Saved apart from game saves.
// Every entry has a label key in data/localization/en.js as 'set.<key>'.
export const SETTINGS_SCHEMA = [
  // gameplay
  { key: 'invertY', cat: 'gameplay', type: 'bool', def: false },
  { key: 'lookSens', cat: 'gameplay', type: 'range', def: 1.0, min: 0.3, max: 2.5, step: 0.05 },
  { key: 'stickSens', cat: 'gameplay', type: 'range', def: 1.0, min: 0.3, max: 2.5, step: 0.05 },
  { key: 'aimAssist', cat: 'gameplay', type: 'enum', def: 'standard', opts: ['off', 'casual', 'standard', 'strong'] },
  { key: 'sprintToggle', cat: 'gameplay', type: 'bool', def: false },
  { key: 'autoReload', cat: 'gameplay', type: 'bool', def: true },
  { key: 'wantedDifficulty', cat: 'gameplay', type: 'enum', def: 'normal', opts: ['relaxed', 'normal', 'hard'] },
  { key: 'combatDifficulty', cat: 'gameplay', type: 'enum', def: 'normal', opts: ['story', 'normal', 'hard'] },
  { key: 'friendlyFire', cat: 'gameplay', type: 'bool', def: false },
  { key: 'dayLength', cat: 'gameplay', type: 'enum', def: '48', opts: ['24', '48', '96'] },
  { key: 'stamina', cat: 'gameplay', type: 'enum', def: 'soft', opts: ['off', 'soft', 'harder'] },
  { key: 'fuel', cat: 'gameplay', type: 'enum', def: 'off', opts: ['off', 'simple'] },
  { key: 'skipCinematics', cat: 'gameplay', type: 'bool', def: false },
  { key: 'reducedGore', cat: 'gameplay', type: 'bool', def: true },
  { key: 'partnerChatter', cat: 'gameplay', type: 'enum', def: 'normal', opts: ['rare', 'normal', 'often'] },
  // HUD and accessibility
  { key: 'subtitles', cat: 'access', type: 'bool', def: true },
  { key: 'subtitleSize', cat: 'access', type: 'enum', def: 'm', opts: ['s', 'm', 'l', 'xl'] },
  { key: 'subtitleBg', cat: 'access', type: 'range', def: 0.55, min: 0, max: 1, step: 0.05 },
  { key: 'speakerTags', cat: 'access', type: 'bool', def: true },
  { key: 'soundCaptions', cat: 'access', type: 'bool', def: false },
  { key: 'uiScale', cat: 'access', type: 'range', def: 1.0, min: 0.8, max: 1.4, step: 0.05 },
  { key: 'colorblind', cat: 'access', type: 'enum', def: 'off', opts: ['off', 'deuter', 'protan', 'tritan'] },
  { key: 'highContrast', cat: 'access', type: 'bool', def: false },
  { key: 'reducedFlash', cat: 'access', type: 'bool', def: false },
  { key: 'cameraShake', cat: 'access', type: 'range', def: 0.7, min: 0, max: 1, step: 0.05 },
  { key: 'minimap', cat: 'hud', type: 'enum', def: 'map', opts: ['map', 'compass', 'off'] },
  { key: 'hudCash', cat: 'hud', type: 'bool', def: true },
  { key: 'hudWeapon', cat: 'hud', type: 'bool', def: true },
  { key: 'hudWanted', cat: 'hud', type: 'bool', def: true },
  { key: 'hudObjective', cat: 'hud', type: 'bool', def: true },
  { key: 'speedometer', cat: 'hud', type: 'enum', def: 'kmh', opts: ['off', 'mph', 'kmh'] },
  { key: 'reticle', cat: 'hud', type: 'enum', def: 'dot', opts: ['dot', 'cross', 'circle'] },
  // audio
  { key: 'volMaster', cat: 'audio', type: 'range', def: 0.8, min: 0, max: 1, step: 0.05 },
  { key: 'volMusic', cat: 'audio', type: 'range', def: 0.7, min: 0, max: 1, step: 0.05 },
  { key: 'volRadio', cat: 'audio', type: 'range', def: 0.65, min: 0, max: 1, step: 0.05 },
  { key: 'volSfx', cat: 'audio', type: 'range', def: 0.85, min: 0, max: 1, step: 0.05 },
  { key: 'volAmbient', cat: 'audio', type: 'range', def: 0.7, min: 0, max: 1, step: 0.05 },
  { key: 'volVoice', cat: 'audio', type: 'range', def: 0.9, min: 0, max: 1, step: 0.05 },
  { key: 'djVoice', cat: 'audio', type: 'bool', def: true },
  { key: 'radioOnFoot', cat: 'audio', type: 'bool', def: false },
  // graphics
  { key: 'quality', cat: 'graphics', type: 'enum', def: 'auto', opts: ['auto', 'low', 'mid', 'high'] },
  { key: 'fovFoot', cat: 'graphics', type: 'range', def: 62, min: 50, max: 90, step: 1 },
  { key: 'fovCar', cat: 'graphics', type: 'range', def: 68, min: 50, max: 95, step: 1 },
  { key: 'brightness', cat: 'graphics', type: 'range', def: 1.0, min: 0.7, max: 1.4, step: 0.02 },
  { key: 'filmGrain', cat: 'graphics', type: 'bool', def: false },
  { key: 'motionBlur', cat: 'graphics', type: 'bool', def: false },
  { key: 'showFps', cat: 'graphics', type: 'bool', def: false },
  // controls
  { key: 'deadzone', cat: 'controls', type: 'range', def: 0.18, min: 0.05, max: 0.4, step: 0.01 },
  { key: 'holdTime', cat: 'controls', type: 'range', def: 0.45, min: 0.2, max: 1.2, step: 0.05 },
  { key: 'touchControls', cat: 'controls', type: 'enum', def: 'auto', opts: ['auto', 'on', 'off'] },
];

const STORE_KEY = 'goldtide.settings.v1';

export class ConfigService {
  constructor(events) {
    this.events = events;
    this.values = {};
    for (const s of SETTINGS_SCHEMA) this.values[s.key] = s.def;
    this.firstRun = true;
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        this.firstRun = !saved.__seenFirstRun;
        for (const s of SETTINGS_SCHEMA) if (saved[s.key] !== undefined) this.values[s.key] = saved[s.key];
      }
    } catch (e) { console.warn('[config] settings unreadable, using defaults', e); }
  }
  get(key) { return this.values[key]; }
  set(key, v) {
    if (this.values[key] === v) return;
    this.values[key] = v;
    this.persist();
    this.events.emit('config:changed', { key, value: v });
  }
  markFirstRunDone() { this.firstRun = false; this.persist(); }
  persist() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify({ ...this.values, __seenFirstRun: !this.firstRun })); } catch (e) { /* private mode */ }
  }
  reset(cat) {
    for (const s of SETTINGS_SCHEMA) if (!cat || s.cat === cat) this.values[s.key] = s.def;
    this.persist();
    this.events.emit('config:changed', { key: '*' });
  }
}
