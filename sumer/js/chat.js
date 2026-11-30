// Talk to people (T): pick a question or type your own. People of Limassol greet you, tell you about the
// city, give tips, and can put a place on your GPS.
const NAMES = ['Andreas', 'Maria', 'Giorgos', 'Eleni', 'Christos', 'Panayiota', 'Nikos', 'Katerina', 'Michalis', 'Sotiroula', 'Kyriakos', 'Despina', 'Marios', 'Anna', 'Loizos', 'Chrystalla', 'Stelios', 'Androulla'];
const HELLO = ['Yia sou! Welcome to Limassol!', 'Kalimera! A lovely day for the beach, no?', 'Yia! Are you a tourist? You will love it here.', 'Hello my friend! Have you tried the souvlaki in the old town?', 'Ela! Nice to meet you. What do you need?'];
export const FACTS = [
  'Limassol is the second-biggest city in Cyprus, and its port is the busiest on the island.',
  'They say King Richard the Lionheart married Berengaria in Limassol in 1191, at the castle.',
  'Every September we have the Wine Festival in the Municipal Garden. Free wine from the villages!',
  'Our Carnival is the biggest in Cyprus: two weeks of parades and costumes before Lent.',
  'The Molos was rebuilt along the sea. Go there at sunset, with the palm trees and the sculptures.',
  'East of the city are the ruins of Amathus, one of the old kingdoms of Cyprus.',
  'The ONE tower by the sea is about 170 metres tall, the tallest building in Cyprus.',
  'Try halloumi, our cheese. Grilled, with watermelon in summer. Perfect.',
  'Those white tanks on every roof? Solar water heaters. In Cyprus almost every home has one.',
  'Up in the hills are the Troodos mountains. In winter you can even ski there!',
];
export const TIPS = [
  'The taxi rank by the Old Port always needs drivers. Easy money!',
  'Souvlaki to go in the old town pays tips if you deliver fast.',
  'Careful with speed cameras: above 70 km/h they fine you, and above 100 the police come.',
  'If the police chase you, get out of their sight and drive far away. Then they lose you.',
  'People say the banks keep a lot of cash... but the police get there fast. Not that I would know!',
  'Take a car someone left on the street and somebody may call the police. Cars you parked yourself are fine.',
  'Want to see the whole city? The drone (F) flies high over the roofs.',
  'At night the city lights up. Press N to change the time of day.',
  'The seafront race starts on the Molos. Beat the time for a big prize.',
  'Ask people for their number (📱) and call them later with P. Friends help you!',
];
const FRIEND_HI = ['Ela! There you are! So good to see you! 😄', 'Yia sou! You came! Let\'s get a frappé. ☕', 'Finally! I was waiting for you. 😄'];
const BYE = ['Kalo taxidi! Good trip!', 'Yia sou, take care!', 'See you around, filos!', 'Bye bye! Enjoy Limassol.'];
const pick = (a) => a[Math.floor(Math.random() * a.length)];

