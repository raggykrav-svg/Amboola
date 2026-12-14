# Builds the training conversations for Amboola 1.3 and 1.5, and Amboola's memory.
#
#   python build_data.py DATA_DIR OUT_DIR
#
# DATA_DIR holds the open datasets (see README.md: smoltalk0.parquet, everyday.parquet,
# tinystories-valid.txt, simplewiki.parquet). OUT_DIR gets:
#   examples.jsonl   one conversation per line, as segments (level, mode, memory, turns)
#   memory.json      Amboola's memory for the browser: articles, lessons, app facts
#
# Every conversation is written the way the app will ask the model (ai/own/prompt.js):
# a level (fast, medium, high, mega), a mode (chat, code), a memory block with what the
# app knows (the model's name, the person's name, the time, a sum) and what memory
# search found, then the turns.

import json
import math
import random
import re
import sys
import time
from collections import Counter, defaultdict
from datetime import datetime, timedelta

import numpy as np
import pyarrow.parquet as pq

import megacode
import retrieval
from lessons_code import LESSONS
from lessons_talk import APP, TALK

rng = random.Random(1305)
DATA, OUT = sys.argv[1], sys.argv[2]

NAMES = ('Alex Sam Mia Leo Emma Noah Liam Olivia Ava Lucas Sofia Ben Max Lily Zoe Ethan Aria Omar Yuki Raj Ana Luca Nina Kai Elena Jonas '
         'Amir Chloe Jack Ella Finn Maya Theo Isla Hugo Ivy Felix Ruby Oscar Lea Mateo Sara Daniel David Sophie Arjun Priya Chen Wei Hana Ali '
         'Fatima Tom Anna Luka Marko Petra Jan Eva Mila Adam Nora Elias Lena Victor Julia Ryan Grace Leon Clara Diego Lucia Kenji Aiko Musa '
         'Zara Igor Olga Tariq Layla Mason Harper Logan Aiden Emily Jayden Riley Charlie Rosa Pablo Marta Kofi Amara Sven Freya Dev Asha').split()
MODELS = ['Amboola 1.3', 'Amboola 1.5']
DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

# Answers by level, in words. The memory gives a bit more than the answer uses.
MEM_WORDS = {'fast': 60, 'medium': 130, 'high': 260, 'mega': 60}
ANS_WORDS = {'fast': 45, 'medium': 120, 'high': 250}


# ---------- Lessons written by hand ----------
def parse_qa(text):
    entries = []
    for block in text.strip().split('\n\n'):
        e = {'q': [], 'fast': [], 'medium': [], 'high': [], 'title': []}
        for line in block.strip().split('\n'):
            key, _, val = line.partition(':')
            key = key.strip()
            if key in e:
                if key == 'q':
                    e['q'] += [v.strip() for v in val.split('|') if v.strip()]
                else:
                    e[key].append(val.strip())
        if e['q']:
            entries.append(e)
    return entries


def parse_lessons(text):
    out = []
    for chunk in text.split('\n### ')[1:]:
        title, _, rest = chunk.partition('\n')
        lines = rest.strip('\n').split('\n')
        q = [v.strip() for v in lines[0][2:].split('|')] if lines[0].startswith('q:') else []
        body = '\n'.join(lines[1:] if q else lines)
        main, _, more = body.partition('\nmore:')
        out.append({'title': title.strip(), 'q': q, 'text': main.strip(), 'more': more.strip()})
    return out


TALK_E = parse_qa(TALK)
APP_E = parse_qa(APP)
LESSON_E = parse_lessons(LESSONS)


# ---------- Simple English Wikipedia ----------
SKIP_SECTIONS = re.compile(r'^(references|other websites|related pages|sources|notes|further reading|gallery|external links|bibliography|see also|footnotes|citations)\b', re.I)
BAD_TITLE = re.compile(r'^(List of|Lists of|Deaths in|Timeline of|Meanings of|\d|.*\(disambiguation\)|(January|February|March|April|May|June|July|August|September|October|November|December)( \d|$))')
SENT_SPLIT = re.compile(r'(?<=[.!?])\s+(?=[A-Z0-9"“(])')
# Holes where Wikipedia's templates (numbers with units, pronunciations) were taken out.
HOLE = re.compile(r'\b(is|was|are|were|of|than|about|around|over|under|approximately|nearly|almost|to|by|at|weigh|weighs|weighed|measures|measuring|covers|covering|reach|reaches|from|between|and|or|a|an|the|its|has|had|with)\s*[,.;:)]'
                  r'|\(\s*\)|\s—\s*[,.]|=|\{|\}|\||\[\[|\]\]|\bc\.\s*$')
