// Radio station music styles, DJ lines and ads (doc 6.14). The music is generated live by src/audio/radio.js;
// track titles are labeled placeholders the developer can replace with licensed or original recordings.
export const STYLES = {
  'rad.wave98': { bpm: 112, scale: 'major', prog: [0, 4, 5, 3], drums: 'four', lead: 'pluck', bass: 'pop', pad: true, swing: 0, bright: 1 },
  'rad.coral_talk': { talk: true, bed: 'none' },
  'rad.baja_luna': { bpm: 96, scale: 'minor', prog: [0, 3, 4, 0], drums: 'clave', lead: 'piano', bass: 'tumbao', pad: true, swing: 0 },
  'rad.dock_896': { bpm: 124, scale: 'major', prog: [0, 3, 4, 3], drums: 'merengue', lead: 'brass', bass: 'pop', pad: false, swing: 0 },
  'rad.ridge_fm': { bpm: 100, scale: 'major', prog: [0, 3, 0, 4], drums: 'shuffle', lead: 'twang', bass: 'boomchick', pad: false, swing: 0.25 },
  'rad.pirate_pine': { bpm: 152, scale: 'minor', prog: [0, 5, 6, 4], drums: 'blast', lead: 'distort', bass: 'drive', pad: false, swing: 0 },
  'rad.csu_left': { bpm: 128, scale: 'mixolydian', prog: [0, 6, 3, 0], drums: 'rock', lead: 'jangle', bass: 'pop', pad: false, swing: 0 },
  'rad.lantern': { bpm: 104, scale: 'major', prog: [3, 4, 2, 5], drums: 'citypop', lead: 'synth', bass: 'slap', pad: true, swing: 0.1, sevenths: true },
  'rad.jazz_room': { bpm: 84, scale: 'dorian', prog: [1, 4, 0, 0], drums: 'brush', lead: 'vibes', bass: 'walk', pad: true, swing: 0.33, sevenths: true, sparse: true },
  'rad.bass_cinder': { bpm: 124, scale: 'minor', prog: [0, 0, 5, 6], drums: 'house', lead: 'stab', bass: 'sub', pad: true, swing: 0 },
  'rad.steel_key': { bpm: 98, scale: 'major', prog: [0, 3, 4, 3], drums: 'onedrop', lead: 'steel', bass: 'reggae', pad: false, swing: 0.15 },
  'rad.tejano_stack': { bpm: 112, scale: 'major', prog: [0, 4, 4, 0], drums: 'polka', lead: 'accordion', bass: 'oompah', pad: false, swing: 0 },
  'rad.public_reach': { bpm: 60, scale: 'major', prog: [0, 3], drums: 'none', lead: 'none', bass: 'none', pad: true, ambient: true, talkRatio: 0.5 },
  'rad.classic_gold': { bpm: 92, scale: 'major', prog: [0, 5, 1, 4], drums: 'brush', lead: 'organ', bass: 'walk', pad: true, swing: 0.3, sevenths: true },
  'rad.sports_citrus': { talk: true, bed: 'crowd' },
};
export const TRACK_WORDS = ['Saltwater', 'Postcard', 'Mango', 'Ledger', 'Tide', 'Neon', 'Citrine', 'Heron', 'Late', 'Gulf', 'Palmetto', 'Golden', 'Low', 'Paloma', 'Cinder', 'River', 'Static', 'Humid', 'Ferry', 'Flamboyán', 'Night', 'Bayfront', 'Overpass', 'Causeway', 'Summer', 'Rent', 'Avenue', 'Breeze', 'Squall', 'Sodium'];