export class Chat {
  constructor(o) { Object.assign(this, o); this.open = false; this.person = null; this.count = 0; }
  // o: el (panel), log, input, nameEl, landmarks(), found, setGPS(l), police, onTalk
  start(person) {
    this.person = person; person.talk = true;
    if (!person.name) person.name = pick(NAMES);
    this.open = true;
    if (!person.met) { person.met = true; this.count++; if (this.onTalk) this.onTalk(this.count); } // new people only
    this.nameEl.textContent = `💬 ${person.name}`;
    this.log.innerHTML = '';
    this.el.classList.remove('hide');
    const biz = !!(this.isBizTalk && this.isBizTalk(person)); for (const k of ['where', 'what', 'other']) { const e = this.el.querySelector(`[data-k="${k}"]`); if (e) e.classList.toggle('hide', !biz); }
    const jb = this.el.querySelector('[data-k="job"]'); if (jb) jb.classList.toggle('hide', !(this.canInvite && this.canInvite()));
    this.say(person.hello ? person.hello : person.friend ? pick(FRIEND_HI) : this.police.wanted ? `Eh! The police are looking for you! ${'★'.repeat(this.police.wanted)}... I didn't see anything, OK?` : pick(HELLO));
  }
  close() {
    if (!this.open) return;
    this.open = false; this.el.classList.add('hide');
    if (this.person) { const p = this.person; setTimeout(() => { p.talk = false; }, 600); }
    this.person = null;
  }
  line(who, text) {
    const d = document.createElement('div'); d.className = 'cl ' + who; d.textContent = text;
    this.log.appendChild(d); this.log.scrollTop = this.log.scrollHeight;
  }
  say(t) { this.line('them', t); }
  ask(kind, text) {
    if (!this.open) return;
    this.line('me', text);
    if (this.onBizTalk) { const a = this.onBizTalk(this.person, kind, text); if (a) { setTimeout(() => this.say(a), 350); return; } }
    if (this.person.wantsJob && this.onAsk && kind !== 'bye') { const a = this.onAsk(this.person); setTimeout(() => this.say(a), 350); return; } // she wants a job: whatever you say
    let r;
    if (kind === 'hi') r = pick(HELLO);
    else if (kind === 'go') {
      const left = this.landmarks().filter((l) => !this.found.has(l.id));
      const l = left.length ? pick(left) : pick(this.landmarks());
      r = `${l.i} Go and see ${l.n}! ${l.d} I put it on your map.`;
      this.setGPS(l);
    } else if (kind === 'tip') r = pick(TIPS);
    else if (kind === 'city') r = pick(FACTS);
    else if (kind === 'job') r = this.onInvite ? this.onInvite(this.person) : 'Work? Maybe one day!';
    else if (kind === 'num') r = this.onNumber ? this.onNumber(this.person) : 'Sorry, I have no phone!';
    else if (kind === 'bye') { this.say(pick(BYE)); setTimeout(() => this.close(), 900); return; }
    else r = this.reply(text);
    setTimeout(() => this.say(r), 350);
  }
  // free text: a few things people understand
  reply(t) {
    const s = t.toLowerCase();
    const has = (...w) => w.some((x) => s.includes(x));
    if (has('hello', 'hi', 'yia', 'hey', 'kalimera')) return pick(HELLO);
    if (this.person.wantsJob && this.onAsk) return this.onAsk(this.person);
    if (has('work for me', 'job for you', 'hire')) return this.onInvite ? this.onInvite(this.person) : 'Work? Maybe one day!';
    if (has('number', 'phone')) return this.onNumber ? this.onNumber(this.person) : 'Sorry, I have no phone!';
    if (has('name')) return `My name is ${this.person.name}. Born and raised in Limassol!`;
    if (has('bank', 'money', 'rob', 'steal')) return 'Money? Work a taxi shift or deliver souvlaki. Robbing banks... the police wait right outside, you know.';
    if (has('police', 'cop')) return 'The police here are quick. If they chase you, break their line of sight and get far away.';
    if (has('food', 'eat', 'hungry', 'souvlaki', 'halloumi')) return 'Souvlaki in pitta with salad and tahini, or halloumi. The old town near the Agora is the best.';
    if (has('beach', 'sea', 'swim')) return 'Dasoudi beach has sand and pine trees. The water is warm almost all year.';
    if (has('castle', 'old town', 'history')) return 'The castle is in the old town by the Old Port. It is 700 years old, maybe more!';
    if (has('job', 'work', 'taxi')) return 'Look for the glowing markers: taxi at the Old Port, souvlaki in the old town, the race on the Molos.';
    if (has('weather', 'hot', 'sun')) return 'Sun 300 days a year! In August it is very hot, 35 degrees or more.';
    if (has('where', 'go', 'visit')) { this.ask('go', ''); return 'Here, I will show you.'; }
    if (has('bye', 'see you', 'thanks', 'thank')) { setTimeout(() => this.close(), 1200); return pick(BYE); }
    return pick(['Ah, I don\'t know about that. Ask me about the city!', 'Hmm? Sorry, my English... Ask me where to go!', 'Ha! Good one. Anything else?', 'I am not sure. Try the old town, everybody knows everything there.']);
  }
}