EMPTY_PARENS = re.compile(r'\s*\((?:\s|,|;|:|or|and|-|–|/|\.)*\)')


def repair(s):
    s = EMPTY_PARENS.sub('', s)
    s = re.sub(r'\(\s*(?:or|;|,)\s*', '(', s)
    s = re.sub(r'\s+([,.;:!?])', r'\1', s)
    s = re.sub(r'([,;])(?=[,;.])', '', s)
    return re.sub(r'\s{2,}', ' ', s).strip()


def clean_article(text):
    text = re.sub(r'<ref[^>]*/>', '', text)
    text = re.sub(r'<ref[^>]*>.*?</ref>', '', text, flags=re.S)
    text = re.sub(r'<[^>]+>', '', text)
    paras = []
    total = 0
    for raw in text.split('\n'):
        line = raw.strip()
        if not line:
            continue
        words = line.split()
        if len(words) <= 6 and not re.search(r'[.!?:]$', line):  # a section heading
            if SKIP_SECTIONS.match(line):
                break
            continue
        sents = []
        for s in SENT_SPLIT.split(line):
            s = repair(s)
            if len(s.split()) < 3 or len(s) > 400 or HOLE.search(s) or not re.search(r'[.!?"”)]$', s):
                continue
            sents.append(s)
        if not sents:
            continue
        # One-sentence lines in a row become one paragraph.
        if paras and len(paras[-1]) <= 2 and len(sents) <= 2 and len(' '.join(paras[-1]).split()) < 45:
            paras[-1] += sents
        else:
            paras.append(sents)
        total += sum(len(x.split()) for x in sents)
        if total > 270:
            break
    return paras


def article_kind(first):
    f = first.lower()
    if re.search(r'\(born |\(\d{1,2} \w+ \d{3,4}|\(\w+ \d{1,2}, \d{3,4}|\b\d{3,4}\s*[–-]\s*\d{3,4}\)|\bwas an? (american|british|english|german|french|italian|russian|indian|japanese|canadian|australian|spanish|chinese|dutch|swedish|polish|greek|roman)\b|\b(is|was) an? .*(singer|actor|actress|writer|player|politician|painter|scientist|musician|rapper|footballer|author|poet|king|queen|emperor|president|composer|inventor)\b', f):
        return 'person'
    if re.search(r'\b(is|was) (a|the) (city|town|village|country|capital|state|province|river|mountain|island|lake|region|county|desert|ocean|sea|continent)\b', f):
        return 'place'
    return 'thing'


def load_wiki(talk_text):
    t0 = time.time()
    rows = pq.read_table(f'{DATA}/simplewiki.parquet', columns=['title', 'text']).to_pylist()
    rows = [r for r in rows if not BAD_TITLE.match(r['title']) and ':' not in r['title'] and len(r['text']) > 700]
    # How often each title is mentioned: in other articles and in what people ask.
    key = lambda t: re.sub(r'\s*\(.*\)$', '', t).lower()
    titles = {}
    for r in rows:
        titles.setdefault(key(r['title']), []).append(r)
    ngram = re.compile(r"[a-z0-9][a-z0-9'\-]*")
    def count(texts, weight, counter):
        for text in texts:
            words = ngram.findall(text.lower())
            seen = set()
            for n in (1, 2, 3):
                for i in range(len(words) - n + 1):
                    g = ' '.join(words[i:i + n])
                    if g in titles and g not in seen:
                        seen.add(g)
                        counter[g] += weight
    mentions = Counter()
    count((r['text'][:2500] for r in rows), 1, mentions)
    count(talk_text, 6, mentions)
    picked = []
    for k, rs in titles.items():
        if len(k) < 3 or mentions[k] < 4:
            continue
        # Several articles share a name ("Mercury (planet)", "Mercury (element)"): keep the plain one first.
        rs = sorted(rs, key=lambda r: (r['title'] != r['title'].split(' (')[0], -len(r['text'])))
        for r in rs[:2]:
            picked.append((mentions[k] * (1 if r is rs[0] else 0.5) * math.log(len(r['text'])), r))
    picked.sort(key=lambda x: -x[0])
    out = []
    for _, r in picked:
        paras = clean_article(r['text'])
        if not paras or sum(len(p) for p in paras[:2]) < 2 or len(' '.join(' '.join(p) for p in paras[:2]).split()) < 25:
            continue
        out.append({'title': r['title'], 'kind': 'article', 'paras': paras, 'sort': article_kind(paras[0][0])})
        if len(out) >= 13000:
            break
    print(f'wiki: {len(out)} articles in {time.time() - t0:.0f}s', flush=True)
    return out


