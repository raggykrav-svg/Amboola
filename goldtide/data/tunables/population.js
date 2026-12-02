// Traffic and pedestrian density and mix (doc 3.3 shared rules, 3.9 hour-by-hour, 6.7).
// Hour curves: 24 multipliers (0 = midnight). Region weights pick what spawns where.
export const HOUR_TRAFFIC = [0.35, 0.25, 0.2, 0.18, 0.22, 0.35, 0.65, 1.0, 1.1, 0.9, 0.8, 0.85, 0.9, 0.85, 0.85, 0.95, 1.05, 1.15, 1.0, 0.85, 0.7, 0.6, 0.5, 0.42];
export const HOUR_PEDS = [0.3, 0.22, 0.15, 0.1, 0.12, 0.25, 0.5, 0.8, 0.9, 0.9, 0.95, 1.0, 1.0, 1.0, 0.95, 0.95, 1.0, 1.05, 1.0, 0.95, 0.85, 0.7, 0.55, 0.42];
export const REGION_DENSITY = {
  'region.citrine_core': { traffic: 1.0, peds: 1.0 }, 'region.lantern_row': { traffic: 0.9, peds: 1.1 }, 'region.little_cartagena': { traffic: 0.8, peds: 1.0 },
  'region.amber_shore': { traffic: 0.85, peds: 1.0 }, 'region.csu': { traffic: 0.6, peds: 0.9 }, 'region.iron_dock': { traffic: 0.7, peds: 0.35 },
  'region.white_heron': { traffic: 0.7, peds: 0.4 }, 'region.north_palisades': { traffic: 0.35, peds: 0.2 }, 'region.heatridge': { traffic: 0.3, peds: 0.25 },
  'region.mangrove': { traffic: 0.2, peds: 0.15 }, 'region.gulfveil': { traffic: 0.45, peds: 0.2 }, 'region.saffron_keys': { traffic: 0.35, peds: 0.5 },
};
// Night districts get busier after dark (Mirage Strip, Lantern Row, the beach bars).
export const NIGHT_PEDS = { 'dist.mirage_strip': 1.8, 'dist.lantern_spine': 1.7, 'dist.isla_fuego': 1.6, 'dist.hotel_row': 1.2 };
export const TRAFFIC_MIX = {
  default: [['veh.duro.tick', 4], ['veh.valencia.lima', 4], ['veh.valencia.prairie', 5], ['veh.northstar.clerk', 4], ['veh.northstar.warden', 3], ['veh.duro.bed', 2], ['veh.valencia.bread', 2], ['veh.ridge.mule', 1.5], ['veh.northstar.nudge', 1.5], ['veh.taxi.bay', 1.5], ['veh.duro.sandspit', 1], ['veh.mirage.night', 0.6], ['veh.duro.wasp', 0.8], ['veh.scooter.mira', 0.8], ['veh.civic.bus', 0.5], ['veh.palmetto.pony', 0.6]],
  'region.amber_shore': [['veh.valencia.lima_conv', 4], ['veh.amber.shoreline', 2], ['veh.valencia.lima', 3], ['veh.taxi.bay', 2], ['veh.scooter.mira', 2], ['veh.northstar.warden', 2], ['veh.mirage.lash', 0.4], ['veh.ice.cream', 0.6], ['veh.valencia.corriera', 0.8]],
  'region.iron_dock': [['veh.gulfveil.yard', 4], ['veh.harbor.flat', 3], ['veh.valencia.bread', 3], ['veh.ridge.mule', 3], ['veh.duro.bed', 3], ['veh.palmetto.gourd', 2], ['veh.tow.hook', 0.8]],
  'region.gulfveil': [['veh.gulfveil.yard', 4], ['veh.ridge.mule', 4], ['veh.ridge.mule_crew', 3], ['veh.harbor.flat', 2], ['veh.palmetto.gourd', 1.5]],
  'region.heatridge': [['veh.ridge.mule', 5], ['veh.ridge.square', 4], ['veh.palmetto.oldtruck', 2], ['veh.ridge.mule_crew', 3], ['veh.outfitter.trail', 2], ['veh.palmetto.pony', 1.5], ['veh.ridge.thumper', 1], ['veh.tractor', 0.4]],
  'region.north_palisades': [['veh.mirage.night', 4], ['veh.valencia.corriera', 3], ['veh.northstar.apex', 2], ['veh.northstar.warden', 3], ['veh.mirage.lash', 1], ['veh.hester.long', 1], ['veh.palladium.gray', 1.5], ['veh.mirage.hum', 0.8]],
  'region.saffron_keys': [['veh.citrus.bubble', 3], ['veh.scooter.mira', 4], ['veh.ferry.cart', 3], ['veh.valencia.lima', 2], ['veh.ridge.mule', 2], ['veh.duro.tick', 2]],
  'region.white_heron': [['veh.northstar.warden', 5], ['veh.valencia.prairie', 5], ['veh.ridge.mule_crew', 2], ['veh.northstar.nudge', 2], ['veh.duro.sandspit', 1.5], ['veh.palmetto.pony', 1], ['veh.school.bus', 0.4]],
  'region.mangrove': [['veh.ridge.mule', 4], ['veh.outfitter.trail', 3], ['veh.ranger.truck', 1], ['veh.palmetto.gourd', 2]],
  'region.lantern_row': [['veh.duro.tick', 4], ['veh.citrus.bubble', 2], ['veh.scooter.mira', 3], ['veh.valencia.bread', 3], ['veh.taxi.bay', 2], ['veh.northstar.nudge', 2], ['veh.food.truck', 0.6]],
};
// Driver personalities (doc 6.7): speed factor, gap, patience.
export const DRIVERS = { timid: { speed: 0.82, gap: 1.4, patience: 6 }, commuter: { speed: 1.0, gap: 1.0, patience: 3 }, tourist: { speed: 0.88, gap: 1.2, patience: 5 }, aggressive: { speed: 1.18, gap: 0.7, patience: 1.2 }, tired: { speed: 0.95, gap: 1.0, patience: 2 } };
