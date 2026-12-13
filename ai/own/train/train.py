# Trains Amboola 1.3 or Amboola 1.5 from zero: random numbers at the start, then the
# training conversations again and again until the model writes good answers.
#
#   python train.py --size 1.5 --data CORPUS_DIR --out RUN_DIR --tokens 45e6
#
# CORPUS_DIR has examples.jsonl and tokenizer.json (build_data.py, tokenizer.py).
# RUN_DIR gets last.pt (to continue with --resume), log.jsonl (the losses) and,
# at the end, final.pt. export.py turns final.pt into the file the browser loads.
# Runs on a CPU; with bfloat16 (Intel AMX) it's about 3 times faster.

import argparse
import json
import math
import os
import random
import time

import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F
from tokenizers import Tokenizer

SIZES = {
    '1.3': dict(d=256, layers=6, heads=8, ctx=1024),
    '1.5': dict(d=384, layers=8, heads=8, ctx=1024),
}
SPECIAL = ['<|pad|>', '<|bos|>', '<|end|>', '<|user|>', '<|bot|>', '<|mem|>',
           '<|fast|>', '<|medium|>', '<|high|>', '<|mega|>', '<|chat|>', '<|code|>']
ID = {s.strip('<|>'): i for i, s in enumerate(SPECIAL)}
# How much each kind of target counts: the app's own tokens not at all, memory and
# the person's words a little (they teach language), Amboola's answers fully.
WEIGHT = np.array([0.0, 0.3, 1.0], dtype=np.float32)


class Block(nn.Module):
    def __init__(self, d, heads):
        super().__init__()
        self.heads = heads
        self.n1 = nn.RMSNorm(d, eps=1e-5)
        self.qkv = nn.Linear(d, 3 * d, bias=False)
        self.proj = nn.Linear(d, d, bias=False)
        self.n2 = nn.RMSNorm(d, eps=1e-5)
        self.up = nn.Linear(d, 4 * d, bias=False)
        self.down = nn.Linear(4 * d, d, bias=False)

    def forward(self, x):
        B, T, C = x.shape
        q, k, v = self.qkv(self.n1(x)).split(C, 2)
        q = q.view(B, T, self.heads, -1).transpose(1, 2)
        k = k.view(B, T, self.heads, -1).transpose(1, 2)
        v = v.view(B, T, self.heads, -1).transpose(1, 2)
        y = F.scaled_dot_product_attention(q, k, v, is_causal=True)
        x = x + self.proj(y.transpose(1, 2).reshape(B, T, C))
        return x + self.down(F.gelu(self.up(self.n2(x)), approximate='tanh'))


class GPT(nn.Module):
    def __init__(self, vocab, d, layers, heads, ctx):
        super().__init__()
        self.tok = nn.Embedding(vocab, d)
        self.pos = nn.Embedding(ctx, d)
        self.blocks = nn.ModuleList(Block(d, heads) for _ in range(layers))
        self.norm = nn.RMSNorm(d, eps=1e-5)
        for name, p in self.named_parameters():
            if p.dim() == 2:
                std = 0.02 / math.sqrt(2 * layers) if name.endswith(('proj.weight', 'down.weight')) else 0.02
                nn.init.normal_(p, 0.0, std)

    def forward(self, idx):
        x = self.tok(idx) + self.pos(torch.arange(idx.shape[1], device=idx.device))
        for b in self.blocks:
            x = b(x)
        return F.linear(self.norm(x), self.tok.weight)


def encode_all(path, tok, ctx):
    rows = [json.loads(line) for line in open(path, encoding='utf-8')]
    texts = [t for r in rows for k, t in r['seg'] if k in ('mem', 'user', 'bot')]
    enc = tok.encode_batch(texts, add_special_tokens=False)
    it = iter(enc)
    out, dropped = [], 0
    for r in rows:
        parts = []
        for kind, text in r['seg']:
            if kind == 'level':
                parts.append(([ID[text]], [0]))
            elif kind == 'mode':
                parts.append(([ID[text]], [0]))
            else:
                ids = next(it).ids
                if kind == 'bot':
                    parts.append(([ID['bot']] + ids + [ID['end']], [1] + [2] * (len(ids) + 1)))
                else:
                    parts.append(([ID[kind]] + ids + [ID['end']], [1] * (len(ids) + 2)))
        # Too long: drop the earliest turns (a user and a bot part) until it fits.
        head = [p for p, (k, _) in zip(parts, r['seg']) if k in ('level', 'mode', 'mem')]
        turns = [p for p, (k, _) in zip(parts, r['seg']) if k in ('user', 'bot')]
        while True:
            ids = [ID['bos']] + [t for p in head + turns for t in p[0]]
            kinds = [0] + [t for p in head + turns for t in p[1]]
            if len(ids) <= ctx + 1 or len(turns) <= 2:
                break
            turns = turns[2:]
        if len(ids) > ctx + 1:
            dropped += 1
            continue
        out.append((np.array(ids, dtype=np.int16), np.array(kinds, dtype=np.uint8), r['src']))
    return out, dropped