# ---------- Memory ----------
def cut_sentences(paras, words):
    """Whole sentences, in order, up to about `words` words (at least one). Paragraphs kept."""
    out, n = [], 0
    for p in paras:
        cur = []
        for s in p:
            w = len(s.split())
            if n and n + w > words:
                break
            cur.append(s)
            n += w
        if cur:
            out.append(' '.join(cur))
        if len(cur) < len(p) or n >= words:
            break
    return '\n\n'.join(out)


def doc_text(doc, level):
    if doc['kind'] == 'article':
        return f"Article: {doc['title']}\n{cut_sentences(doc['paras'], MEM_WORDS[level])}"
    if doc['kind'] == 'lesson':
        body = doc['text'] + ('\n\n' + doc['more'] if level == 'high' and doc['more'] else '')
        return f"Lesson: {doc['title']}\n{body}"
    return f"Amboola: {doc['title']}\n{doc['text']}"


def now_text(dt):
    h = dt.hour % 12 or 12
    return f"{DAYS[dt.weekday()]}, {MONTHS[dt.month - 1]} {dt.day}, {dt.year}, {h}:{dt.minute:02d} {'AM' if dt.hour < 12 else 'PM'}"


def random_now():
    start = datetime(2026, 1, 1)
    return start + timedelta(minutes=rng.randrange(60 * 24 * 365 * 2))


class Ctx:
    """What the app knows when it asks: the model's name, the person, the time."""

    def __init__(self, person=None, model=None, now=None):
        self.model = model or rng.choice(MODELS)
        self.person = person if person is not None else (rng.choice(NAMES) if rng.random() < 0.85 else '')
        self.now = now or random_now()
        self.show_me = rng.random() < 0.9
        self.show_now = rng.random() < 0.75

    def lines(self, force_now=False, force_person=False):
        out = []
        if self.show_me:
            out.append(f'Me: {self.model}')
        if self.person and (force_person or True):
            out.append(f'Person: {self.person}')
        if self.show_now or force_now:
            out.append(f'Now: {now_text(self.now)}')
        return out

    def fill(self, text):
        n = self.person
        h = self.now.hour % 12 or 12
        return (text.replace('{name}', f' {n}' if n else '').replace('{Name}', n or 'friend').replace('{model}', self.model)
                .replace('{time}', f"{h}:{self.now.minute:02d} {'AM' if self.now.hour < 12 else 'PM'}")
                .replace('{day}', f"{DAYS[self.now.weekday()]}, {MONTHS[self.now.month - 1]} {self.now.day}, {self.now.year}")
                .replace('{year}', str(self.now.year)))


# ---------- Building one conversation ----------
INDEX = None
DOCS = None


def search(user_msgs, k=1, code=False):
    q = retrieval.query_for(user_msgs)
    return INDEX.fast_search(q, k, code)


def conversation(level, mode, turns, ctx, doc=None, extra_mem=None, src='', use_search=True, force_now=False):
    """turns: [(user, bot)]. doc: the memory document to show (else memory search decides)."""
    mem = ctx.lines(force_now=force_now)
    if extra_mem:
        mem += extra_mem
    users = [u for u, _ in turns]
    shown = None
    if doc is not None:
        shown = doc
    elif use_search:
        hits = search(users, 1, mode == 'code')
        if hits:
            shown = DOCS[hits[0][1]]
    if shown is not None:
        mem.append(doc_text(shown, level))
    seg = [['level', level], ['mode', mode]]
    if mem:
        seg.append(['mem', '\n'.join(mem)])
    for u, b in turns:
        seg.append(['user', u])
        seg.append(['bot', ctx.fill(b)])
    return {'seg': seg, 'src': src}


# ---------- Wiki questions ----------
def wiki_questions(doc):
    t = doc['title']
    name = re.sub(r'\s*\(.*\)$', '', t)
    low = name if doc['sort'] == 'person' or name.isupper() or (name[:1].isupper() and doc['sort'] == 'place') else name.lower()
    if doc['sort'] == 'person':
        qs = [f'who is {low}', f'who was {low}', f'tell me about {low}', f'who is {low}?', f'what did {low} do', f'what is {low} famous for',
              f'{low}', f'do you know {low}', f'info about {low}']
    elif doc['sort'] == 'place':
        qs = [f'where is {low}', f'tell me about {low}', f'what is {low}', f'what do you know about {low}', f'facts about {low}', f'{low}?', f'describe {low}']
    else:
        art = '' if low.endswith('s') or low[:1].isupper() or rng.random() < 0.5 else ('an ' if low[0] in 'aeiou' else 'a ')
        qs = [f'what is {art}{low}', f'what is {low}', f'tell me about {low}', f'explain {low}', f'what are {low}' if low.endswith('s') else f'what is {art}{low}?',
              f'{low}?', f'what do you know about {low}', f'can you explain {low}', f'teach me about {low}', f'i want to learn about {low}',
              f"what's {art}{low}", f'whats {low}', f'facts about {low}', f'how does {low} work' if rng.random() < 0.3 else f'describe {low}']
    q = rng.choice(qs)
    if rng.random() < 0.3:
        q = q[0].upper() + q[1:]
    if rng.random() < 0.3 and not q.endswith('?'):
        q += '?'
    return q


