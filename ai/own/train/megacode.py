# MEGAcode lessons for Amboola 1.3 and 1.5: turning a game request into a build plan.
#
# With MEGAcode, the model answers a game request with one sentence and a ```plan
# block. The app's game kit (ai/own/kit.js) turns the plan into a complete game.
# This file makes the training conversations: thousands of ways to ask for each of
# the kit's games, follow-ups that change the plan ("make it faster"), and honest
# answers for things the kit can't build. GAMES must match the kit exactly.

import random

COLORS = ['red', 'blue', 'green', 'yellow', 'orange', 'purple', 'pink', 'white', 'black', 'gold', 'silver', 'cyan']

# For each game: ways to name it, player characters, themes, enemy words, extras,
# defaults, and words for titles.
GAMES = {
    'racing': dict(
        nouns=['racing game', 'car game', 'race game', 'driving game', 'car racing game', 'racing game with cars', '3d car game',
               '3d racing game', 'street racing game', 'car race game', 'highway racing game', 'racer', 'road racing game', 'traffic racer',
               'race car game', 'drift racing game', 'game where you drive a car', 'game where you race cars'],
        players=['sports car', 'race car', 'car', 'truck', 'monster truck', 'police car', 'kart', 'motorbike', 'supercar', 'taxi'],
        player='sports car', color='red',
        themes=['day', 'night', 'desert', 'snow', 'city', 'neon', 'forest', 'beach', 'retro'], theme='day',
        foes='cars', enemies=6, extras=['coins', 'nitro', 'shield', 'lives', 'timer', 'police'], default_extras=['coins', 'nitro'],
        words=['Racer', 'Rush', 'Drive', 'Speed', 'Turbo', 'Highway', 'Rally', 'Velocity', 'Drift'],
    ),
    'platformer': dict(
        nouns=['platformer', 'platform game', 'jump and run game', 'platformer game', 'mario style game', 'jumping game', 'side scroller',
               '2d platformer', 'game where you jump on platforms', 'adventure platformer', 'game where i jump and collect coins'],
        players=['hero', 'ninja', 'robot', 'cat', 'knight', 'fox', 'dino', 'frog', 'astronaut', 'slime'],
        player='hero', color='red',
        themes=['day', 'night', 'jungle', 'snow', 'lava', 'candy', 'space', 'castle', 'forest', 'retro'], theme='day',
        foes='enemies', enemies=4, extras=['coins', 'double jump', 'lives', 'boss', 'powerups', 'levels', 'timer'], default_extras=['coins', 'lives'],
        words=['Quest', 'Jump', 'Leap', 'Adventure', 'Hop', 'Heroes', 'Legends', 'Run'],
    ),
    'shooter': dict(
        nouns=['space shooter', 'shooting game', 'space game', 'alien shooter', 'shoot em up', 'spaceship game', 'galaxy shooter',
               'space invaders style game', 'game where you shoot aliens', 'spaceship shooting game', 'arcade shooter'],
        players=['spaceship', 'jet', 'ufo', 'rocket', 'fighter', 'starship'],
        player='spaceship', color='cyan',
        themes=['space', 'night', 'neon', 'retro', 'ocean', 'lava'], theme='space',
        foes='aliens', enemies=8, extras=['powerups', 'boss', 'shield', 'lasers', 'bombs', 'lives', 'levels'], default_extras=['powerups', 'lives'],
        words=['Blaster', 'Invaders', 'Galaxy', 'Star', 'Strike', 'Defender', 'Nova', 'Storm'],
    ),
    'snake': dict(
        nouns=['snake game', 'snake', 'classic snake game', 'snake game like on old phones', 'worm game', 'game where a snake eats apples'],
        players=['snake', 'worm', 'dragon', 'train'],
        player='snake', color='green',
        themes=['day', 'night', 'neon', 'retro', 'jungle', 'candy', 'space'], theme='neon',
        foes='walls', enemies=0, extras=['walls', 'golden apples', 'lives', 'speed up'], default_extras=['golden apples', 'speed up'],
        words=['Snake', 'Serpent', 'Slither', 'Viper', 'Coil'],
    ),
    'breakout': dict(
        nouns=['breakout game', 'brick breaker', 'brick breaker game', 'arkanoid style game', 'block breaker', 'game where a ball breaks bricks',
               'bricks game'],
        players=['paddle'],
        player='paddle', color='blue',
        themes=['neon', 'space', 'candy', 'retro', 'ocean', 'night'], theme='neon',
        foes='bricks', enemies=0, extras=['powerups', 'lives', 'levels', 'multiball', 'lasers'], default_extras=['powerups', 'lives', 'levels'],
        words=['Breaker', 'Smash', 'Bricks', 'Bounce', 'Blast'],
    ),
    'flappy': dict(
        nouns=['flappy bird game', 'flappy game', 'tap to fly game', 'flying game', 'flappy style game', 'game where a bird flies through pipes',
               'flappy bird'],
        players=['bird', 'bat', 'plane', 'dragon', 'bee', 'rocket', 'ghost'],
        player='bird', color='yellow',
        themes=['day', 'night', 'city', 'space', 'candy', 'ocean', 'forest'], theme='day',
        foes='pipes', enemies=0, extras=['coins', 'shield', 'lives'], default_extras=['coins'],
        words=['Flap', 'Wings', 'Sky', 'Flyer', 'Glide', 'Soar'],
    ),
    'pong': dict(
        nouns=['pong', 'pong game', 'ping pong game', 'table tennis game', 'paddle game', 'air hockey game', 'classic pong'],
        players=['paddle'],
        player='paddle', color='white',
        themes=['neon', 'retro', 'night', 'space', 'ocean'], theme='retro',
        foes='computer', enemies=0, extras=['powerups', 'two players'], default_extras=[],
        words=['Pong', 'Rally', 'Paddle', 'Volley', 'Bounce'],
    ),
    'runner': dict(
        nouns=['endless runner', 'running game', 'runner game', 'subway surfers style game', 'dino runner game', 'temple run style game',
               'endless running game', 'game where you run and jump over things', 'dino game like in chrome'],
        players=['runner', 'dino', 'ninja', 'robot', 'cat', 'dog', 'knight'],
        player='runner', color='orange',
        themes=['day', 'night', 'desert', 'city', 'jungle', 'snow', 'lava'], theme='desert',
        foes='obstacles', enemies=5, extras=['coins', 'double jump', 'shield', 'magnet', 'lives'], default_extras=['coins'],
        words=['Dash', 'Run', 'Sprint', 'Escape', 'Rush', 'Runner'],
    ),
    'maze': dict(
        nouns=['maze game', 'labyrinth game', 'pac man style game', 'dungeon game', 'maze', 'game where you escape a maze', 'maze with ghosts'],
        players=['hero', 'mouse', 'robot', 'knight', 'ghost'],
        player='hero', color='yellow',
        themes=['dungeon', 'neon', 'forest', 'space', 'candy', 'retro'], theme='dungeon',
        foes='ghosts', enemies=3, extras=['keys', 'coins', 'timer', 'levels', 'lives'], default_extras=['coins', 'levels'],
        words=['Maze', 'Labyrinth', 'Escape', 'Dungeon', 'Maze Runner'],
    ),
    'memory': dict(
        nouns=['memory game', 'card matching game', 'matching game', 'memory card game', 'find the pairs game', 'concentration game'],
        players=['cards'],
        player='cards', color='purple',
        themes=['animals', 'space', 'food', 'sports', 'emoji', 'neon'], theme='animals',
        foes='cards', enemies=0, extras=['timer', 'levels'], default_extras=['timer'],
        words=['Memory', 'Match', 'Pairs', 'Flip', 'Recall'],
    ),
}

