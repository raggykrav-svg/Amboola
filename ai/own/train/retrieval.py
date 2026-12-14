# Amboola's memory search (BM25), the same as ai/own/memory.js in the browser.
# The model is trained with exactly what this finds, so keep the two files in step:
# the same words, stopwords, endings, weights and threshold.

import math
import re

STOP = set('''
a an the is are was were be been being am to of and or in on at for with about from by as into than then so if but not no yes
what whats who whos whom where wheres when why how which whose do does did done doing can could would should will shall may might must
me my mine i im ive id you your yours youre u ur it its this that these those there here they them their we us our he him his she her
tell explain please pls plz give show know want like need let lets get got say said some any all very really just also more most much many
hi hey hello thanks thank ok okay oh well yeah kind sort thing things something anything stuff one ones way ways
'''.split())

WORD = re.compile(r"[^\W_]+", re.UNICODE)


# Words whose many-form isn't the one-form plus an ending.
IRREGULAR = {
    'children': 'child', 'mice': 'mouse', 'teeth': 'tooth', 'feet': 'foot', 'geese': 'goose', 'men': 'man', 'women': 'woman',
    'wolves': 'wolf', 'leaves': 'leaf', 'knives': 'knife', 'halves': 'half', 'shelves': 'shelf', 'thieves': 'thief', 'elves': 'elf',
}


def stem(w):
    """One form for a word and its plural: volcanoes, beaches, boxes and stories find volcano, beach, box and story."""
    if w in IRREGULAR:
        return IRREGULAR[w]
    if len(w) > 4 and w.endswith('ies'):
        return w[:-3] + 'y'
    if len(w) > 4 and w.endswith(('sses', 'xes', 'zzes', 'ches', 'shes')):
        return w[:-2]
    if len(w) > 5 and w.endswith('oes'):
        return w[:-2]
    if len(w) > 3 and w.endswith('s') and not w.endswith('ss') and not w.endswith('us') and not w.endswith('is'):
        return w[:-1]
    return w


def terms(text):
    out = []
    for w in WORD.findall(text.lower()):
        if len(w) < 2 or w in STOP:
            continue
        out.append(stem(w))
    return out


TITLE_WEIGHT = 3
BODY_WORDS = 120
K1 = 1.2
B = 0.75
# A document whose title is all in the question counts fully; one whose title isn't
# in the question at all counts 0.6. In Coding mode, lessons count 1.2 times.
COVER_MIN = 0.6
LESSON_BOOST = 1.2
PLAIN_BOOST = 1.03  # "Paris" before "Paris (Paris Hilton album)"


def main_title(title):
    """The title without its "(...)" part: "Unity (game engine)" -> "Unity"."""
    return re.sub(r'\s*\(.*\)\s*$', '', title)


def body(doc):
    """The text a document is found by: an article's sentences, or a lesson's questions and text."""
    if 'paras' in doc:
        return ' '.join(' '.join(p) for p in doc['paras'])
    if doc.get('q'):
        return ' '.join(doc['q']) + ' ' + doc['text']
    return doc['text']