export const DJ = {
  'rad.wave98': ['Wave 98, it\'s Sol Vega, and it\'s ninety-one degrees of pure possibility. Sunscreen is a lifestyle.', 'If you\'re stuck on Ocean Avenue, roll the windows down. That\'s what it\'s for. That\'s what anything is for.', 'Wave 98. Coastal pop and a little too much sunshine.'],
  'rad.coral_talk': ['Brick Kline, Coral Talk 1010. Folks, the wetlands. What do they DO? I\'ve never seen a wetland pay taxes.', 'Caller says the mangroves protect us from storms. Ma\'am, that\'s what walls are for.', 'Nadia here with the weather window: actual sky, actually forecast. Brick, please stop touching the board.', 'Brick Kline: I\'m not saying Aurelia Palms is a gift to Solara. I\'m saying I got a gift basket.', 'Coral Talk 1010. Confidently wrong since nineteen ninety-eight. That\'s a legal disclaimer, Nadia says.'],
  'rad.baja_luna': ['Baja Luna, con Rafi Campos. Esta va para las cocinas de Little Cartagena — que no se queme el arroz.', 'Rafi on Baja Luna. Sunday request hour: you call, I play, your tía cries.', 'Baja Luna. Ballads for the people still awake.'],
  'rad.dock_896': ['Dock 89.6, shift change in ten. Grab a pastelito, grab your gloves.', 'This one goes out to crane four. You know what you did. Beautiful work.', 'Dock 89.6 — merengue, kompa, old soul, and coffee strong enough to tow a barge.'],
  'rad.ridge_fm': ['Ridge FM 95.3, I\'m Patty Hale, no relation to anybody. Lost dog on Cattle Line: brown, friendly, answers to Biscuit and to bacon.', 'Friday scores: Heatridge Hornets 21, White Heron Herons 20. Herons are mad. Herons are always mad.', 'Ridge FM. Country, gospel, and the occasional cow on the road.'],
  'rad.pirate_pine': ['This is Mast. Pirate Pine. We broadcast from a tree. The tree consents.', 'Fire tower weather: smoke east, stars west, and the sheriff is parked behind the Swap again. Hi, Deputy.', 'Pirate Pine. Unofficial. Unlicensed. Unbothered.'],
  'rad.csu_left': ['KCSU Left of the Dial. This next band is three sophomores and a cello. They have opinions about housing.', 'Reminder: Professor Bite is a protected alligator and also a beloved member of faculty.', 'KCSU. Earnest news at the top of the hour, if we remember.'],
  'rad.lantern': ['Lantern Frequency, June Park. It\'s raining on the night market. Everything looks like a movie and smells like noodles.', 'Late ad for noodles: they are open, they are hot, they will judge you lightly.', 'Lantern Frequency. City pop for the neon hours.'],
  'rad.jazz_room': ['…M., here. The Air-Conditioned Room. Stay a while.', '…that was the sound of a clean hotel at two in the morning.'],
  'rad.bass_cinder': ['ROOM. Cinder Basement. Doors at ten. Linen optional. Bass mandatory.', 'Guest mix incoming. Don\'t text your ex. Text the DJ.'],
  'rad.steel_key': ['Key Service 91, Captain-DJ Lo. Tide\'s turning on the outer reef, and so is my mood.', 'Span report: open, gorgeous, and full of tourists braking for pelicans.', 'Key Service 91. Steel pans a little too loud on purpose.'],
  'rad.tejano_stack': ['Stack Seven Radio, Lila Reyes. Para la gente del turno de noche en Gulfveil — ustedes mueven el estado.', 'Safety minute: look up, look out, and hydrate like your mother is watching.', 'Stack Seven. Tejano, norteño, and plant-shift dedications.'],
  'rad.public_reach': ['Solara Public Radio. This is the Reach Hour. Listen: that\'s a heron deciding something.', 'In our wetlands series: salt water is moving inland in parts of the Reach. Scientists say the cause is not mysterious.', 'Solara Public Radio, member supported, mosquito adjacent.'],
  'rad.classic_gold': ['Gold Wheel, Ellis Gold. Old soul for an old city. The Rialto organ hour returns Sunday.', 'Gold Wheel. They don\'t make them like this. They barely made them like this then.'],
  'rad.sports_citrus': ['Citrus Sports 1260. Caller, go ahead. — "The Bowl needs a dome." Sir, it needs a roof first.', 'Friday Lights preview: the band is ready, the field is wet, the foam hats are half price.', 'Sunday on Citrus Sports: we talk about our dads and baseball. Bring tissues.'],
};
export const ADS = [
  'Aurelia Palms. Waterfront living where the wetland used to be inconvenient. Reserve your view.',
  'Sunloft. Everything you need and a hammock you don\'t. Sunloft: it\'s already in the cart.',
  'Catcher! Your ride is three minutes away. Probably. Catcher.',
  'Bite Later — food at your door, guilt at your leisure.',
  'Forever Sun Preview Center: free juice, ninety minutes, and a future you can almost afford.',
  'Palmetto Outfitters. Gear for the Ridge, the Reach, and your excuses.',
  'Wave 98 merch is here! A towel that says Wave 98! What more do you want!',
  'Citrus Bowl Friday Lights. Foam hats half price. Dignity full price.',
  'Our Lady of Tides Medical. Care that bills itself. Payment plans available.',
  'Glow Juice. Detox your aura in three days. Glow Juice is not medicine, food, or juice.',
  'This is the Solara Emergency Office. Hurricane season is long. Water, batteries, a plan. Check on your neighbors.',
];
export const INTERRUPTS = {
  wanted: ['This just in: police are pursuing a suspect near {place}. Avoid the area. Or, Brick says, buy popcorn.', 'Traffic alert: law enforcement activity near {place}. Expect delays and sirens.'],
  grounded: ['Weather advisory: storm cells over the coast. All helicopters, including police units, are grounded until it passes.'],
  storm: ['Severe weather window: squall line moving through. The Saffron Span may close. Ferries are your friend.'],
};