THEME_WORDS = {
    'day': ['on a sunny day', 'in the daytime', 'with a blue sky'], 'night': ['at night', 'at nighttime', 'in the dark'],
    'desert': ['in the desert', 'in a desert', 'in hot sand dunes'], 'snow': ['in the snow', 'in winter', 'on snowy roads', 'with snow'],
    'city': ['in a city', 'in the city', 'in a big city'], 'neon': ['with neon lights', 'in neon colors', 'neon style', 'in a neon world'],
    'forest': ['in a forest', 'in the woods'], 'beach': ['on a beach', 'by the sea'], 'retro': ['retro style', 'in pixel art style', 'like an old arcade game', '8 bit style'],
    'jungle': ['in the jungle', 'in a jungle'], 'lava': ['with lava', 'in a volcano', 'in a lava world'], 'candy': ['in a candy world', 'with candy', 'made of sweets'],
    'space': ['in space', 'in outer space', 'with stars'], 'castle': ['in a castle', 'in a castle with towers'], 'ocean': ['under the sea', 'in the ocean', 'underwater'],
    'dungeon': ['in a dungeon', 'in a dark dungeon'], 'animals': ['with animals', 'with animal cards'], 'food': ['with food', 'with food cards'],
    'sports': ['with sports', 'with sports balls'], 'emoji': ['with emoji', 'with emojis'],
}
THEME_TITLE = {
    'day': ['Sunny', 'Sky', 'Bright'], 'night': ['Midnight', 'Night', 'Moonlight'], 'desert': ['Desert', 'Dune', 'Sahara'], 'snow': ['Frost', 'Snow', 'Arctic', 'Winter'],
    'city': ['City', 'Downtown', 'Metro'], 'neon': ['Neon', 'Electric', 'Glow'], 'forest': ['Forest', 'Timber', 'Wild'], 'beach': ['Beach', 'Coast', 'Sunset'],
    'retro': ['Retro', 'Pixel', 'Arcade'], 'jungle': ['Jungle', 'Wild', 'Tropic'], 'lava': ['Lava', 'Inferno', 'Volcano'], 'candy': ['Candy', 'Sugar', 'Sweet'],
    'space': ['Cosmic', 'Galaxy', 'Star', 'Orbit'], 'castle': ['Castle', 'Kingdom', 'Royal'], 'ocean': ['Ocean', 'Deep Sea', 'Coral'],
    'dungeon': ['Dungeon', 'Crypt', 'Shadow'], 'animals': ['Zoo', 'Animal', 'Safari'], 'food': ['Snack', 'Yummy', 'Food'], 'sports': ['Sports', 'Champion', 'Stadium'],
    'emoji': ['Emoji', 'Smiley', 'Happy'],
}
SPEED_WORDS = {'slow': ['slow', 'very slow', 'not too fast', 'relaxed'], 'fast': ['fast', 'super fast', 'really fast', 'very fast', 'high speed', 'quick']}
DIFF_WORDS = {'easy': ['easy', 'very easy', 'simple', 'easy', 'super easy'], 'hard': ['hard', 'very hard', 'really hard', 'difficult', 'super hard', 'challenging', 'impossible']}
DIFF_AFTER = {'easy': ['for kids', 'for little kids', 'for beginners', 'for my little brother'], 'hard': ['for pros', 'for experts', 'that is really hard']}
EXTRA_SAY = {'coins': 'coins to collect', 'nitro': 'nitro boosts', 'shield': 'a shield', 'lives': 'lives', 'timer': 'a timer', 'police': 'police',
             'double jump': 'a double jump', 'boss': 'a boss', 'powerups': 'power-ups', 'levels': 'levels', 'lasers': 'lasers', 'bombs': 'bombs',
             'walls': 'walls', 'golden apples': 'golden apples', 'speed up': 'speed that goes up', 'multiball': 'multiball', 'two players': 'a two-player mode',
             'magnet': 'a coin magnet', 'keys': 'keys'}
