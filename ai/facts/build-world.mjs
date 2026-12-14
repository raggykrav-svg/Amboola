// Builds world.txt, the part of Amboola's fact book about countries, U.S. states and
// chemical elements: node facts/build-world.mjs (run it again to update the numbers).
//
// From Wikidata (CC0): each country's capital, continent, currency and area, the U.S.
// states' capitals, and the elements' symbols and numbers. From the United Nations'
// population estimates (World Population Prospects 2024, as listed on Wikipedia): how
// many people live in each country. Wikidata's own population numbers are from
// different years for different countries, so they can't be compared.
// A few things Wikidata lists that would mislead a reader are fixed by hand (FIX below).
import { writeFile } from 'node:fs/promises';

const AGENT = 'AmboolaFactBookBuilder/1.0 (fact book build script)';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(url, accept = 'application/json') {
  for (let i = 1; i <= 8; i++) {
    const res = await fetch(url, { headers: { 'User-Agent': AGENT, Accept: accept } });
    if (res.ok) return res.json();
    if (res.status !== 429 && res.status < 500) throw new Error(`${res.status} from ${url}`);
    await wait(8000 * i); // busy: wait and try again
  }
  throw new Error(`No answer from ${url}`);
}
const sparql = async (query) => (await get(`https://query.wikidata.org/sparql?query=${encodeURIComponent(query)}`, 'application/sparql-results+json')).results.bindings;
const id = (b, k) => b[k]?.value.split('/').pop();
const val = (b, k) => b[k]?.value;

const COUNTRIES = `
SELECT ?c ?cLabel ?iso ?capLabel ?contLabel ?curLabel ?langLabel ?dem WHERE {
  ?c wdt:P31 wd:Q3624078 .
  FILTER NOT EXISTS { ?c wdt:P31 wd:Q3024240 }
  FILTER NOT EXISTS { ?c wdt:P576 ?end }
  OPTIONAL { ?c wdt:P298 ?iso }
  OPTIONAL { ?c wdt:P36 ?cap }
  OPTIONAL { ?c wdt:P30 ?cont }
  OPTIONAL { ?c wdt:P38 ?cur }
  OPTIONAL { ?c wdt:P37 ?lang }
  OPTIONAL { ?c wdt:P1549 ?dem . FILTER(LANG(?dem) = "en") }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
}`;
const AREAS = `
SELECT ?c ?area ?rank WHERE {
  ?c wdt:P31 wd:Q3624078 .
  FILTER NOT EXISTS { ?c wdt:P31 wd:Q3024240 }
  FILTER NOT EXISTS { ?c wdt:P576 ?end }
  ?c p:P2046 ?st . ?st psn:P2046/wikibase:quantityAmount ?area ; wikibase:rank ?rank .
}`;
const STATES = `
SELECT ?s ?sLabel ?capLabel WHERE {
  ?s wdt:P31 wd:Q35657 ; wdt:P36 ?cap .
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
}`;
const ELEMENTS = `
SELECT ?e ?eLabel ?sym ?num WHERE {
  ?e wdt:P31 wd:Q11344 ; wdt:P246 ?sym ; wdt:P1086 ?num .
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
}`;

