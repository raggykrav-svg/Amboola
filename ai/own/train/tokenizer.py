# Amboola's tokenizer: byte-level BPE, trained from zero on the training conversations.
#
#   python tokenizer.py OUT_DIR            trains it on OUT_DIR/examples.jsonl
#
# Writes OUT_DIR/tokenizer.json (for training) and OUT_DIR/vocab.json (for the
# browser: the special tokens, every token's bytes and the merges, read by
# ai/own/tokenizer.js, which must split text exactly the same way).

import json
import random
import sys

from tokenizers import Tokenizer, decoders, models, pre_tokenizers, trainers

VOCAB = 4096
SPECIAL = ['<|pad|>', '<|bos|>', '<|end|>', '<|user|>', '<|bot|>', '<|mem|>',
           '<|fast|>', '<|medium|>', '<|high|>', '<|mega|>', '<|chat|>', '<|code|>']


def texts(path, every=1):
    with open(path, encoding='utf-8') as f:
        for n, line in enumerate(f):
            if n % every:
                continue
            for kind, text in json.loads(line)['seg']:
                if kind in ('mem', 'user', 'bot'):
                    yield text


def train(out):
    tok = Tokenizer(models.BPE())
    tok.pre_tokenizer = pre_tokenizers.ByteLevel(add_prefix_space=False, use_regex=True)
    tok.decoder = decoders.ByteLevel()
    trainer = trainers.BpeTrainer(vocab_size=VOCAB, min_frequency=3, special_tokens=SPECIAL,
                                  initial_alphabet=pre_tokenizers.ByteLevel.alphabet(), show_progress=False)
    tok.train_from_iterator(texts(f'{out}/examples.jsonl', every=2), trainer)
    tok.save(f'{out}/tokenizer.json')
    model = json.loads(tok.to_str())['model']
    vocab = model['vocab']
    tokens = [None] * len(vocab)
    for t, i in vocab.items():
        tokens[i] = t
    merges = [m if isinstance(m, str) else ' '.join(m) for m in model['merges']]
    with open(f'{out}/vocab.json', 'w', encoding='utf-8') as f:
        json.dump({'special': SPECIAL, 'tokens': tokens, 'merges': merges}, f, ensure_ascii=False, separators=(',', ':'))
    print(f'vocab {len(tokens)}, merges {len(merges)}')
    sample = [t for t in texts(f'{out}/examples.jsonl', every=97)]
    random.Random(1).shuffle(sample)
    chars = sum(len(t) for t in sample[:3000])
    n = sum(len(tok.encode(t).ids) for t in sample[:3000])
    print(f'{chars / n:.2f} characters per token')


if __name__ == '__main__':
    train(sys.argv[1])
