// Side content placement and tuning (doc 5.2, 5.3), placed on Dubai. Coordinates in meters (north is -z).
// Street races: start and end points; the route follows the road graph. laps > 1 = out-and-back circuit.
export const RACES = [ // Dubai routes (from and to are on roads; the route follows the road graph)
  { id: 'westyard_shakedown', name: 'Zabeel Shakedown', from: [4500, 2000], to: [5400, -3600], laps: 1, buyIn: 200, pot: 900, cls: 'Any', hours: [22, 4] },
  { id: 'ocean_ave_sunrise', name: 'Jumeirah Beach Road Sunrise', from: [-1800, -1990], to: [-10800, 30], laps: 1, buyIn: 300, pot: 1200, cls: 'Any', hours: [1, 6] },
  { id: 'loop_north', name: 'Sheikh Zayed Run', from: [5000, -890], to: [-10000, 1150], laps: 1, buyIn: 400, pot: 1600, cls: 'Any', hours: [22, 5] },
  { id: 'canal_service', name: 'Business Bay Cut', from: [-1800, 2300], to: [2700, -3300], laps: 1, buyIn: 250, pot: 1000, cls: 'Any', hours: [22, 4] },
  { id: 'ridge_blacktop', name: 'Al Khail Night Line', from: [6000, 2250], to: [-11500, 4440], laps: 1, buyIn: 300, pot: 1400, cls: 'Any', hours: [21, 5] },
  { id: 'keys_short', name: 'Al Qudra Desert Dash', from: [-11500, 4100], to: [6300, 4100], laps: 1, buyIn: 250, pot: 1100, cls: 'Any', hours: [22, 5] },
  // the two big events the Solara Crown (challenge #50) asks for
  { id: 'goldshore_gp', name: 'Goldshore Grand Prix', from: [-10800, 30], to: [-1800, -1990], laps: 1, buyIn: 500, pot: 2500, cls: 'Any', hours: [10, 18] },
  { id: 'neon_night', name: 'Neon Night Circuit', from: [-10000, 1150], to: [5000, -890], laps: 1, buyIn: 600, pot: 3000, cls: 'Any', hours: [21, 4] },
];
export const RACE_FIELD = ['veh.duro.sandspit', 'veh.palmetto.pony', 'veh.westyard.knife', 'veh.duro.sandspit_s', 'veh.palmetto.pony_big', 'veh.northstar.apex', 'veh.cinder.wedge'];
// Stunt jumps: on flattened sand beside the desert roads. yaw: heading (radians, 0 = +z/south, PI/2 = east).
const E = Math.PI / 2;
export const JUMPS = [
  { id: 'jump_sand', x: -10200, z: 4150, yaw: E, need: 28 }, { id: 'jump_port', x: -6900, z: 4150, yaw: E, need: 30 },
  { id: 'jump_westyard', x: -3900, z: 4150, yaw: E, need: 26 }, { id: 'jump_speedway', x: -600, z: 4150, yaw: E, need: 34 },
  { id: 'jump_sol', x: 2100, z: 4150, yaw: E, need: 40 }, { id: 'jump_bigbox', x: 5100, z: 4150, yaw: E, need: 26 },
  { id: 'jump_gulf', x: -2650, z: 3400, yaw: 0, need: 32 }, { id: 'jump_paloma', x: -2650, z: 4600, yaw: 0, need: 30 },
  { id: 'jump_cattle', x: 3650, z: 2950, yaw: 0, need: 36 }, { id: 'jump_canal', x: 3650, z: 3650, yaw: 0, need: 24 },
];
export const FISH = [['Mangrove snapper', 18, 60], ['Snook', 30, 25], ['Red drum', 26, 30], ['Grouper', 45, 15], ['Spotted seatrout', 16, 50], ['Tarpon (photo and release)', 0, 6], ['Old boot', 0, 8]];
// fishing spots are defined with the map (data/world/layout.js FISHING)
export const CAT_COUNT = 24, TOKEN_COUNT = 40;
export const EVENTS = ['street_performer', 'breakdown', 'mugging', 'lost_dog', 'gator_pool', 'rooster_mayor', 'drag', 'film_shoot', 'chase_cops_npc', 'ice_cream'];