// What people call a country, when Wikidata's name is a longer one, and other names
// people search with (kept for finding facts, not shown).
const NAME = {
  'Kingdom of Denmark': 'Denmark', 'Kingdom of the Netherlands': 'Netherlands', "People's Republic of China": 'China',
  'The Bahamas': 'Bahamas', 'The Gambia': 'Gambia', 'Federated States of Micronesia': 'Micronesia',
};
const ALIASES = {
  'United States': 'usa us america united states of america', 'United Kingdom': 'uk britain great britain',
  China: "people's republic of china prc", Netherlands: 'holland', 'Czech Republic': 'czechia', Myanmar: 'burma',
  Eswatini: 'swaziland', 'Ivory Coast': "cote d'ivoire côte d'ivoire", 'Timor-Leste': 'east timor', 'North Macedonia': 'macedonia',
  'Cape Verde': 'cabo verde', 'Democratic Republic of the Congo': 'drc dr congo congo-kinshasa', 'Republic of the Congo': 'congo-brazzaville',
  'South Korea': 'korea republic of korea', 'North Korea': 'dprk', 'Vatican City': 'vatican holy see', 'Turkey': 'türkiye turkiye',
};
// Where Wikidata's facts would mislead: more than one capital, money that isn't used
// day to day, a continent named oddly, a city on another continent.
const FIX = {
  capital: {
    Bolivia: 'Sucre (constitutional capital) and La Paz (seat of government)',
    'South Africa': 'three capitals: Pretoria (government), Cape Town (parliament) and Bloemfontein (courts)',
    'Sri Lanka': 'Sri Jayawardenepura Kotte',
    Eswatini: 'Mbabane (government) and Lobamba (royal and parliament)',
    Yemen: 'Sanaa (the government has worked from Aden during the war)',
    Palestine: 'East Jerusalem (claimed) and Ramallah (where the government works)',
    Netherlands: 'Amsterdam (the government and king work in The Hague)',
    Israel: 'Jerusalem (not recognized by most countries; most embassies are in Tel Aviv)',
    'Ivory Coast': 'Yamoussoukro',
    Benin: 'Porto-Novo (the government works in Cotonou)',
    Tanzania: 'Dodoma',
    'Equatorial Guinea': 'Ciudad de la Paz (since January 2026; before that Malabo)',
    Malaysia: 'Kuala Lumpur (the government works in Putrajaya)',
    Nauru: 'none officially (the government is in Yaren District)',
    'United States': 'Washington, D.C.',
  },
  currency: {
    France: 'euro', Netherlands: 'euro', Denmark: 'Danish krone', 'Bosnia and Herzegovina': 'convertible mark',
    'El Salvador': 'United States dollar', Zimbabwe: 'Zimbabwe Gold (ZiG) and the United States dollar', 'Marshall Islands': 'United States dollar',
    'South Korea': 'South Korean won', Argentina: 'Argentine peso', Peru: 'Peruvian sol', Venezuela: 'Venezuelan bolívar', Mexico: 'Mexican peso',
    Ethiopia: 'Ethiopian birr', 'Timor-Leste': 'United States dollar', China: 'renminbi (yuan)', Kiribati: 'Australian dollar', Tuvalu: 'Australian dollar',
  },
  continent: { Russia: 'Europe and Asia', Turkey: 'Asia and Europe', Kazakhstan: 'Asia and Europe', Egypt: 'Africa (the Sinai Peninsula is in Asia)' },
  // Wikidata's Kingdom of Denmark includes Greenland and the Faroe Islands.
  area: { Denmark: 'about 42,900 km² (2.2 million km² with Greenland and the Faroe Islands)' },
  iso: { Denmark: 'DNK', Netherlands: 'NLD' },
};
const CONTINENT = { 'Insular Oceania': 'Oceania', Eurasia: '' };