HIGH_INTRO = ["Here's what I know about {t}.", 'Sure! Here is a closer look at {t}.', "Great question! Let's explore {t}.", 'Here is the story of {t}.', "Let's learn about {t}!"]
HIGH_OUTRO = ['Want to know more about any part of this?', 'Do you want me to explain any part in more detail?', 'What else would you like to know?', '']
FOLLOW_MORE = ['tell me more', 'more please', 'tell me more about it', 'go on', 'and?', 'what else', 'interesting, tell me more', 'continue']


def wiki_examples(doc):
    out = []
    name = re.sub(r'\s*\(.*\)$', '', doc['title'])
    for level in ('fast', 'medium', 'high'):
        if rng.random() < (0.55 if level == 'high' else 0.8):
            ctx = Ctx()
            q = wiki_questions(doc)
            ans = cut_sentences(doc['paras'], ANS_WORDS[level])
            if level == 'fast' and rng.random() < 0.25:
                ans = ans.split('\n\n')[0]
            if level == 'high':
                intro = rng.choice(HIGH_INTRO).format(t=name) if rng.random() < 0.6 else ''
                outro = rng.choice(HIGH_OUTRO) if rng.random() < 0.5 else ''
                ans = '\n\n'.join(x for x in (intro, ans, outro) if x)
            ex = conversation(level, 'chat' if rng.random() < 0.9 else 'code', [(q, ans)], ctx, doc=doc, src='wiki')
            out.append(ex)
    # "tell me more": the next sentences of the article.
    if rng.random() < 0.12:
        first = cut_sentences(doc['paras'], 40)
        sents = [s for p in doc['paras'] for s in p]
        used = len(SENT_SPLIT.split(first.replace('\n\n', ' ')))
        rest = sents[used:]
        if len(rest) >= 2:
            more = ' '.join(rest[:4])
            ctx = Ctx()
            q = wiki_questions(doc)
            mem_doc = {'kind': 'article', 'title': doc['title'], 'paras': [rest[:5]]}
            out.append(conversation('medium', 'chat', [(q, first), (rng.choice(FOLLOW_MORE), more)], ctx, doc=mem_doc, src='wiki-more'))
    return out


# ---------- Hand-written talk and app facts ----------
NO_NAME = ["I don't know your name yet! What should I call you?", "You haven't told me your name yet. What should I call you?"]


def talk_answer(e, level):
    """One answer of a small-talk entry for a level, as the app's memory gives it
    (ai/own/memory.js talkAnswer)."""
    if level == 'high' and e['medium']:
        return rng.choice(e['medium']) + ('\n\n' + rng.choice(e['high']) if e['high'] else '')
    if level == 'medium' and e['medium']:
        return rng.choice(e['medium'])
    return rng.choice(e['fast'] or e['medium'])


def talk_examples(entries, reps, src):
    """Small talk. Most of the time the answer is in memory (the app finds it by the
    question's exact words) and the model learns to say it; the rest of the time it
    answers from what it learned, for questions asked in other words."""
    out = []
    for e in entries:
        for _ in range(reps):
            for q in e['q']:
                level = rng.choice(['fast', 'fast', 'medium', 'high']) if e['medium'] else 'fast'
                if rng.random() < 0.1:
                    level = 'mega'
                ans = talk_answer(e, level)
                ctx = Ctx()
                needs_now = any(x in ans for x in ('{time}', '{day}', '{year}'))
                if '{Name}' in ans and not ctx.person:
                    ans = rng.choice(NO_NAME)
                qq = q
                r = rng.random()
                if r < 0.25:
                    qq = qq[0].upper() + qq[1:]
                if rng.random() < 0.3:
                    qq += rng.choice(['?', '!', '!!', ' :)', '?'])
                mode = 'chat' if rng.random() < 0.8 else 'code'
                if rng.random() < 0.75:
                    out.append(conversation(level, mode, [(qq, ans)], ctx, extra_mem=[f'Say: {ctx.fill(ans)}'], src=src, use_search=False, force_now=needs_now))
                else:
                    out.append(conversation(level, mode, [(qq, ans)], ctx, src=src, force_now=needs_now))
    return out