KIT_GAMES = ['racing game', 'platformer', 'space shooter', 'snake game', 'brick breaker', 'flappy game', 'pong game', 'endless runner', 'maze game', 'memory game']
EXTRA_WORDS = {
    'coins': ['coins', 'coins to collect', 'gold coins', 'money to collect'], 'nitro': ['nitro', 'a nitro boost', 'turbo boost', 'boost'],
    'shield': ['a shield', 'shields', 'a shield power up'], 'lives': ['lives', 'three lives', 'hearts'], 'timer': ['a timer', 'a countdown', 'a time limit'],
    'police': ['police', 'police cars', 'cops chasing me', 'a police chase'], 'double jump': ['double jump', 'a double jump'],
    'boss': ['a boss', 'a boss fight', 'a big boss at the end', 'boss battles'], 'powerups': ['power ups', 'powerups', 'power-ups'],
    'levels': ['levels', 'many levels', 'different levels'], 'lasers': ['lasers', 'laser guns'], 'bombs': ['bombs', 'a bomb'],
    'walls': ['walls', 'walls to avoid'], 'golden apples': ['golden apples', 'bonus food'], 'speed up': ['speed that goes up', 'it gets faster'],
    'multiball': ['multiball', 'many balls', 'extra balls'], 'two players': ['two players', '2 players', 'a friend mode'],
    'magnet': ['a magnet', 'a coin magnet'], 'keys': ['keys', 'keys and doors'],
}
VERBS = ['make', 'make me', 'build', 'build me', 'create', 'code', 'code me', 'write', 'program', 'design', 'give me', 'can you make', 'can you build',
         'could you make', 'i want', 'i want you to make', 'please make', 'pls make', 'plz make', 'make a', 'lets make', 'help me make', 'can u make',
         'yo make', 'i need', 'generate', 'can you code', 'make for me']
