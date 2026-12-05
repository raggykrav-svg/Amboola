// Shop inventories and prices (doc 6.8, 6.9). Prices in whole dollars; heal in health points.
export const MENUS = {
  bakery: [['Pastelito de guayaba', 3, 18], ['Café con leche', 2, 8], ['Croqueta (3)', 4, 20], ['Tres leches slice', 5, 26], ['Pan de bono bag', 6, 30]],
  diner: [['Two eggs any style', 8, 35], ['Biscuits and gravy', 9, 40], ['Pie of the day', 5, 22], ['Bottomless coffee', 2, 8]],
  tacos: [['Al pastor (3)', 9, 38], ['Fish taco', 5, 22], ['Horchata', 3, 10]],
  noodles: [['Night noodles', 11, 45], ['Dumplings (6)', 8, 30], ['Boba', 5, 12]],
  bbq: [['Pulled pork plate', 13, 55], ['Brisket sandwich', 12, 50], ['Sweet tea', 2, 8]],
  fish: [['Smoked fish dip', 9, 34], ['Fried grouper', 14, 52], ['Key lime soda', 3, 9]],
  keys: [['Conch fritters', 10, 40], ['Key lime pie', 6, 24], ['Coconut water', 4, 12]],
  icecream: [['Cone', 4, 12], ['Mango sorbet', 5, 14]],
  fruit: [['Mango', 3, 15], ['Oranges (3)', 3, 14], ['Watermelon slice', 2, 10], ['Bananas', 2, 10], ['Pomegranate', 4, 20], ['Dates (bag)', 4, 18], ['Fresh juice', 5, 25], ['Fruit basket', 12, 60]],
  // restaurants behind the street doors (src/world/interiors.js) and the Burj Khalifa
  grill: [['Mixed grill platter', 16, 60], ['Chicken shawarma', 7, 32], ['Hummus and bread', 5, 20], ['Fresh lemon mint', 3, 8]],
  seafood: [['Grilled hammour', 18, 60], ['Prawn biryani', 15, 55], ['Calamari', 9, 30], ['Sparkling water', 3, 6]],
  curry: [['Butter chicken', 12, 50], ['Lamb biryani', 14, 55], ['Garlic naan', 3, 12], ['Mango lassi', 4, 12]],
  pasta: [['Spaghetti alle vongole', 15, 52], ['Margherita pizza', 12, 48], ['Tiramisu', 7, 20], ['Espresso', 3, 6]],
  cafe: [['Karak chai', 2, 8], ['Luqaimat (honey dumplings)', 5, 20], ['Avocado toast', 9, 30], ['Saffron cake', 6, 22]],
  atmosphere: [['Wagyu tenderloin', 95, 100], ['Lobster thermidor', 85, 90], ['Chef\'s tasting plate', 60, 70], ['Mocktail at 442 m', 25, 15]],
  sky: [['Arabic coffee and dates', 0, 25], ['Chilled juice', 0, 12], ['Petit fours', 0, 18]],
  store: [['Energy drink', 3, 10], ['Sandwich', 6, 25], ['Water', 2, 6], ['First aid kit', 45, 100]],
};
// Legal shops (doc 6.4: Palmetto Outfitters plus pawn counters); the rest comes from the street and missions.
export const GUN_STOCK = {
  outfitters: ['wpn.bat_wood', 'wpn.bat_al', 'wpn.machete', 'wpn.knife_fold', 'wpn.golf_club', 'wpn.taser', 'wpn.pepper', 'wpn.flare_road',
    'wpn.pistol_a', 'wpn.pistol_c', 'wpn.pistol_d', 'wpn.pistol_revolver', 'wpn.sg_pump', 'wpn.sg_double', 'wpn.rifle_hunt_light', 'wpn.rifle_hunt', 'wpn.bow', 'wpn.crossbow'],
  // the street market's gun stall: from the weakest pistol to a sniper rifle, at half the shop price
  market: ['wpn.pistol_b', 'wpn.pistol_a', 'wpn.pistol_c', 'wpn.pistol_revolver', 'wpn.pistol_rev_big', 'wpn.smg_a', 'wpn.smg_c', 'wpn.sg_pump', 'wpn.sg_double',
    'wpn.rifle_carbine', 'wpn.rifle_akish', 'wpn.rifle_hunt', 'wpn.sniper', 'wpn.grenade_smoke'],
  pawn: ['wpn.crowbar', 'wpn.wrench', 'wpn.spanner_big', 'wpn.pistol_b', 'wpn.pistol_a', 'wpn.pistol_rev_big', 'wpn.pistol_sup', 'wpn.pistol_auto', 'wpn.smg_a', 'wpn.smg_c', 'wpn.sg_short', 'wpn.grenade_smoke'],
};
export const ARMOR = [['Light vest', 600, 50], ['Plate carrier', 1500, 100]];
export const OUTFITS = [
  { id: 'linen', name: 'Linen and cheap gold', price: 180, tags: ['casual'], cami: { shirt: '#efe6d2', jacket: null, pants: '#c9b48e' }, wade: { shirt: '#efe6d2', pants: '#8a7a62' } },
  { id: 'pit', name: 'Pit-crew shirt', price: 60, tags: ['casual'], cami: { shirt: '#b8432f', jacket: null }, wade: { shirt: '#b8432f' } },
  { id: 'marina', name: 'Marina polo', price: 90, tags: ['staff'], cami: { shirt: '#f4f1ea', jacket: null, pants: '#2b3140' }, wade: { shirt: '#f4f1ea', pants: '#2b3140' } },
  { id: 'formal', name: 'Gala formal (dress code)', price: 1200, tags: ['formal'], cami: { shirt: '#1b1a17', jacket: '#1b1a17', pants: '#1b1a17' }, wade: { shirt: '#f4efe6', jacket: '#1b2333', pants: '#1b2333' } },
  { id: 'hivis', name: 'High-vis work vest', price: 40, tags: ['staff', 'hivis'], cami: { jacket: '#e8ff3a' }, wade: { jacket: '#e8ff3a' } },
  { id: 'black', name: 'Funeral black in 90 degrees', price: 300, tags: ['casual'], cami: { shirt: '#1b1a17', jacket: '#2b2f36', pants: '#1b1a17' }, wade: { shirt: '#1b1a17', pants: '#1b1a17' } },
  { id: 'default', name: 'Back to your own clothes', price: 0, tags: ['casual'], cami: {}, wade: {} },
];
export const FOAM_HAT = { id: 'foamhat', name: 'Citrus Bowl foam hat', price: 15, tags: ['foam_hat'] };
export const DEALER_STOCK = {
  cars: ['veh.hypercar'],
  bikes: ['veh.motogp'],
  boats: ['veh.boat.skiff', 'veh.boat.whalerish', 'veh.boat.center', 'veh.boat.jet', 'veh.boat.airboat', 'veh.boat.racer', 'veh.boat.cabin', 'veh.boat.yacht'],
  air: ['veh.heli.maverickish', 'veh.plane.cessnaish', 'veh.plane.stunt'],
};
export const SERVICE_PRICES = { respray: 250, impound: 250, delivery: 150, clinic: 120, metro: 3, ferry: 15, boatRental: 150, heliCharter: 900 };
