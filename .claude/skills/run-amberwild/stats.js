// Draw calls and triangles in four views (title, spawn beach, forest, outside the outpost) for one frame each,
// loaded with {"eval": "@.claude/skills/run-amberwild/stats.js"}. Compare with AW_NOASSETS=1 (the procedural models).
(() => {
  const a = amberwild, r = a.renderer, out = {};
  const meas = (name, setup) => { setup(); window.__skipRender = true; for (let i = 0; i < 3; i++) a.tick(1 / 60); window.__skipRender = false; r.info.reset(); r.info.autoReset = false; a.renderer.render(a.scene, a.camera); out[name] = { calls: r.info.render.calls, tris: r.info.render.triangles }; r.info.autoReset = true; };
  meas('title', () => { });
  a.startPlay(false);
  meas('spawn', () => { a.player.x = 10; a.player.z = 255; a.player.y = a.hAt(10, 255); a.player.cy = Math.PI; });
  meas('forest', () => { a.player.x = -60; a.player.z = 120; a.player.y = a.hAt(-60, 120); a.player.cy = 0; });
  meas('outpost', () => { a.player.x = 160; a.player.z = -20; a.player.y = a.hAt(160, -20); a.player.cy = Math.PI / 2; });
  out.geometries = r.info.memory.geometries; out.textures = r.info.memory.textures; out.blender = !!a.ASSET.world;
  return out;
})()