ENDS = ['', '', '', '', '!', '.', ' please', ' pls', ' plz', ' for me', ' that i can play', ' i can play here', ' with good graphics', ' thats really fun',
        ' that looks professional', ' with cool effects', ' with sound', ' that works on my phone', '!!', ' please thanks']
TYPOS = [('racing', 'raceing'), ('game', 'gaem'), ('platformer', 'platfomer'), ('please', 'plese'), ('really', 'realy'), ('with', 'wit'),
         ('shooter', 'shoter'), ('enemies', 'enemys'), ('make', 'mak'), ('snake', 'snak'), ('coins', 'coin')]


def article(phrase):
    return 'an' if phrase[0] in 'aeiou' else 'a'


def title_for(rng, game, theme, player):
    g = GAMES[game]
    w = rng.choice(g['words'])
    t = rng.choice(THEME_TITLE.get(theme, ['Super']))
    forms = [f'{t} {w}', f'{w} {t}' if rng.random() < 0.2 else f'{t} {w}', f'Super {w}', f'{w} Mania', f'{t} {player.title()} {w}' if game != 'memory' else f'{t} {w}',
             f'{w} Legends', f'Mega {w}', f'{w} X', f'{t} {w}', f'{t} {w} 2' if rng.random() < 0.3 else f'Ultimate {w}']
    return rng.choice(forms).replace('  ', ' ').strip()


def make_plan(rng, game, spec):
    g = GAMES[game]
    extras = spec.get('extras')
    if extras is None:
        extras = list(g['default_extras'])
    plan = {
        'game': game,
        'title': spec.get('title') or title_for(rng, game, spec.get('theme', g['theme']), spec.get('player', g['player'])),
        'player': spec.get('player', g['player']),
        'color': spec.get('color', g['color']),
        'theme': spec.get('theme', g['theme']),
        'speed': spec.get('speed', 'normal'),
        'difficulty': spec.get('difficulty', 'normal'),
        'enemies': spec.get('enemies', g['enemies']),
        'extras': extras,
    }
    if 'lives' in spec:
        plan['lives'] = spec['lives']
    return plan