class Index:
    """docs: list of {'title', 'paras' or 'text'}. Searches titles and the start of each text."""

    def __init__(self, docs):
        self.docs = docs
        self.tf = []
        self.len = []
        self.titles = []
        self.plain = []
        df = {}
        for d in docs:
            counts = {}
            for t in terms(d['title']):
                counts[t] = counts.get(t, 0) + TITLE_WEIGHT
            for t in terms(' '.join(body(d).split()[:BODY_WORDS])):
                counts[t] = counts.get(t, 0) + 1
            self.tf.append(counts)
            self.len.append(sum(counts.values()))
            self.titles.append(set(terms(main_title(d['title']))))
            self.plain.append(main_title(d['title']) == d['title'])
            for t in counts:
                df[t] = df.get(t, 0) + 1
        n = len(docs)
        self.avg = sum(self.len) / max(1, n)
        self.idf = {t: math.log(1 + (n - c + 0.5) / (c + 0.5)) for t, c in df.items()}
        self.post = {}
        for i, counts in enumerate(self.tf):
            for t in counts:
                self.post.setdefault(t, []).append(i)

    def search(self, query, k=3, code=False):
        """[(score, doc index)], best first, only matches that pass the threshold."""
        q = list(dict.fromkeys(terms(query)))
        if not q:
            return []
        scores = {}
        for t in q:
            idf = self.idf.get(t)
            if idf is None:
                continue
            for i in self.post[t]:
                tf = self.tf[i][t]
                norm = tf * (K1 + 1) / (tf + K1 * (1 - B + B * self.len[i] / self.avg))
                scores[i] = scores.get(i, 0.0) + idf * norm
        if not scores:
            return []
        qs = set(q)
        for i in scores:
            title = self.titles[i]
            cover = len(title & qs) / len(title) if title else 0.0
            scores[i] *= COVER_MIN + (1 - COVER_MIN) * cover
            if code and self.docs[i].get('kind') == 'lesson':
                scores[i] *= LESSON_BOOST
            if self.plain[i]:
                scores[i] *= PLAIN_BOOST
        # The most a document could score: every query word in it.
        best = sum(self.idf.get(t, 0.0) for t in q) * (K1 + 1)
        need = max(3.0, 0.45 * best)
        hits = sorted(((s, i) for i, s in scores.items() if s >= need), reverse=True)
        return hits[:k]


# Small talk ("how are you?", "what time is it?") is found by its words, not by search:
# most of its words are stopwords. The same keys as ai/own/memory.js talkKeys.
POLITE = {'please', 'pls', 'plz'}
LEAD = {'hey', 'hi', 'hello', 'yo', 'ok', 'okay', 'so', 'well', 'um', 'oh', 'and', 'but', 'also'}
ASKING = {'can', 'could', 'will', 'would'}
TRAIL = {'today', 'now', 'tonight', 'lol', 'haha', 'bro', 'buddy', 'dude', 'man', 'friend', 'mate', 'again'}
NOT = {'not', 'no', 'never', 'dont', 'cant', 'isnt', 'wont', 'didnt', 'doesnt', 'arent', 'wasnt', 'nothing', 'nobody'}
# "i am" and "i'm" are the same key ("im"), like "what is" and "what's".
JOIN = {'i am': 'im', 'you are': 'youre', 'it is': 'its', 'what is': 'whats', 'how is': 'hows', 'that is': 'thats',
        'do not': 'dont', 'does not': 'doesnt', 'is not': 'isnt', 'are not': 'arent', 'can not': 'cant', 'cannot': 'cant', 'i have': 'ive'}


def joined(words):
    out = []
    i = 0
    while i < len(words):
        two = JOIN.get(f'{words[i]} {words[i + 1]}') if i + 1 < len(words) else None
        if two:
            out.append(two)
            i += 2
        else:
            out.append(JOIN.get(words[i], words[i]))
            i += 1
    return out


def talk_keys(text):
    """The keys to try for a message, best first: the words as written (lowercase, no
    apostrophes, no please); then the core, without "amboola", greetings and "can you"
    in front, and "today" or "lol" at the end; then the core with one word left out,
    except when a "not" could flip what it means."""
    words = joined([w for w in WORD.findall(text.lower().replace("'", '').replace('\u2019', '')) if w not in POLITE])
    keys = [' '.join(words)]
    core = [w for w in words if w != 'amboola']
    while True:
        if len(core) > 1 and core[0] in LEAD:
            core = core[1:]
        elif len(core) > 2 and core[0] in ASKING and core[1] == 'you':
            core = core[2:]
        else:
            break
    while len(core) > 1 and core[-1] in TRAIL:
        core = core[:-1]
    keys.append(' '.join(core))
    if 3 <= len(core) <= 8 and not any(w in NOT for w in core):
        for i in range(len(core)):
            keys.append(' '.join(core[:i] + core[i + 1:]))
    return [k for k in dict.fromkeys(keys) if k]


def query_for(user_messages):
    """The words to look up: the person's last message, plus the one before it when the
    last one is short ("tell me more", "why?")."""
    last = user_messages[-1] if user_messages else ''
    if len(terms(last)) < 2 and len(user_messages) >= 2:
        return user_messages[-2] + ' ' + last
    return last