def app_docs():
    docs = []
    for e in APP_E:
        text = ' '.join(e['medium'][:1]) + (' ' + e['high'][0] if e['high'] else '')
        docs.append({'kind': 'amboola', 'title': e['title'][0], 'text': text})
    return docs


# ---------- Coding lessons ----------
CODE_BLOCK = re.compile(r'```[\s\S]*?```')


def lesson_answer(lesson, level):
    if level == 'fast':
        text = lesson['text']
        prose = CODE_BLOCK.split(text)[0].strip()
        sents = SENT_SPLIT.split(prose.replace('\n', ' '))
        out, n = [], 0
        for s in sents:
            if n and n + len(s.split()) > 40:
                break
            out.append(s)
            n += len(s.split())
        ans = ' '.join(out)
        blocks = CODE_BLOCK.findall(text)
        if blocks and blocks[0].count('\n') <= 9:
            ans += '\n\n' + blocks[0]
        return ans
    if level == 'medium':
        return lesson['text']
    return lesson['text'] + ('\n\n' + lesson['more'] if lesson['more'] else '')


def lesson_examples(lesson_doc, reps):
    out = []
    for _ in range(reps):
        for q in lesson_doc['q']:
            level = rng.choice(['fast', 'medium', 'medium', 'high'])
            ans = lesson_answer(lesson_doc, level)
            if level == 'high' and rng.random() < 0.4:
                ans = rng.choice(["Sure! Let's go step by step.", "Great question! Here's how it works.", "Let's learn it!"]) + '\n\n' + ans
            qq = q
            if rng.random() < 0.25:
                qq = qq[0].upper() + qq[1:]
            if rng.random() < 0.3:
                qq += '?'
            ctx = Ctx()
            out.append(conversation(level, 'code' if rng.random() < 0.7 else 'chat', [(qq, ans)], ctx, doc=lesson_doc, src='lesson'))
    return out


# ---------- Math ----------
OPS = [('+', 'plus', lambda a, b: a + b), ('-', 'minus', lambda a, b: a - b), ('×', 'times', lambda a, b: a * b), ('÷', 'divided by', lambda a, b: a / b)]


def fmt_num(x):
    if abs(x - round(x)) < 1e-9:
        return f'{int(round(x)):,}'.replace(',', ',')
    return f'{x:,.4f}'.rstrip('0').rstrip('.')


def math_examples(n):
    out = []
    for _ in range(n):
        sym, word, f = rng.choice(OPS)
        a = rng.choice([rng.randint(0, 12), rng.randint(0, 100), rng.randint(10, 999), rng.randint(100, 99999)])
        b = rng.choice([rng.randint(1, 12), rng.randint(1, 100), rng.randint(2, 999)])
        if sym == '÷' and rng.random() < 0.7:
            a = a * b if a < 1000 else a
        res = f(a, b)
        typed = rng.choice([sym if sym != '×' else rng.choice(['*', 'x', '×']), word] if sym != '÷' else ['/', '÷', 'divided by'])
        expr = f'{a} {typed} {b}'
        q = rng.choice([f'what is {expr}', f"what's {expr}", f'{expr}', f'{expr}?', f'calculate {expr}', f'how much is {expr}', f'solve {expr}', f'{expr} =',
                        f'can you tell me what {expr} is', f'what does {expr} equal'])
        fact = f'Math: {a} {sym} {b} = {fmt_num(res)}'
        ans = rng.choice([f'{a} {sym} {b} = {fmt_num(res)}', f"That's {fmt_num(res)}.", f'{fmt_num(res)}!', f'The answer is {fmt_num(res)}.',
                          f'{a} {sym} {b} = **{fmt_num(res)}**'])
        level = rng.choice(['fast', 'fast', 'medium'])
        if level == 'medium':
            ans = ans + ' ' + rng.choice(['Want another one?', 'Math is fun!', 'Need help with more math?', ''])
        out.append(conversation(level, 'chat', [(q, ans.strip())], Ctx(), extra_mem=[fact], src='math', use_search=False))
    return out


# ---------- Open datasets ----------
IDENTITY = re.compile(r'\b(llama|meta ai|openai|chatgpt|gpt-[34]|claude|anthropic|qwen|mistral|gemini|bard|smollm|hugging ?face|as an ai language model|my training data|knowledge cutoff)\b', re.I)


def words(s):
    return len(s.split())


def level_for(n):
    if n <= 50:
        return 'fast'
    if n <= 180:
        return 'medium'
    if n <= 420:
        return 'high'
    return None