def plan_text(plan):
    lines = [f"game: {plan['game']}", f"title: {plan['title']}", f"player: {plan['player']}", f"color: {plan['color']}", f"theme: {plan['theme']}",
             f"speed: {plan['speed']}", f"difficulty: {plan['difficulty']}", f"enemies: {plan['enemies']}",
             f"extras: {', '.join(plan['extras']) if plan['extras'] else 'none'}"]
    if 'lives' in plan:
        lines.append(f"lives: {plan['lives']}")
    return '```plan\n' + '\n'.join(lines) + '\n```'


def describe(plan):
    g = plan['game']
    noun = {'racing': 'racing game', 'platformer': 'platformer', 'shooter': 'space shooter', 'snake': 'snake game', 'breakout': 'brick breaker',
            'flappy': 'flying game', 'pong': 'pong game', 'runner': 'endless runner', 'maze': 'maze game', 'memory': 'memory game'}[g]
    bits = []
    if plan['player'] not in ('paddle', 'cards'):
        bits.append(f"{article(plan['color'])} {plan['color']} {plan['player']}")
    elif plan['player'] == 'paddle':
        bits.append(f"{article(plan['color'])} {plan['color']} paddle")
    theme = rng_theme_phrase(plan['theme'])
    s = f"a {noun}" if noun[0] not in 'aeiou' else f"an {noun}"
    if bits:
        s += f" with {bits[0]}"
    if theme:
        s += f" {theme}"
    if plan['extras']:
        ex = [EXTRA_SAY.get(e, e) for e in plan['extras'][:3]]
        s += ', with ' + (ex[0] if len(ex) == 1 else ', '.join(ex[:-1]) + ' and ' + ex[-1])
    return s


def rng_theme_phrase(theme):
    return {'day': '', 'night': 'at night', 'desert': 'in the desert', 'snow': 'in the snow', 'city': 'in the city', 'neon': 'in a neon world',
            'forest': 'in the forest', 'beach': 'by the beach', 'retro': 'in retro arcade style', 'jungle': 'in the jungle', 'lava': 'in a lava world',
            'candy': 'in a candy world', 'space': 'in space', 'castle': 'in a castle', 'ocean': 'under the sea', 'dungeon': 'in a dungeon',
            'animals': 'with animal cards', 'food': 'with food cards', 'sports': 'with sports cards', 'emoji': 'with emoji cards'}.get(theme, '')


INTROS = [
    "Here's **{title}**, {desc}!",
    "Here's your game: **{title}**, {desc}.",
    "Done! I built **{title}**, {desc}.",
    "Let's go! Here's **{title}**, {desc}.",
    "I made you **{title}**: {desc}.",
    "Here you go{name}! **{title}** is {desc}.",
]