// The languages most people speak, by hand: Wikidata's official-language lists are
// sometimes long or odd (the United States had no English). Other countries use
// Wikidata's list when it has three languages or fewer.
const LANGUAGE = {
  Afghanistan: 'Pashto and Dari', Algeria: 'Arabic and Berber (Tamazight)', Argentina: 'Spanish', Australia: 'English', Austria: 'German',
  Bangladesh: 'Bengali (Bangla)', Belgium: 'Dutch, French and German', Bolivia: 'Spanish, Quechua, Aymara and others', Brazil: 'Portuguese',
  Cameroon: 'French and English', Canada: 'English and French', Chile: 'Spanish', China: 'Mandarin Chinese', Colombia: 'Spanish', Cuba: 'Spanish',
  'Democratic Republic of the Congo': 'French, plus Lingala, Swahili and others', Denmark: 'Danish', Egypt: 'Arabic', Ethiopia: 'Amharic, Oromo and others',
  Fiji: 'English, Fijian and Fiji Hindi', Finland: 'Finnish and Swedish', France: 'French', Germany: 'German', Greece: 'Greek', Haiti: 'Haitian Creole and French',
  India: 'Hindi and English, plus 20 more official languages', Indonesia: 'Indonesian', Iran: 'Persian (Farsi)', Iraq: 'Arabic and Kurdish',
  Ireland: 'English and Irish', Israel: 'Hebrew', Italy: 'Italian', Jamaica: 'English', Japan: 'Japanese', Kenya: 'Swahili and English',
  Luxembourg: 'Luxembourgish, French and German', Malaysia: 'Malay', Mali: 'Bambara and 12 other national languages', Mexico: 'Spanish', Morocco: 'Arabic and Berber (Tamazight)',
  Netherlands: 'Dutch', 'New Zealand': 'English, Māori and New Zealand Sign Language', Nigeria: 'English, plus Hausa, Yoruba, Igbo and hundreds more',
  Norway: 'Norwegian', Pakistan: 'Urdu and English', 'Papua New Guinea': 'English, Tok Pisin and Hiri Motu (and more than 800 others)', Paraguay: 'Spanish and Guarani',
  Peru: 'Spanish, Quechua and Aymara', Philippines: 'Filipino and English', Portugal: 'Portuguese', Russia: 'Russian', Rwanda: 'Kinyarwanda, English, French and Swahili',
  'Saudi Arabia': 'Arabic', Senegal: 'French (Wolof is widely spoken)', Singapore: 'English, Malay, Mandarin Chinese and Tamil', 'South Africa': '12 official languages, including Zulu, Xhosa, Afrikaans and English',
  'South Korea': 'Korean', 'North Korea': 'Korean', Spain: 'Spanish (plus Catalan, Basque and Galician in their regions)', 'Sri Lanka': 'Sinhala and Tamil', Sweden: 'Swedish',
  Switzerland: 'German, French, Italian and Romansh', Taiwan: 'Mandarin Chinese', Tanzania: 'Swahili and English', Thailand: 'Thai', Turkey: 'Turkish', Uganda: 'English and Swahili',
  Ukraine: 'Ukrainian', 'United Arab Emirates': 'Arabic', 'United Kingdom': 'English (Welsh, Scottish Gaelic and Irish are spoken too)', 'United States': 'English (Spanish is the second most spoken)',
  Uruguay: 'Spanish', Venezuela: 'Spanish', Vietnam: 'Vietnamese', Zimbabwe: '16 official languages, including English, Shona and Ndebele', 'Vatican City': 'Italian and Latin',
  Kazakhstan: 'Kazakh and Russian', Belarus: 'Belarusian and Russian', 'Bosnia and Herzegovina': 'Bosnian, Croatian and Serbian', Cyprus: 'Greek and Turkish',
  Malta: 'Maltese and English', Somalia: 'Somali and Arabic', Sudan: 'Arabic and English', Madagascar: 'Malagasy and French', Kosovo: 'Albanian and Serbian',
};
// The largest city, by hand, where it isn't in doubt (or with the doubt said).
const LARGEST_CITY = {
  'United States': 'New York City', Canada: 'Toronto', Mexico: 'Mexico City', Brazil: 'São Paulo', Argentina: 'Buenos Aires', Colombia: 'Bogotá', Peru: 'Lima',
  Chile: 'Santiago', Ecuador: 'Guayaquil', Bolivia: 'Santa Cruz de la Sierra', 'United Kingdom': 'London', Ireland: 'Dublin', France: 'Paris', Germany: 'Berlin',
  Italy: 'Rome', Spain: 'Madrid', Portugal: 'Lisbon', Netherlands: 'Amsterdam', Switzerland: 'Zürich', Austria: 'Vienna', Poland: 'Warsaw', Russia: 'Moscow',
  Ukraine: 'Kyiv', Sweden: 'Stockholm', Norway: 'Oslo', Denmark: 'Copenhagen', Finland: 'Helsinki', Greece: 'Athens', Turkey: 'Istanbul', Egypt: 'Cairo',
  Nigeria: 'Lagos', 'South Africa': 'Johannesburg', Kenya: 'Nairobi', Ethiopia: 'Addis Ababa', Morocco: 'Casablanca', Algeria: 'Algiers', Tanzania: 'Dar es Salaam',
  'Democratic Republic of the Congo': 'Kinshasa', 'Ivory Coast': 'Abidjan', Cameroon: 'Douala', 'Saudi Arabia': 'Riyadh', 'United Arab Emirates': 'Dubai',
  Iran: 'Tehran', Iraq: 'Baghdad', Pakistan: 'Karachi', India: 'Mumbai (Delhi has the biggest metropolitan area)', China: 'Shanghai', Japan: 'Tokyo',
  'South Korea': 'Seoul', 'North Korea': 'Pyongyang', Indonesia: 'Jakarta', Philippines: 'Quezon City (in Metro Manila)', Vietnam: 'Ho Chi Minh City',
  Thailand: 'Bangkok', Malaysia: 'Kuala Lumpur', Bangladesh: 'Dhaka', Myanmar: 'Yangon', Kazakhstan: 'Almaty', Afghanistan: 'Kabul',
  Australia: 'Sydney (Melbourne is close behind)', 'New Zealand': 'Auckland', Cuba: 'Havana', Jamaica: 'Kingston', Haiti: 'Port-au-Prince',
  'Dominican Republic': 'Santo Domingo', Guatemala: 'Guatemala City', 'Sri Lanka': 'Colombo', Nepal: 'Kathmandu', Uzbekistan: 'Tashkent', Benin: 'Cotonou', Burundi: 'Bujumbura',
};

