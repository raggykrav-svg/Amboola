// Installs gameplay systems in simulation order (see docs/IMPLEMENTATION_LOG.md for what each phase added).
import * as THREE from 'three';
import { HumanRenderer } from './actors/human_model.js';
import { Actors, Combat } from './combat/weapons.js';
import { Particles } from './world/particles.js';
import { VehicleManager } from './vehicles/vehicle.js';
import { loadUserVehicles } from './vehicles/user_vehicles.js';
import { loadUserHumans, UserHumanRenderer, HumanFacade } from './actors/user_humans.js';
import { CameraRig } from './actors/camera_rig.js';
import { PlayerController } from './actors/player.js';
import { Interactions } from './core/interact.js';
import { wrapAngle } from './core/math.js';
import { TrafficSystem } from './vehicles/traffic.js';
import { PedSystem } from './actors/peds.js';
import { WantedService } from './wanted/wanted.js';
import { PoliceSystem } from './wanted/police.js';
import { Economy } from './economy/economy.js';
import { Flags } from './missions/flags.js';
import { buildMapImage } from './ui/map_image.js';
import { Hud } from './ui/hud.js';
import { Menus } from './ui/menus.js';
import { MapView, Gps } from './ui/mapview.js';
import { Phone } from './ui/phone.js';
import { Dialogue } from './ui/dialogue.js';
import { TouchUI } from './ui/touch.js';
import { GameFlow } from './game/flow.js';
import { Places } from './game/places.js';
import { Markets } from './world/markets.js';
import { Airport } from './world/airport.js';
import { Discovery } from './game/discovery.js';
import { Stats, Garage, PhotoMode } from './game/extras.js';
import { PartnerAI } from './actors/partner.js';
import { Markers } from './missions/markers.js';
import { MissionService } from './missions/missions.js';
import { ACT1 } from '../data/missions/act1.js';
import { AudioService } from './audio/audio.js';
import { Radio } from './audio/radio.js';
import { Activities } from './activities/activities.js';
import { Challenges } from './activities/challenges.js';
import { StoryJobs } from './activities/story_jobs.js';
import { Trailer } from './ui/trailer.js';
import { Interiors } from './world/interiors.js';
import { Sandline } from './ui/sandline.js';
import { t } from './core/i18n.js';

class FlyCamera {
  constructor(game) { this.g = game; this.yaw = 0.6; this.pitch = -0.25; this.speed = 60; }
  update(dt) {
    const I = this.g.input, cam = this.g.camera;
    this.yaw -= I.look.x; this.pitch = Math.max(-1.5, Math.min(1.5, this.pitch - I.look.y));
    const f = new THREE.Vector3(-Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch));
    const r = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const sp = this.speed * (I.down('sprint') ? 5 : 1);
    cam.position.addScaledVector(f, I.move.y * sp * dt).addScaledVector(r, I.move.x * sp * dt);
    if (I.down('jump')) cam.position.y += sp * dt;
    if (I.down('crouch')) cam.position.y -= sp * dt;
    cam.lookAt(cam.position.clone().add(f));
  }
}

// Leads and story NPC characters (peds and police have their own managers).
class CharacterSystem {
  constructor(game) { this.g = game; this.list = new Set(); }
  add(c) { this.list.add(c); return c; }
  remove(c) { this.list.delete(c); c.dispose(); }
  update(dt) { for (const c of this.list) c.update(dt); }
  frame(alpha) { for (const c of this.list) if (!c.lead) c.pose(alpha); }
}

