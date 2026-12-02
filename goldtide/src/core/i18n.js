// Localization: every user-facing string goes through t(key, params). English ships first (doc 1.2, 6.15).
// Tables merge: UI strings from data/localization/<lang>.js plus per-mission line tables registered at boot.
import { STRINGS_EN } from '../../data/localization/en.js';

const tables = { en: { ...STRINGS_EN } };
let lang = 'en';
const missing = new Set();

export function registerStrings(table, langCode = 'en') {
  tables[langCode] = Object.assign(tables[langCode] || {}, table);
}
export function setLanguage(code) { if (tables[code]) lang = code; }
export function has(key) { return key in (tables[lang] || {}) || key in tables.en; }
export function t(key, params) {
  let s = tables[lang]?.[key] ?? tables.en[key];
  if (s === undefined) {
    if (!missing.has(key)) { missing.add(key); console.warn('[i18n] missing string', key); }
    s = key;
  }
  if (params) s = s.replace(/\{(\w+)\}/g, (m, k) => (params[k] !== undefined ? params[k] : m));
  return s;
}
export function missingKeys() { return [...missing]; }