const roundPeople = (n) => (n >= 1e9 ? `${(n / 1e9).toFixed(2)} billion` : n >= 1e6 ? `${(n / 1e6).toFixed(n >= 1e8 ? 0 : 1)} million` : n >= 1e4 ? `${Math.round(n / 1000)},000` : `${Math.round(n / 10) * 10}`);
const roundArea = (km2) => (km2 >= 1e6 ? `${(km2 / 1e6).toFixed(2)} million km²` : km2 >= 1000 ? `${Math.round(km2 / 100) * 100}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + ' km²' : `${km2 < 10 ? km2.toFixed(2) : Math.round(km2)} km²`);
const list = (xs) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);

// The UN's population estimates for 1 July 2023, by ISO country code.
async function unPeople() {
  const page = 'List_of_countries_and_dependencies_by_population_(United_Nations)';
  const w = (await get(`https://en.wikipedia.org/w/api.php?action=parse&page=${encodeURIComponent(page)}&prop=wikitext&format=json&formatversion=2`)).parse.wikitext;
  const people = {};
  for (const m of w.matchAll(/<section begin="([A-Z]{3})_1" \/>([\d,]+)<section end/g)) people[m[1]] = Number(m[2].replace(/,/g, ''));
  if (Object.keys(people).length < 150) throw new Error('The UN population list has changed shape: check unPeople().');
  return people;
}

const countries = new Map();
for (const b of await sparql(COUNTRIES)) {
  const wid = id(b, 'c');
  const name = NAME[val(b, 'cLabel')] || val(b, 'cLabel');
  if (!countries.has(wid)) countries.set(wid, { name, iso: '', capital: new Set(), continent: new Set(), currency: new Set(), language: new Set(), demonym: new Set() });
  const c = countries.get(wid);
  if (val(b, 'iso')) c.iso = val(b, 'iso');
  if (FIX.iso[name]) c.iso = FIX.iso[name];
  if (val(b, 'capLabel')) c.capital.add(val(b, 'capLabel'));
  if (val(b, 'contLabel')) { const k = val(b, 'contLabel'); const v = k in CONTINENT ? CONTINENT[k] : k; if (v) c.continent.add(v); }
  if (val(b, 'curLabel')) c.currency.add(val(b, 'curLabel'));
  if (val(b, 'langLabel')) c.language.add(val(b, 'langLabel'));
  if (val(b, 'dem')) c.demonym.add(val(b, 'dem'));
}
await wait(2000);
const areas = {};
for (const b of await sparql(AREAS)) (areas[id(b, 'c')] ||= []).push({ preferred: /Preferred/.test(val(b, 'rank')), deprecated: /Deprecated/.test(val(b, 'rank')), km2: Number(val(b, 'area')) / 1e6 });
await wait(2000);
const people = await unPeople();