def random_request(rng, game):
    """A request for this game with some attributes, and the spec it asks for."""
    g = GAMES[game]
    spec = {}
    parts = []
    noun = rng.choice(g['nouns'])
    adj = []
    if rng.random() < 0.3:
        spec['difficulty'] = rng.choice(['easy', 'hard'])
        if rng.random() < 0.7:
            adj.append(rng.choice(DIFF_WORDS[spec['difficulty']]))
        else:
            parts.append(rng.choice(DIFF_AFTER[spec['difficulty']]))
    if rng.random() < 0.3:
        spec['speed'] = rng.choice(['slow', 'fast', 'fast'])
        adj.append(rng.choice(SPEED_WORDS[spec['speed']]))
    # the player and its color
    if g['player'] not in ('cards',) and rng.random() < 0.6:
        if rng.random() < 0.75:
            spec['color'] = rng.choice(COLORS)
        if g['player'] != 'paddle' and rng.random() < 0.7:
            spec['player'] = rng.choice(g['players'])
        who = spec.get('player', g['player'])
        color = spec.get('color')
        phrase = f"{color + ' ' if color else ''}{who}"
        parts.append(rng.choice([f'with {article(phrase)} {phrase}', f'where i am {article(phrase)} {phrase}', f'with {article(phrase)} {phrase}',
                                 f'where you play as {article(phrase)} {phrase}', f'{article(phrase)} {phrase}']))
    if rng.random() < 0.45:
        spec['theme'] = rng.choice(g['themes'])
        parts.append(rng.choice(THEME_WORDS.get(spec['theme'], [''])))
    if g['enemies'] and rng.random() < 0.3:
        r = rng.random()
        if r < 0.4:
            n = rng.choice([1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20])
            spec['enemies'] = n
            parts.append(f"with {n} {g['foes']}")
        elif r < 0.8:
            spec['enemies'] = min(30, g['enemies'] * 2 + rng.choice([0, 2]))
            parts.append(rng.choice([f"with lots of {g['foes']}", f"with many {g['foes']}", f"with a lot of {g['foes']}", f"with tons of {g['foes']}"]))
        else:
            spec['enemies'] = max(1, g['enemies'] // 2)
            parts.append(rng.choice([f"with only a few {g['foes']}", f"with not many {g['foes']}", f"with few {g['foes']}"]))
    if rng.random() < 0.5:
        k = rng.choice([1, 1, 2, 2, 3])
        ex = rng.sample(g['extras'], min(k, len(g['extras'])))
        spec['extras'] = ex
        words = [rng.choice(EXTRA_WORDS[e]) for e in ex]
        joined = words[0] if len(words) == 1 else ', '.join(words[:-1]) + ' and ' + words[-1]
        parts.append(rng.choice([f'with {joined}', f'and {joined}', f'that has {joined}', f'add {joined}']))
    if rng.random() < 0.12:
        spec['lives'] = rng.choice([1, 2, 3, 5, 9])
        parts.append(f"with {spec['lives']} {'life' if spec['lives'] == 1 else 'lives'}")
        spec.setdefault('extras', list(g['default_extras']))
        if 'lives' not in spec['extras'] and 'lives' in g['extras']:
            spec['extras'] = spec['extras'] + ['lives']
    if rng.random() < 0.08:
        name = rng.choice(['Turbo Max', 'Space Cats', 'Lava Run', 'Mega Jump', 'Neon Snake', 'Star Hero', 'Rocket Rush', 'Dino Dash', 'Super Alex'])
        spec['title'] = name
        parts.append(rng.choice([f'called {name}', f'named {name}', f'and call it {name}']))
    rng.shuffle(parts)
    verb = rng.choice(VERBS)
    a = ' '.join(adj)
    head = f"{verb} {'' if verb.endswith(' a') else article((a or noun)) + ' '}{a + ' ' if a else ''}{noun}"
    text = (head + ' ' + ' '.join(p for p in parts if p)).strip() + rng.choice(ENDS)
    text = ' '.join(text.split())
    if rng.random() < 0.15:
        for a_, b_ in TYPOS:
            if a_ in text and rng.random() < 0.5:
                text = text.replace(a_, b_, 1)
    if rng.random() < 0.3:
        text = text[0].upper() + text[1:]
    return text, spec


FOLLOWUPS = [
    # (what they say, how the plan changes, what Amboola says)
    (['make it faster', 'faster please', 'make it go faster', 'speed it up', 'i want it faster', 'can it be faster'], lambda p, g, r: p.update(speed='fast'), 'I made it faster.'),
    (['make it slower', 'slower please', 'its too fast', 'too fast', 'slow it down'], lambda p, g, r: p.update(speed='slow'), 'I slowed it down.'),
    (['make it harder', 'its too easy', 'too easy', 'harder please', 'make it more difficult'], lambda p, g, r: p.update(difficulty='hard'), 'I made it harder.'),
    (['make it easier', 'its too hard', 'too hard', 'easier please', 'make it more easy'], lambda p, g, r: p.update(difficulty='easy'), 'I made it easier.'),
    (['add more enemies', 'more enemies', 'i want more enemies', 'add more cars', 'more aliens please', 'add more obstacles'], lambda p, g, r: p.update(enemies=min(30, max(2, p['enemies'] * 2))), 'I added more {foes}.'),
    (['less enemies', 'fewer enemies', 'remove some enemies', 'too many enemies'], lambda p, g, r: p.update(enemies=max(1, p['enemies'] // 2)), 'There are fewer {foes} now.'),
    (['make it at night', 'change it to night', 'night mode', 'make it dark'], lambda p, g, r: p.update(theme='night' if 'night' in g['themes'] else p['theme']), 'Now it plays at night.'),
    (['make it in space', 'put it in space', 'change the theme to space'], lambda p, g, r: p.update(theme='space' if 'space' in g['themes'] else p['theme']), 'Now it plays in space.'),
    (['make it neon', 'neon colors please', 'add neon lights'], lambda p, g, r: p.update(theme='neon' if 'neon' in g['themes'] else p['theme']), 'I gave it a neon look.'),
    (['make it snowy', 'add snow', 'make it winter'], lambda p, g, r: p.update(theme='snow' if 'snow' in g['themes'] else p['theme']), 'Now it has snow.'),
    (['add coins', 'i want coins', 'add coins to collect'], lambda p, g, r: p['extras'].append('coins') if 'coins' in g['extras'] and 'coins' not in p['extras'] else None, 'I added coins to collect.'),
    (['add a boss', 'i want a boss fight', 'add a boss at the end'], lambda p, g, r: p['extras'].append('boss') if 'boss' in g['extras'] and 'boss' not in p['extras'] else None, 'I added a boss.'),
    (['add power ups', 'add powerups', 'i want power ups'], lambda p, g, r: p['extras'].append('powerups') if 'powerups' in g['extras'] and 'powerups' not in p['extras'] else None, 'I added power-ups.'),
    (['add a shield', 'give me a shield'], lambda p, g, r: p['extras'].append('shield') if 'shield' in g['extras'] and 'shield' not in p['extras'] else None, 'I added a shield.'),
    (['add nitro', 'give me nitro', 'add a boost'], lambda p, g, r: p['extras'].append('nitro') if 'nitro' in g['extras'] and 'nitro' not in p['extras'] else None, 'I added nitro.'),
    (['remove the coins', 'no coins', 'take out the coins'], lambda p, g, r: p['extras'].remove('coins') if 'coins' in p['extras'] else None, 'I took out the coins.'),
    (['give me more lives', 'more lives please', 'i want 5 lives'], lambda p, g, r: p.update(lives=5), 'You have 5 lives now.'),
]


def color_followup(rng):
    c = rng.choice(COLORS)
    say = rng.choice([f'make it {c}', f'change the color to {c}', f'i want it {c}', f'can you make the player {c}', f'make the car {c}', f'{c} please'])
    return say, c


def examples(rng, n_new, n_follow, n_other):
    """Training conversations. Each: {'level': 'mega', 'mode': ..., 'turns': [(user, bot), ...]}."""
    out = []
    games = list(GAMES)
    for _ in range(n_new):
        game = rng.choice(games)
        req, spec = random_request(rng, game)
        plan = make_plan(rng, game, spec)
        intro = rng.choice(INTROS).format(title=plan['title'], desc=describe(plan), name='{name}')
        out.append({'level': 'mega', 'mode': rng.choice(['code', 'code', 'chat']), 'turns': [(req, intro + '\n\n' + plan_text(plan))], 'game': game})
    for _ in range(n_follow):
        game = rng.choice(games)
        req, spec = random_request(rng, game)
        plan = make_plan(rng, game, spec)
        g = GAMES[game]
        intro = rng.choice(INTROS).format(title=plan['title'], desc=describe(plan), name='{name}')
        turns = [(req, intro + '\n\n' + plan_text(plan))]
        for _ in range(rng.choice([1, 1, 2])):
            new = {**plan, 'extras': list(plan['extras'])}
            if rng.random() < 0.22:
                say, c = color_followup(rng)
                new['color'] = c
                done = f"Done! Now it's {c}."
            elif rng.random() < 0.1:
                name = rng.choice(['Turbo Max', 'Space Cats', 'Lava Run', 'Mega Jump', 'Star Hero', 'Rocket Rush', 'Night Fury', 'Super Speed'])
                say = rng.choice([f'call it {name}', f'change the name to {name}', f'rename it to {name}'])
                new['title'] = name
                done = f"Done! It's called **{name}** now."
            elif rng.random() < 0.08:
                other = rng.choice([x for x in games if x != game])
                go = GAMES[other]
                say = rng.choice([f'make it a {go["nouns"][0]} instead', f'i want a {go["nouns"][0]} now', f'change it to a {go["nouns"][0]}'])
                new = make_plan(rng, other, {'color': plan['color']} if go['player'] not in ('cards',) else {})
                done = f"Here's a {go['nouns'][0]} instead: **{new['title']}**."
            else:
                words, change, done = rng.choice(FOLLOWUPS)
                say = rng.choice(words)
                change(new, g, rng)
                done = done.format(foes=g['foes'])
            if new == plan:
                done = rng.choice(["That's already in your game, so I kept it the same.", "Your game already has that, so here it is again."])
            lead = '' if done.startswith(('Done', "That's", 'Your', "Here's")) else rng.choice(['Done! ', 'Okay! ', 'Sure! ', ''])
            turns.append((say, f"{lead}{done}\n\n{plan_text(new)}"))
            plan = new
        out.append({'level': 'mega', 'mode': rng.choice(['code', 'code', 'chat']), 'turns': turns})
    # Things MEGAcode on 1.3 and 1.5 can't build: say so, honestly.
    OTHER = ['make a calculator app', 'build me a website for my bakery', 'make a to do list app', 'create a weather app', 'make an app like instagram',
             'build a chat app', 'make a minecraft clone', 'make gta 6', 'make a 3d open world game like gta', 'code a discord bot', 'make a python program',
             'build an online multiplayer game', 'make a fortnite game', 'build a shop website', 'write an app for my phone', 'make a roblox game',
             'make me a calculator in python', 'create a login page', 'make a fps shooter game in 3d', 'make a game like minecraft']
    kit = ', '.join(KIT_GAMES[:-1]) + ' and ' + KIT_GAMES[-1]
    for _ in range(n_other):
        req = rng.choice(OTHER)
        ans = rng.choice([
            f"I can't build that one with my game kit yet. With MEGAcode, Amboola 1.3 and 1.5 build these games: {kit}. For other apps and bigger games, pick Amboola 4.4 with MEGAcode: it writes every line itself.",
            (lambda g: f"That's bigger than my game kit. I can build {article(g)} {g} right now, or you can pick Amboola 4.4 with MEGAcode for apps and big games like that.")(rng.choice(KIT_GAMES)),
        ])
        out.append({'level': 'mega', 'mode': 'code', 'turns': [(req, ans)]})
    return out


def not_mega(rng, n):
    """A game request without MEGAcode: explain how to switch it on."""
    out = []
    for _ in range(n):
        game = rng.choice(list(GAMES))
        req, _ = random_request(rng, game)
        level = rng.choice(['fast', 'medium', 'high'])
        short = rng.choice([
            "To build a whole game, switch on **MEGAcode**: connect GitHub with the apps button in the bottom-left corner, then double-click the model and pick MEGAcode. Then ask me again!",
            "I build whole games with **MEGAcode**. Connect GitHub (the apps button, bottom left), double-click the model and pick MEGAcode, then ask me again.",
        ])
        out.append({'level': level, 'mode': rng.choice(['code', 'chat']), 'turns': [(req, short)], 'game_lesson': game})
    return out