def make_batches(examples, budget, rng):
    """Groups examples of similar length so little room is wasted on padding."""
    order = sorted(range(len(examples)), key=lambda i: len(examples[i][0]) + rng.random() * 24)
    batches, cur, cur_len = [], [], 0
    for i in order:
        n = len(examples[i][0]) - 1
        t = max(cur_len, n)
        t = (t + 63) // 64 * 64
        if cur and t * (len(cur) + 1) > budget:
            batches.append(cur)
            cur, cur_len = [], 0
        cur.append(i)
        cur_len = max(cur_len, n)
    if cur:
        batches.append(cur)
    rng.shuffle(batches)
    return batches


def collate(examples, idx):
    T = max(len(examples[i][0]) for i in idx) - 1
    T = (T + 63) // 64 * 64
    x = np.zeros((len(idx), T), dtype=np.int64)
    y = np.zeros((len(idx), T), dtype=np.int64)
    w = np.zeros((len(idx), T), dtype=np.float32)
    for r, i in enumerate(idx):
        ids, kinds, _ = examples[i]
        n = len(ids) - 1
        x[r, :n] = ids[:-1]
        y[r, :n] = ids[1:]
        w[r, :n] = WEIGHT[kinds[1:]]
    return torch.from_numpy(x), torch.from_numpy(y), torch.from_numpy(w)


def loss_of(model, x, y, w):
    with torch.autocast('cpu', dtype=torch.bfloat16):
        logits = model(x)
    loss = F.cross_entropy(logits.float().view(-1, logits.shape[-1]), y.view(-1), reduction='none')
    return (loss * w.view(-1)).sum() / w.sum().clamp(min=1)


@torch.no_grad()
def evaluate(model, examples, batches):
    model.eval()
    tot, n = 0.0, 0.0
    by = {}
    for idx in batches:
        x, y, w = collate(examples, idx)
        w = (w >= 1.0).float()  # only Amboola's answers
        with torch.autocast('cpu', dtype=torch.bfloat16):
            logits = model(x)
        loss = F.cross_entropy(logits.float().view(-1, logits.shape[-1]), y.view(-1), reduction='none').view(w.shape) * w
        for r, i in enumerate(idx):
            src = examples[i][2].split('-')[0]
            a, b = by.get(src, (0.0, 0.0))
            by[src] = (a + loss[r].sum().item(), b + w[r].sum().item())
        tot += loss.sum().item()
        n += w.sum().item()
    model.train()
    return tot / max(1, n), {k: round(a / max(1, b), 3) for k, (a, b) in by.items()}


@torch.no_grad()
def sample(model, tok, level, mode, mem, user, ctx, max_new=120, temp=0.7, top_k=40):
    model.eval()
    ids = [ID['bos'], ID[level], ID[mode]]
    if mem:
        ids += [ID['mem']] + tok.encode(mem, add_special_tokens=False).ids + [ID['end']]
    ids += [ID['user']] + tok.encode(user, add_special_tokens=False).ids + [ID['end'], ID['bot']]
    out = []
    for _ in range(max_new):
        x = torch.tensor([ids[-ctx:]])
        logits = model(x)[0, -1].float() / temp
        v, i = torch.topk(logits, top_k)
        nxt = i[torch.multinomial(F.softmax(v, -1), 1)].item()
        if nxt == ID['end']:
            break
        ids.append(nxt)
        out.append(nxt)
    model.train()
    return tok.decode(out)