const lines = [];
lines.push('# Countries. Capitals, continents, currencies and areas from Wikidata (CC0); how many people live there from the United Nations (World Population Prospects 2024, estimates for 1 July 2023).');
for (const [wid, c] of [...countries].sort((a, b) => a[1].name.localeCompare(b[1].name))) {
  const parts = [];
  const capital = FIX.capital[c.name] || list([...c.capital]);
  if (capital) parts.push(`capital ${capital}`);
  if (LARGEST_CITY[c.name]) parts.push(`largest city ${LARGEST_CITY[c.name]}`);
  const continent = FIX.continent[c.name] || list([...c.continent]);
  if (continent) parts.push(`continent ${continent}`);
  if (people[c.iso]) parts.push(`population about ${roundPeople(people[c.iso])} (UN estimate, 2023)`);
  const a = (areas[wid] || []).filter((x) => !x.deprecated);
  const area = a.find((x) => x.preferred) || (a.length === 1 || (a.length > 1 && Math.max(...a.map((x) => x.km2)) / Math.min(...a.map((x) => x.km2)) < 1.1) ? a[0] : null);
  if (FIX.area[c.name]) parts.push(`area ${FIX.area[c.name]}`);
  else if (area) parts.push(`area about ${roundArea(area.km2)}`);
  const language = LANGUAGE[c.name] || (c.language.size && c.language.size <= 3 ? list([...c.language].sort()) : '');
  if (language) parts.push(`${/ and |,/.test(language) ? 'languages' : 'language'} ${language}`);
  const currency = FIX.currency[c.name] || list([...c.currency]);
  if (currency) parts.push(`currency ${currency}`);
  const keys = [ALIASES[c.name], ...c.demonym, 'country money people speak'].filter(Boolean).join(' ').toLowerCase();
  lines.push(`${c.name}: ${parts.join('; ')}.${keys ? ` || ${keys}` : ''}`);
}

await wait(2000);
lines.push('', '# U.S. states and their capitals, from Wikidata (CC0).');
const states = (await sparql(STATES)).map((b) => [val(b, 'sLabel'), val(b, 'capLabel')]).filter(([, cap]) => !/^Q\d+$/.test(cap));
const STATE_FIX = { Alaska: 'Juneau' }; // Wikidata's label for Juneau was missing
for (const s of Object.keys(STATE_FIX)) if (!states.some(([n]) => n === s)) states.push([s, STATE_FIX[s]]);
for (const [state, cap] of states.sort((a, b) => a[0].localeCompare(b[0]))) lines.push(`${state} is a U.S. state; its capital is ${cap}. || usa us united states america`);

await wait(2000);
lines.push('', '# Chemical elements: symbols and atomic numbers, from Wikidata (CC0).');
const elements = new Map();
for (const b of await sparql(ELEMENTS)) {
  const n = Number(val(b, 'num'));
  if (n >= 1 && n <= 118 && Number.isInteger(n)) elements.set(n, [val(b, 'eLabel'), val(b, 'sym')]);
}
for (const [n, [name, sym]] of [...elements].sort((a, b) => a[0] - b[0])) {
  lines.push(`${name[0].toUpperCase()}${name.slice(1)} is a chemical element: symbol ${sym}, atomic number ${n}. || element chemistry periodic table`);
}

const out = new URL('./world.txt', import.meta.url);
await writeFile(out, `${lines.join('\n')}\n`);
console.log(`world.txt: ${countries.size} countries, ${states.length} states, ${elements.size} elements`);
