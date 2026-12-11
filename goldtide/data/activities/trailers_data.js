// Trailers for the long challenges #40-#50 (src/ui/trailer.js): a short cinematic of real places in the city, with
// captions, letterbox bars, a synthesized score (src/audio/trailer_music.js) and a title card with the reward.
//
// Each shot looks at a target and moves the camera for `dur` seconds:
//   at:     { ch: 'place' } a challenge place (CH_PLACES) · { lm: 'dubai.id' } a landmark · { xz: [x, z] }
//           { ramp: i } an official stunt ramp · { light: i } a street-light box · { poster: i } a wanted poster
//           { poi: 'safe.id' } a point of interest
//   orbit:  [radius, height, fromDeg, toDeg] circles the target · move: [[dx, dy, dz], [dx, dy, dz]] slides the
//           camera between two offsets from the target · follow: [back, up, side] rides behind the hero car
//   look:   height of the look point above the target (default 2) · fov (default 50)
//   cars:   traffic cars to start around the target · hero: a red-and-black AMBOOLA driving through the shot
//   stunt:  an AMBOOLA launched at the ramp · veh: [specId, paint, dx, dz, yawDeg] a parked set-piece vehicle
//   text:   the caption ('' for none) · title: the title card shows over this shot (the last one)
// hour sets the clock while the trailer plays (night challenges look like night); mood picks the score.
export const TRAILERS = {
  jumps: { hour: 17.2, mood: 'drive', tagline: 'Land it clean. Do it a hundred times.', shots: [
    { at: { ramp: 2 }, orbit: [30, 3, 70, 105], look: 3, dur: 3.2, stunt: 2, text: 'Stairs. Ramps. Hills.' },
    { at: { ramp: 2 }, orbit: [22, 1.2, 300, 320], look: 2, fov: 58, dur: 3.2, stunt: 2, text: 'Half a second in the air' },
    { at: { lm: 'dubai.burj_khalifa' }, move: [[-900, 240, 700], [-650, 200, 420]], look: 240, fov: 46, dur: 3.4, cars: 6, text: 'Anywhere in the city' },
    { at: { ramp: 4 }, orbit: [34, 4, 290, 250], look: 3, dur: 3.2, stunt: 4, text: '…and a landing that doesn’t wreck you' },
    { at: { lm: 'dubai.burj_khalifa' }, orbit: [1500, 260, 40, 56], look: 220, fov: 44, dur: 4.2, cars: 5, title: true },
  ] },
  loan: { hour: 10.5, mood: 'bright', tagline: 'Borrow small. Sell juice. Pay it back. Keep the stall.', shots: [
    { at: { ch: 'credit' }, move: [[30, 6, 30], [16, 3, 18]], look: 3, dur: 3.2, cars: 4, text: 'The Palmetto Credit Office lends to anyone' },
    { at: { ch: 'credit' }, orbit: [18, 3, 200, 240], look: 2.2, dur: 2.8, cars: 2, text: 'At interest' },
    { at: { ch: 'stall' }, orbit: [12, 3, 300, 350], look: 1.6, dur: 3.4, text: 'Buy the juice stall at the Al Wasl Fruit Souk' },
    { at: { ch: 'stall' }, move: [[-40, 14, -30], [-24, 6, -14]], look: 1.6, dur: 3.2, cars: 3, text: 'Work the till. Watch the debt shrink.' },
    { at: { ch: 'stall' }, move: [[60, 50, 60], [80, 70, 90]], look: 2, dur: 4.2, title: true },
  ] },
  banner: { hour: 16.4, mood: 'bright', tagline: 'One plane. One banner. Two laps over Downtown.', shots: [
    { at: { ch: 'airfield' }, move: [[-60, 5, 40], [-20, 3, 16]], look: 2, dur: 3.2, veh: ['veh.plane.cessnaish', '#f4efe6', 0, 0, 90], text: 'The Skydive Airstrip, Al Qudra' },
    { at: { lm: 'dubai.burj_khalifa' }, orbit: [520, 330, 200, 236], look: 330, fov: 46, dur: 3.6, text: 'Tow the AMBOOLA banner over Downtown' },
    { at: { lm: 'dubai.address_downtown' }, move: [[-260, 180, -320], [-140, 160, -160]], look: 160, fov: 48, dur: 3.2, text: 'Fly the loop twice' },
    { at: { lm: 'dubai.burj_khalifa' }, move: [[-60, 420, -600], [40, 460, -380]], look: 380, fov: 52, dur: 3.2, text: 'No landing. No bailing out. No towers.' },
    { at: { lm: 'dubai.burj_khalifa' }, orbit: [1300, 380, 120, 140], look: 250, fov: 44, dur: 4.4, title: true },
  ] },
  lights: { hour: 22.4, mood: 'night', tagline: 'Thirty blocks. Twenty seconds of dark each.', shots: [
    { at: { light: 2 }, move: [[-70, 40, 60], [-40, 24, 34]], look: 4, dur: 3.2, cars: 5, text: 'At night, the city runs on boxes like this' },
    { at: { light: 2 }, orbit: [6, 1.8, 30, 80], look: 1.2, dur: 3.0, text: 'Smash the box. The block goes dark.' },
    { at: { light: 0 }, move: [[60, 14, -50], [30, 8, -24]], look: 3, dur: 3.2, cars: 4, text: 'The police are there in fifteen seconds' },
    { at: { light: 1 }, orbit: [40, 18, 220, 260], look: 3, dur: 3.2, text: 'Be sixty metres gone' },
    { at: { lm: 'dubai.emirates_towers' }, move: [[-700, 260, 500], [-560, 240, 360]], look: 160, fov: 46, dur: 4.4, title: true },
  ] },
  fishing: { hour: 7.2, mood: 'bright', tagline: 'Twenty from the pier. Ten from a boat. One king.', shots: [
    { at: { ch: 'oldHarbor' }, orbit: [70, 22, 200, 240], look: 1, dur: 3.4, cars: 3, seaward: true, text: 'Old Harbor, Port Rashid, at sunrise' },
    { at: { ch: 'oldHarbor' }, orbit: [14, 3, 140, 190], look: 0.8, dur: 3.0, seaward: true, veh: ['veh.boat.work', '#3a5f7a', 'sea', 0, 200], text: 'Twenty fish off the pier' },
    { at: { ch: 'oldHarbor' }, orbit: [26, 5, 20, 60], look: 0, dur: 3.2, seaward: true, veh: ['veh.boat.skiff', '#e8e2d4', 'sea', 0, 40], text: 'Ten more from a boat' },
    { at: { ch: 'fishMarket' }, orbit: [20, 5, 260, 310], look: 2, dur: 3.2, cars: 3, text: 'Sell the catch. The buyer wants a king.' },
    { at: { ch: 'oldHarbor' }, move: [[-200, 70, 160], [-260, 90, 240]], look: 0, dur: 4.2, title: true },
  ] },
  van: { hour: 15.6, mood: 'tense', tagline: 'A florist, a pier, a witness and a padlock.', shots: [
    { at: { ch: 'vanOwner' }, orbit: [10, 2.4, 100, 140], look: 1.7, dur: 3.2, text: '“My delivery van vanished last night.”' },
    { at: { lm: 'dubai.marina_walk' }, orbit: [160, 40, 300, 330], look: 20, dur: 3.2, cars: 3, veh: ['veh.boat.cabin', '#f4efe6', 'sea', 0, 120], text: 'A clue on Neon Pier' },
    { at: { ch: 'coralRidge' }, move: [[-30, 10, 30], [-16, 4, 14]], look: 2, dur: 3.0, cars: 4, text: 'A witness in Coral Ridge' },
    { at: { ch: 'lockedLot' }, orbit: [14, 3, 200, 250], look: 1.4, dur: 3.2, veh: ['veh.sun6.van', '#f4efe6', 0, 0, 30], text: 'A new padlock in Palmetto Flats' },
    { at: { ch: 'mangroves' }, move: [[-200, 120, 260], [-260, 150, 340]], look: 40, dur: 4.4, cars: 4, title: true },
  ] },
  endurance: { hour: 18.1, mood: 'drive', tagline: 'Fifty kilometres in an AMBOOLA. Bring it home in one piece.', shots: [
    { at: { xz: [-1500, -860] }, follow: [9, 2.4, 2.5], dur: 3.4, hero: true, cars: 6, text: 'Any AMBOOLA. Any road.' },
    { at: { lm: 'dubai.burj_khalifa' }, move: [[-1300, 160, -1200], [-1100, 130, -1000]], look: 200, fov: 46, dur: 3.2, text: 'Fifty kilometres' },
    { at: { xz: [-1500, -860] }, follow: [6, 1.2, -3], dur: 3.2, hero: true, cars: 4, text: 'As many trips as you like' },
    { at: { lm: 'dubai.burj_al_arab' }, orbit: [420, 90, 150, 185], look: 60, fov: 48, dur: 3.2, text: 'Repairs between trips are fine' },
    { at: { xz: [-1500, -860] }, follow: [14, 5, 6], dur: 4.4, hero: true, cars: 5, title: true },
  ] },
  concert: { hour: 20.3, mood: 'night', tagline: 'Four speakers. One generator. One song the police can’t stop.', shots: [
    { at: { ch: 'roof' }, move: [[-260, 140, 300], [-180, 110, 200]], look: 60, fov: 46, dur: 3.4, cars: 5, text: 'A street band wants a rooftop in DIFC' },
    { at: { lm: 'dubai.emirates_towers' }, orbit: [240, 120, 300, 330], look: 180, dur: 3.2, text: 'Carry four speakers up' },
    { at: { lm: 'dubai.museum_future' }, orbit: [260, 80, 140, 175], look: 40, dur: 3.2, cars: 4, text: 'Keep the police off the roof for one song' },
    { at: { ch: 'printShop' }, move: [[40, 8, -40], [20, 4, -20]], look: 3, dur: 3.0, cars: 3, text: 'Then pack up and get away' },
    { at: { lm: 'dubai.emirates_towers' }, move: [[700, 300, 600], [820, 340, 720]], look: 200, fov: 44, dur: 4.4, title: true },
  ] },
  posters: { hour: 11.4, mood: 'tense', tagline: 'Your face is on twelve walls. Take it back.', shots: [
    { at: { poster: 0 }, move: [[0, 2, 10], [0, 1.8, 4]], look: 1.8, dur: 3.2, text: 'Somebody printed your face' },
    { at: { poster: 1 }, orbit: [8, 2.4, 60, 110], look: 1.8, dur: 3.0, cars: 3, text: 'Twelve posters all over the city' },
    { at: { poster: 2 }, move: [[-8, 3.5, 18], [-2, 2.2, 7]], look: 1.8, dur: 3.0, cars: 3, text: 'Tear them down' },
    { at: { ch: 'printShop' }, orbit: [16, 3, 200, 240], look: 2.5, dur: 3.2, text: 'Then charm the clerk who prints them' },
    { at: { lm: 'dubai.museum_future' }, move: [[300, 90, 260], [380, 120, 340]], look: 40, fov: 46, dur: 4.4, title: true },
  ] },
  property: { hour: 17.8, mood: 'bright', tagline: 'Three keys. One day. One good night’s sleep.', shots: [
    { at: { poi: 'safe.midtown_flat' }, move: [[-80, 40, 60], [-50, 26, 40]], look: 10, dur: 3.2, cars: 4, text: 'A small flat in Midtown' },
    { at: { poi: 'safe.palmetto_garage' }, orbit: [22, 5, 30, 80], look: 2, dur: 3.2, cars: 3, text: 'A garage in Palmetto Flats' },
    { at: { poi: 'safe.sunset_shack' }, move: [[60, 10, -50], [34, 5, -28]], look: 1.5, dur: 3.2, text: 'A beach shack on the Palm' },
    { at: { lm: 'dubai.atlantis' }, orbit: [700, 220, 160, 190], look: 60, fov: 46, dur: 3.2, text: 'Own all three. Visit them in one day.' },
    { at: { poi: 'safe.sunset_shack' }, move: [[-140, 60, -260], [-200, 90, -360]], look: 2, dur: 4.4, title: true },
  ] },
  crown: { hour: 22.1, mood: 'epic', tagline: 'Everything, everywhere. Then one photo on Neon Pier.', shots: [
    { at: { lm: 'dubai.burj_khalifa' }, move: [[-1600, 300, 1200], [-1300, 280, 900]], look: 300, fov: 46, dur: 3.4, cars: 5, text: 'Fifteen short challenges' },
    { at: { lm: 'dubai.burj_al_arab' }, orbit: [520, 120, 200, 230], look: 150, dur: 3.2, text: 'Every long one' },
    { at: { lm: 'dubai.cayan' }, orbit: [420, 160, 20, 50], look: 150, dur: 3.2, cars: 4, text: 'A Grand Prix. A heist.' },
    { at: { ch: 'showCar' }, orbit: [9, 2, 210, 260], look: 0.8, dur: 3.4, seaward: true, veh: ['veh.amboola.monarch', '#b3121b', 0, 0, 120], text: 'And the red-and-black AMBOOLA, on Neon Pier, at night' },
    { at: { ch: 'showCar' }, move: [[-30, 14, -50], [-60, 34, -110]], look: 1, dur: 4.6, veh: ['veh.amboola.monarch', '#b3121b', 0, 0, 120], title: true },
  ] },
};