export async function installSystems(game, params) {
  await Promise.all([loadUserVehicles(), loadUserHumans()]); // the hypercar, police car, MotoGP bike and the people from Blender
  game.humans = new HumanFacade(new HumanRenderer(game.scene, game.quality.peds + 90), new UserHumanRenderer(game));
  game.actors = new Actors();
  game.fx = new Particles(game.scene, game.quality.name === 'low' ? 700 : 1400);
  game.fx.reduceGore = game.config.get('reducedGore');
  game.vehicles = new VehicleManager(game);
  game.combat = new Combat(game);
  game.cameraRig = new CameraRig(game);
  game.player = new PlayerController(game);
  game.characters = new CharacterSystem(game);
  game.interact = new Interactions(game);
  game.economy = new Economy(game);
  game.flags = new Flags(game);
  game.traffic = new TrafficSystem(game);
  game.peds = new PedSystem(game);
  game.wanted = new WantedService(game);
  game.police = new PoliceSystem(game);
  game.input.captureEnabled = true;
  // presentation and meta services (UI first: later systems toast and set objectives)
  game.mapImage = buildMapImage(game.world);
  game.hud = new Hud(game, game.mapImage);
  game.hud.show(false);
  game.menus = new Menus(game);
  game.mapView = new MapView(game, game.mapImage);
  game.gps = new Gps(game);
  game.phone = new Phone(game);
  game.dialogue = new Dialogue(game);
  game.touch = new TouchUI(game);
  game.flow = new GameFlow(game);
  game.audio = new AudioService(game);
  game.radio = new Radio(game);
  game.markers = new Markers(game);
  game.partner = new PartnerAI(game);
  game.missions = new MissionService(game, ACT1);
  game.places = new Places(game);
  game.markets = new Markets(game);
  game.airport = new Airport(game);
  game.discovery = new Discovery(game);
  game.stats = new Stats(game);
  game.garage = new Garage(game);
  game.photo = new PhotoMode(game);
  // weapons stay holstered in clinics and safehouses
  const calm = game.world.pois.filter(p => p.type === 'clinic' || p.type === 'safehouse');
  game.safeZone = (x, z) => calm.some(p => Math.abs(p.x - x) < 14 && Math.abs(p.z - z) < 14);

  // Opening positions (doc 3.1: a New Game starts Camila in Little Cartagena at dawn).
  const cami = game.world.pois.find(p => p.id === 'safe.cami'), wade = game.world.pois.find(p => p.id === 'safe.wade');
  const cs = game.world.findGround(cami.x, cami.z + 6), ws = game.world.findGround(wade.x + 6, wade.z + 8);
  game.player.spawnLeads({ ...cs, yaw: 0 }, { ...ws, yaw: Math.PI });
  for (const c of Object.values(game.player.leads)) game.characters.add(c);
  game.player.setActive('cami');
  game.partner.refresh();
  game.world.terrainR.warm(cs.x, cs.z);
  // Camila's scooter outside the walk-up
  const sc = game.world.findGround(cami.x + 4, cami.z + 10);
  game.vehicles.spawn('veh.cami.starter', sc.x, sc.z, Math.PI / 2, { owner: 'player', paint: '#2fb3a6' });
  game.activities = new Activities(game);
  game.challenges = new Challenges(game);
  game.storyJobs = new StoryJobs(game);
  game.trailer = new Trailer(game);
  game.interiors = new Interiors(game);
  game.sandline = new Sandline(game);

  // small per-tick helpers: radio keys, photo key
  const keys = {
    update() {
      const I = game.input, c = game.player.char;
      if (game.uiBlock || !c) return;
      const inCar = c.vehicle && c.vehicle.kind !== 'bicycle';
      if (inCar || game.config.get('radioOnFoot')) {
        if (I.pressed('radioNext')) game.radio.cycle(1);
        else if (I.pressed('radioPrev')) game.radio.cycle(-1);
        else if (I.pressed('radioOff')) game.radio.tune(null);
      }
      if (I.pressed('photo') && game.missions.active?.step?.type !== 'photo' && !game.cutscene) { I.consume('photo'); game.photo.open(); }
    },
  };

  const fly = params.has('fly') ? new FlyCamera(game) : null;
  game.fly = fly;
  // simulation order
  game.systems.push(
    fly || game.player,
    game.traffic,
    game.peds,
    game.characters,
    game.markets,
    game.airport,
    game.vehicles,
    game.police,
    game.combat,
    { update: () => game.actors.rebuild() },
    game.wanted,
    game.interact,
    game.partner,
    game.missions,
    game.activities,
    game.challenges,
    game.trailer,
    game.interiors,
    game.sandline,
    game.discovery,
    game.stats,
    game.gps,
    keys,
  );
  // UI systems run every tick, paused or not
  game.uiSystems = [game.flow, game.dialogue, game.photo, game.mapView];
  // title backdrop: a slow orbit over the downtown towers
  let titleT = 0;
  const titleCam = dt => {
    titleT += dt * 0.025;
    // around the Burj Khalifa
    const cx = 0, cz = 0, R = 1500, cam = game.camera;
    cam.position.set(cx + Math.cos(titleT) * R, 260, cz + Math.sin(titleT) * R);
    cam.lookAt(cx, 180, cz);
    if (cam.fov !== 48) { cam.fov = 48; cam.updateProjectionMatrix(); }
    game.world.terrainR?.warm?.(cam.position.x, cam.position.z);
  };
  // a soft fill light that follows the player after dark, so the lead stays readable away from street lamps
  const fill = new THREE.PointLight('#a9b8e8', 0, 26, 1.4);
  game.scene.add(fill);
  // after-simulation presentation
  game.frameHooks.push({
    frame: dt => {
      const alpha = game.alpha ?? 1;
      if (!game.flow.started && !fly) titleCam(dt);
      else if (!fly) {
        const c = game.player.char, v = c.vehicle;
        const tgt = v
          ? { vehicle: v, x: THREE.MathUtils.lerp(v.prevPos.x, v.pos.x, alpha), y: THREE.MathUtils.lerp(v.prevPos.y, v.pos.y, alpha), z: THREE.MathUtils.lerp(v.prevPos.z, v.pos.z, alpha) }
          : { x: THREE.MathUtils.lerp(c.prevPos.x, c.pos.x, alpha), y: THREE.MathUtils.lerp(c.prevPos.y, c.pos.y, alpha), z: THREE.MathUtils.lerp(c.prevPos.z, c.pos.z, alpha),
            yaw: c.yaw, aiming: c.intent.aim, crouch: c.stance === 'crouch', swimming: c.swimming, moving: Math.hypot(c.vel.x, c.vel.z) > 0.5, zoom: c.intent.aim ? c.arsenal.weapon.zoom : 1 };
        game.cameraRig.update(dt, tgt);
      }
      game.photo.frame();
      { const n = game.world.night || 0, p = game.player.char?.vehicle?.pos || game.player.char?.pos; fill.intensity = n * 14; fill.visible = n > 0.05 && !!p; if (p) fill.position.set(p.x, p.y + 4.5, p.z); }
      game.vehicles.frame(alpha);
      game.player.frame(alpha);
      game.characters.frame(alpha);
      game.peds.frame(alpha);
      game.police.frame(alpha);
      for (const d of game.traffic.drivers) d.pose(alpha);
      for (const h of game.extraPosers || []) h.frame(alpha);
      game.humans.commit();
      game.fx.update(dt, game.camera);
      game.markers.frame(dt);
      game.audio.update(dt);
      game.radio.update();
    },
  });
  // a challenge trailer takes the camera after the rig has placed it
  game.frameHooks.push({ frame: () => game.trailer.frame() });
  // audio may only start after a user gesture
  const unlock = () => { game.audio.unlock(); removeEventListener('pointerdown', unlock); removeEventListener('keydown', unlock); };
  addEventListener('pointerdown', unlock); addEventListener('keydown', unlock);
  // title screen once the loading card is gone; ?start=new|free|continue skips it (tests, quick iteration)
  game.setBlock('title', true);
  game.events.on('game:ready', () => {
    const start = params.get('start');
    const choose = (a, latest) => {
      if (a === 'continue' && latest) return game.loadGame(latest.slot);
      // a new game or free roam first asks who you want to be (?who=zoe picks for tests)
      const begin = who => {
        if (a === 'free') return game.flow.freeRoam(who);
        const go = () => game.flow.newGame(who);
        if (game.config.firstRun && !start) game.menus.firstRun(go); else go();
      };
      if (start || params.get('who')) return begin(params.get('who'));
      game.menus.chooseCharacter(begin, () => game.menus.title(choose));
    };
    if (start) choose(start, game.save.latest());
    else game.menus.title(choose);
  });
  game.events.on('debug:teleport', ({ x, z, y }) => {
    const c = game.player.char;
    const g = game.world.findGround(x, z, 20);
    if (c.vehicle) { c.vehicle.pos.set(g.x, y ?? g.y, g.z); c.vehicle.prevPos.copy(c.vehicle.pos); c.vehicle.vel.set(0, 0, 0); }
    else { c.pos.set(g.x, y ?? g.y, g.z); c.prevPos.copy(c.pos); c.vel.set(0, 0, 0); }
    game.world.terrainR.warm(g.x, g.z);
  });
}