PROBES = [
    ('fast', 'chat', 'Me: Amboola 1.5\nPerson: Alex', 'hi'),
    ('fast', 'chat', 'Me: Amboola 1.5\nPerson: Alex', 'who are you?'),
    ('medium', 'chat', 'Me: Amboola 1.5\nPerson: Alex\nArticle: Volcano\nA volcano is a mountain that has lava (hot, liquid rock) coming out from a magma chamber under the ground, or did have in the past. Volcanoes are formed by the movement of tectonic plates.', 'what is a volcano'),
    ('medium', 'chat', 'Me: Amboola 1.5\nPerson: Mia', 'tell me a story about a brave cat'),
    ('mega', 'code', 'Me: Amboola 1.5\nPerson: Alex', 'make a racing game with a blue car at night'),
    ('medium', 'code', 'Me: Amboola 1.5\nPerson: Alex', 'how do i make a function in python'),
]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--size', choices=SIZES, required=True)
    ap.add_argument('--data', required=True)
    ap.add_argument('--out', required=True)
    ap.add_argument('--tokens', type=float, default=45e6, help='token slots to train on (padding included)')
    ap.add_argument('--batch', type=int, default=16384, help='token slots per step')
    ap.add_argument('--lr', type=float, default=None)
    ap.add_argument('--resume', action='store_true')
    ap.add_argument('--init', default='', help='start from the weights of this checkpoint (a new schedule: more training on new data)')
    ap.add_argument('--threads', type=int, default=4)
    args = ap.parse_args()
    torch.set_num_threads(args.threads)
    torch.manual_seed(1305)
    os.makedirs(args.out, exist_ok=True)
    cfg = SIZES[args.size]
    tok = Tokenizer.from_file(f'{args.data}/tokenizer.json')
    t0 = time.time()
    examples, dropped = encode_all(f'{args.data}/examples.jsonl', tok, cfg['ctx'])
    rng = random.Random(7)
    rng.shuffle(examples)
    val, train = examples[:1200], examples[1200:]
    tokens = sum(len(e[0]) for e in train)
    print(f'{len(train)} training conversations ({tokens / 1e6:.1f}M tokens), {len(val)} for checking, {dropped} too long; {time.time() - t0:.0f}s', flush=True)

    model = GPT(tok.get_vocab_size(), **cfg)
    params = sum(p.numel() for p in model.parameters())
    print(f'Amboola {args.size}: {params / 1e6:.2f}M parameters', flush=True)
    lr = args.lr or (2e-3 if args.size == '1.3' else 1.4e-3)
    decay = [p for n, p in model.named_parameters() if p.dim() == 2 and 'pos' not in n]
    no_decay = [p for n, p in model.named_parameters() if p.dim() < 2 or 'pos' in n]
    opt = torch.optim.AdamW([{'params': decay, 'weight_decay': 0.1}, {'params': no_decay, 'weight_decay': 0.0}], lr=lr, betas=(0.9, 0.95), fused=True)
    total_steps = int(args.tokens / args.batch)
    warmup = min(300, total_steps // 20)
    step, epoch = 0, 0
    if args.init:
        model.load_state_dict(torch.load(args.init, weights_only=False)['model'])
        print(f'starting from {args.init}', flush=True)
    if args.resume and os.path.exists(f'{args.out}/last.pt'):
        ck = torch.load(f'{args.out}/last.pt', weights_only=False)
        model.load_state_dict(ck['model'])
        opt.load_state_dict(ck['opt'])
        step, epoch = ck['step'], ck['epoch']
        print(f'continuing from step {step}', flush=True)
    val_batches = make_batches(val, args.batch, random.Random(3))
    log = open(f'{args.out}/log.jsonl', 'a')

    def lr_at(s):
        if s < warmup:
            return lr * (s + 1) / warmup
        p = min(1.0, (s - warmup) / max(1, total_steps - warmup))
        return lr * (0.1 + 0.9 * 0.5 * (1 + math.cos(math.pi * p)))

    def save(name):
        torch.save({'model': model.state_dict(), 'opt': opt.state_dict(), 'step': step, 'epoch': epoch, 'cfg': cfg,
                    'size': args.size, 'vocab': tok.get_vocab_size()}, f'{args.out}/{name}.tmp')
        os.replace(f'{args.out}/{name}.tmp', f'{args.out}/{name}')

    model.train()
    started = time.time()
    seen = 0
    last_save = time.time()
    while step < total_steps:
        batches = make_batches(train, args.batch, random.Random(100 + epoch))
        for idx in batches:
            if step >= total_steps:
                break
            for g in opt.param_groups:
                g['lr'] = lr_at(step)
            x, y, w = collate(train, idx)
            loss = loss_of(model, x, y, w)
            opt.zero_grad(set_to_none=True)
            loss.backward()
            norm = torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
            opt.step()
            step += 1
            seen += x.numel()
            if step % 25 == 0:
                el = time.time() - started
                rate = seen / el
                left = (total_steps - step) * args.batch / rate
                print(f'step {step}/{total_steps} loss {loss.item():.3f} norm {norm.item():.2f} lr {lr_at(step):.2e} '
                      f'{rate:.0f} tok/s, {left / 60:.0f} min left', flush=True)
                log.write(json.dumps({'step': step, 'loss': round(loss.item(), 4), 'lr': lr_at(step), 't': round(el)}) + '\n')
                log.flush()
            if step % 250 == 0 or step == total_steps:
                v, by = evaluate(model, val, val_batches)
                print(f'== step {step}: answer loss {v:.3f} {by}', flush=True)
                log.write(json.dumps({'step': step, 'val': round(v, 4), 'by': by}) + '\n')
                log.flush()
                for level, mode, mem, user in PROBES[:3] if step < total_steps else PROBES:
                    print(f'   [{level}] {user!r} -> {sample(model, tok, level, mode, mem, user, cfg["ctx"])!r}', flush=True)
            if time.time() - last_save > 600:
                save('last.pt')
                last_save = time.time()
        epoch += 1
    save('last.pt')
    save('final.pt')
    print(f'done: {step} steps in {(time.time() - started) / 60:.0f} min', flush=True)


if __name__ == '__main__':
    main()