def smoltalk_examples(limit):
    rows = pq.read_table(f'{DATA}/smoltalk0.parquet').to_pylist()
    rng.shuffle(rows)
    by_level = defaultdict(list)
    for r in rows:
        msgs = r['messages']
        if any(m['role'] == 'system' for m in msgs):
            continue
        if r['source'] in ('smollm-rewrite-30k', 'smol-summarize-20k', 'smol-summarize-5k', 'longalign', 'explore-instruct-rewrite'):
            continue
        turns = []
        ok = True
        for i in range(0, len(msgs) - 1, 2):
            u, b = msgs[i], msgs[i + 1]
            if u['role'] != 'user' or b['role'] != 'assistant':
                ok = False
                break
            turns.append((u['content'].strip(), b['content'].strip()))
        if not ok or not turns:
            continue
        turns = turns[:3]
        text = ' '.join(u + ' ' + b for u, b in turns)
        if IDENTITY.search(text):
            continue
        # Keep the conversation short enough: drop early turns until it fits.
        while len(turns) > 1 and sum(words(u) + words(b) for u, b in turns) > 520:
            turns = turns[1:]
        if sum(words(u) + words(b) for u, b in turns) > 560 or words(turns[-1][0]) > 220:
            continue
        level = level_for(words(turns[-1][1]))
        if not level:
            continue
        code = r['source'] == 'self-oss-instruct' or '```' in text
        by_level[level].append((turns, 'code' if code else 'chat', r['source']))
    out = []
    for level, want in limit.items():
        for turns, mode, src in by_level[level][:want]:
            if rng.random() < 0.1:
                mode = 'code' if mode == 'chat' else 'chat'
            out.append(conversation(level, mode, turns, Ctx(), src='smoltalk-' + src))
    print('smoltalk available:', {k: len(v) for k, v in by_level.items()}, flush=True)
    return out


def everyday_examples():
    rows = pq.read_table(f'{DATA}/everyday.parquet').to_pylist()
    out = []
    for r in rows:
        msgs = [m for m in r['messages'] if m['role'] in ('user', 'assistant')]
        turns = [(msgs[i]['content'].strip(), msgs[i + 1]['content'].strip()) for i in range(0, len(msgs) - 1, 2)
                 if msgs[i]['role'] == 'user' and msgs[i + 1]['role'] == 'assistant']
        if not turns or IDENTITY.search(' '.join(u + b for u, b in turns)):
            continue
        for rep in range(2):
            out.append(conversation('fast' if rep == 0 else rng.choice(['fast', 'medium']), 'chat', turns, Ctx(), src='everyday'))
    return out


STORY_SUBJ = [
    re.compile(r'\b(an? (?:(?:little|big|small|old|young|happy|kind|brave|shy|curious|tiny|funny|sad|silly|clever|friendly|lonely|grumpy) )*[a-z]+) named ([A-Z][a-z]+)'),
    re.compile(r'\bthere (?:was|lived) (an? (?:(?:little|big|small|old|young|happy|kind|brave|shy|curious|tiny|funny|sad|silly|clever|friendly) )*[a-z]+)'),
]
STORY_ASK = ['Tell me a story about {s}.', 'Write a story about {s}', 'can you tell me a story about {s}', 'story about {s} please', 'I want a story about {s}',
             'Write a short story about {s}.', 'tell me a bedtime story about {s}', 'make up a story about {s}', 'write me a story about {s}', 'a story about {s}']
STORY_ANY = ['tell me a story', 'Tell me a story!', 'write me a story', 'tell me a bedtime story', 'can you tell me a story?', 'I want to hear a story', 'story time!',
             'make up a story', 'tell me a short story', 'write a story']


def story_examples(limit):
    text = open(f'{DATA}/tinystories-valid.txt', encoding='utf-8').read()
    stories = [s.strip() for s in text.split('<|endoftext|>') if s.strip()]
    rng.shuffle(stories)
    out = []
    for s in stories:
        if len(out) >= limit:
            break
        s = re.sub(r'[ \t]+', ' ', s).strip()
        s = re.sub(r'\n\s*\n+', '\n\n', s)
        n = words(s)
        level = 'fast' if n <= 95 else ('medium' if n <= 230 else ('high' if n <= 400 else None))
        if not level:
            continue
        first = s[:300]
        subj = None
        m = STORY_SUBJ[0].search(first)
        if m:
            subj = f'{m.group(1)} named {m.group(2)}'
        else:
            m = STORY_SUBJ[1].search(first)
            if m:
                subj = m.group(1)
        ask = rng.choice(STORY_ASK).format(s=subj) if subj and rng.random() < 0.8 else rng.choice(STORY_ANY)
        if level == 'high' and rng.random() < 0.5:
            ask = rng.choice(['Tell me a long story about {s}.', 'write a long story about {s}', 'a long bedtime story about {s} please']).format(s=subj or 'anything')
        if level == 'fast' and rng.random() < 0.4:
            ask = rng.choice(['tell me a very short story about {s}', 'a tiny story about {s}', 'short story about {s}']).format(s=subj or 'a cat')
        out.append(conversation(level, 'chat', [(ask, s)], Ctx(), src='story'))
    return out


