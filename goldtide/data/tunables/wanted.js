// Wanted tunables (doc 6.6). Heat per crime, level thresholds, response by level, evade times, fines.
export const CRIME_HEAT = {
  traffic: 0.4, speeding: 0.2, brandish: 0.7, assault: 1.3, car_theft: 1.0, aircraft_theft: 4.5, carjack: 2.2, hit_and_run: 1.8, vandalism: 0.6,
  shots_fired: 2.6, injure_civ: 3.2, kill_civ: 6.5, assault_cop: 4, kill_cop: 13, explosion: 8, robbery: 4.5, trespass: 0.8,
  poaching: 2, harm_protected: 5, resist: 2,
};
export const LEVEL_HEAT = [0, 1, 4, 10, 22, 45];
export const RESPONSE = [
  { cars: 0, foot: 0, heli: false, spikes: false, roadblock: false, shootOnSight: false },
  { cars: 1, foot: 0, heli: false, spikes: false, roadblock: false, shootOnSight: false },
  { cars: 2, foot: 2, heli: false, spikes: false, roadblock: false, shootOnSight: false },
  { cars: 3, foot: 4, heli: false, spikes: false, roadblock: true, shootOnSight: true },
  { cars: 4, foot: 5, heli: true, spikes: true, roadblock: true, shootOnSight: true },
  { cars: 5, foot: 6, heli: true, spikes: true, roadblock: true, shootOnSight: true, tactical: true },
];
export const SEARCH_RADIUS = [0, 90, 140, 200, 280, 360];
export const EVADE_SECONDS = [0, 10, 16, 24, 34, 46];
export const FINE = [0, 150, 600, 2000, 6000, 15000];
export const BRIBE = 300;
export const POLICE_WEAPONS = ['wpn.pistol_c', 'wpn.pistol_c', 'wpn.sg_pump', 'wpn.rifle_patrol', 'wpn.rifle_patrol', 'wpn.rifle_patrol'];
export const DIFFICULTY = { relaxed: 0.6, normal: 1, hard: 1.4 };
