// Where Amboola 1.3 and 1.5 keep their files. The page (own.js) and the background
// thread (worker.js) both use this.

export const BASE = new URL('./models/', import.meta.url);
export const FILES = { '1.3': 'amboola-1.3.bin', '1.5': 'amboola-1.5.bin' };
// Shared by both models: the words they know and their memory.
export const SHARED = ['vocab.json', 'memory.json.gz'];
// Downloaded files stay on the device in this cache. Bump the version when the models
// are trained again, so devices fetch the new ones.
export const VERSION = '1';
export const CACHE = 'own-models';

export const fileUrl = (name) => new URL(`${name}?v=${VERSION}`, BASE).href;

export async function openCache() {
  try { return await caches.open(CACHE); } catch { return null; } // no Cache Storage here
}