# ---------- MEGAcode ----------
GAME_LESSON = {'racing': 'Making a racing game', 'platformer': 'Making a platformer', 'snake': 'Making a snake game'}


def mega_examples(n_new, n_follow, n_other, n_not):
    out = []
    lessons = {d['title']: d for d in LESSON_DOCS}
    for e in megacode.examples(rng, n_new, n_follow, n_other):
        # Half the time the memory shows the lesson about making that kind of game, as
        # it does for a game request without MEGAcode: the level decides the answer,
        # not the lesson.
        lesson = lessons.get(GAME_LESSON.get(e.get('game', ''), ''))
        doc = lesson if lesson is not None and rng.random() < 0.5 else None
        out.append(conversation(e['level'], e['mode'], e['turns'], Ctx(), doc=doc, src='mega'))
    for e in megacode.not_mega(rng, n_not):
        turns = e['turns']
        doc = lessons.get(GAME_LESSON.get(e['game_lesson'], 'The game loop'))
        if e['level'] != 'fast':
            u, b = turns[0]
            extra = doc['text'] if e['level'] == 'medium' else doc['text'] + ('\n\n' + doc['more'] if doc['more'] else '')
            turns = [(u, b + "\n\nMeanwhile, here's how it works:\n\n" + extra if e['level'] == 'high' else b + '\n\n' + CODE_BLOCK.split(doc['text'])[0].strip())]
        out.append(conversation(e['level'], e['mode'], turns, Ctx(), doc=doc, src='not-mega'))
    return out


# ---------- Fast memory search for building the data ----------
class FastIndex(retrieval.Index):
    def __init__(self, docs):
        super().__init__(docs)
        self.np_post = {}
        for t, ids in self.post.items():
            arr = np.array(ids, dtype=np.int32)
            tf = np.array([self.tf[i][t] for i in ids], dtype=np.float32)
            lens = np.array([self.len[i] for i in ids], dtype=np.float32)
            norm = tf * (retrieval.K1 + 1) / (tf + retrieval.K1 * (1 - retrieval.B + retrieval.B * lens / self.avg))
            self.np_post[t] = (arr, (norm * self.idf[t]).astype(np.float32))
        self.scores = np.zeros(len(docs), dtype=np.float32)
        self.cover = np.zeros(len(docs), dtype=np.float32)
        self.title_len = np.array([max(1, len(t)) for t in self.titles], dtype=np.float32)
        self.has_title = np.array([1.0 if t else 0.0 for t in self.titles], dtype=np.float32)
        self.lesson = np.array([d.get('kind') == 'lesson' for d in docs])
        self.plain_np = np.array(self.plain)
        self.title_post = {}
        for i, t in enumerate(self.titles):
            for w in t:
                self.title_post.setdefault(w, []).append(i)
        self.title_post = {w: np.array(v, dtype=np.int32) for w, v in self.title_post.items()}

    def fast_search(self, query, k=1, code=False):
        allq = list(dict.fromkeys(retrieval.terms(query)))
        q = [t for t in allq if t in self.np_post]
        if not q:
            return []
        touched = []
        for t in q:
            ids, w = self.np_post[t]
            self.scores[ids] += w
            touched.append(ids)
            if t in self.title_post:
                self.cover[self.title_post[t]] += 1
        ids = np.unique(np.concatenate(touched))
        cover = self.cover[ids] / self.title_len[ids] * self.has_title[ids]
        sc = self.scores[ids] * (retrieval.COVER_MIN + (1 - retrieval.COVER_MIN) * cover)
        if code:
            sc = np.where(self.lesson[ids], sc * retrieval.LESSON_BOOST, sc)
        sc = np.where(self.plain_np[ids], sc * retrieval.PLAIN_BOOST, sc)
        for t in q:
            if t in self.title_post:
                self.cover[self.title_post[t]] = 0
        best = sum(self.idf.get(t, 0.0) for t in allq) * (retrieval.K1 + 1)
        need = max(3.0, 0.45 * best)
        order = np.argsort(-sc)[:k]
        hits = [(float(sc[j]), int(ids[j])) for j in order if sc[j] >= need - 1e-6]
        self.scores[ids] = 0
        return hits


# ---------- Main ----------
if __name__ == '__main__':
    t0 = time.time()
    talk_text = [q for e in TALK_E + APP_E for q in e['q']] + [l['title'] for l in LESSON_E]
    smol_qs = [r['messages'][0]['content'][:300] for r in pq.read_table(f'{DATA}/smoltalk0.parquet').to_pylist()[:60000]]
    wiki = load_wiki(talk_text + smol_qs)
    LESSON_DOCS = [{'kind': 'lesson', 'title': l['title'], 'text': l['text'], 'more': l['more'], 'q': l['q']} for l in LESSON_E]
    APP_DOCS = app_docs()
    DOCS = LESSON_DOCS + APP_DOCS + wiki
    INDEX = FastIndex(DOCS)
    print(f'memory: {len(DOCS)} documents, index built at {time.time() - t0:.0f}s', flush=True)

    # A quick look at what memory search finds.
    for q in ['what is python in coding', 'what is a variable', 'where is france', 'who is taylor swift', 'what is a volcano', 'who was albert einstein', 'how do for loops work', 'what is megacode', 'tell me a joke', 'how are you',
              'make a racing game', 'what is python', 'where is paris', 'explain black holes', 'how do i connect github', 'what is the capital of france',
              'tell me a story about a dragon', 'how do i make a game in unity', 'what is my usage limit', 'why is the sky blue']:
        hits = INDEX.fast_search(q, 2, 'loop' in q or 'python' in q)
        slow = INDEX.search(q, 2, 'loop' in q or 'python' in q)
        assert [i for _, i in hits] == [i for _, i in slow], (q, hits, slow)
        print(f'  {q!r}: ' + ', '.join(f'{DOCS[i]["title"]} ({s:.1f})' for s, i in hits))

    ex = []
    for d in wiki:
        ex += wiki_examples(d)
    print('wiki examples', len(ex), flush=True)
    n = len(ex)
    # Who Amboola is, small talk and the app: short, so they're seen many times.
    ex += talk_examples(TALK_E, 40, 'talk')
    ex += talk_examples(APP_E, 30, 'app')
    print('talk + app examples', len(ex) - n, flush=True)
    n = len(ex)
    for d in LESSON_DOCS:
        ex += lesson_examples(d, 8)
    print('lesson examples', len(ex) - n, flush=True)
    n = len(ex)
    ex += math_examples(5000)
    ex += mega_examples(10000, 4000, 1200, 2500)
    print('math + mega examples', len(ex) - n, flush=True)
    n = len(ex)
    ex += everyday_examples()
    ex += story_examples(14000)
    print('everyday + story examples', len(ex) - n, flush=True)
    n = len(ex)
    ex += smoltalk_examples({'fast': 9000, 'medium': 22000, 'high': 10000})
    print('smoltalk examples', len(ex) - n, flush=True)

    rng.shuffle(ex)
    by = Counter(e['src'].split('-')[0] for e in ex)
    lv = Counter(e['seg'][0][1] for e in ex)
    print('examples', len(ex), dict(by), dict(lv), flush=True)
    with open(f'{OUT}/examples.jsonl', 'w', encoding='utf-8') as f:
        for e in ex:
            f.write(json.dumps(e, ensure_ascii=False) + '\n')

    # Memory for the browser: articles keep their sentences, so the app can cut them
    # exactly like the training data did.
    mem = []
    for d in DOCS:
        if d['kind'] == 'article':
            mem.append({'k': 'a', 't': d['title'], 'p': d['paras']})
        elif d['kind'] == 'lesson':
            mem.append({'k': 'l', 't': d['title'], 'x': d['text'], 'm': d['more'], 'q': d['q']})
        else:
            mem.append({'k': 'm', 't': d['title'], 'x': d['text']})
    # Small talk, found by its exact words (retrieval.talk_keys).
    keys = {}
    for e in TALK_E + APP_E:
        for q in e['q']:
            for k in retrieval.talk_keys(q)[:1]:
                assert keys.setdefault(k, e['q'][0]) == e['q'][0], f'{q!r} is in two small-talk entries'
        mem.append({'k': 't', 't': e['q'][0], 'q': e['q'], 'f': e['fast'], 'm': e['medium'], 'h': e['high']})
    with open(f'{OUT}/memory.json', 'w', encoding='utf-8') as f:
        json.dump(mem, f, ensure_ascii=False, separators=(',', ':'))
    print(f'done in {time.time() - t0:.0f}s', flush=True)
