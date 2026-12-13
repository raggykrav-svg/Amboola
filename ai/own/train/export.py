# Turns a trained checkpoint into the file the browser loads (ai/own/data/amboola-X.bin).
#
#   python export.py RUN_DIR/final.pt ../data/amboola-1.5.bin --name "Amboola 1.5"
#
# The file: "AMB1", a header (JSON: sizes, tensors, training facts), then the numbers.
# Big matrices are stored as int8 with one float32 scale per row (4 times smaller than
# float32, and it answers the same); norms stay float32.

import argparse
import json
import struct

import numpy as np
import torch


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('ckpt')
    ap.add_argument('out')
    ap.add_argument('--name', required=True)
    ap.add_argument('--log', default='', help='log.jsonl from training, for the facts in the header')
    args = ap.parse_args()
    ck = torch.load(args.ckpt, map_location='cpu', weights_only=False)
    sd = {k: v.float().numpy() for k, v in ck['model'].items()}
    cfg = ck['cfg']
    order = ['tok.weight', 'pos.weight']
    for i in range(cfg['layers']):
        order += [f'blocks.{i}.{n}' for n in ('n1.weight', 'qkv.weight', 'proj.weight', 'n2.weight', 'up.weight', 'down.weight')]
    order.append('norm.weight')
    tensors, blobs, at = [], [], 0

    def add(data):
        nonlocal at
        b = data.tobytes()
        pad = (-len(b)) % 16
        blobs.append(b + b'\0' * pad)
        off = at
        at += len(b) + pad
        return off

    for name in order:
        w = sd[name]
        if w.ndim == 2:
            scale = np.abs(w).max(axis=1) / 127.0
            scale[scale == 0] = 1e-8
            q = np.clip(np.round(w / scale[:, None]), -127, 127).astype(np.int8)
            err = np.abs(q * scale[:, None] - w).max()
            tensors.append({'name': name, 'shape': list(w.shape), 'kind': 'q8', 'scales': add(scale.astype(np.float32)), 'data': add(q), 'maxErr': float(err)})
        else:
            tensors.append({'name': name, 'shape': list(w.shape), 'kind': 'f32', 'data': add(w.astype(np.float32))})
    facts = {'steps': ck['step'], 'parameters': int(sum(v.size for v in sd.values()))}
    if args.log:
        rows = [json.loads(l) for l in open(args.log)]
        vals = [r for r in rows if 'val' in r]
        losses = [r for r in rows if 'loss' in r]
        if vals:
            facts['answerLoss'] = vals[-1]['val']
            facts['answerLossBySource'] = vals[-1].get('by', {})
        if losses:
            facts['firstLoss'] = losses[0]['loss']
            facts['minutes'] = round(losses[-1]['t'] / 60)
    header = {'format': 1, 'name': args.name, 'size': ck['size'], 'vocab': ck['vocab'], **cfg, 'eps': 1e-5, 'tensors': tensors, 'trained': facts}
    hb = json.dumps(header).encode()
    hb += b' ' * ((-len(hb) - 8) % 16)
    with open(args.out, 'wb') as f:
        f.write(b'AMB1' + struct.pack('<I', len(hb)) + hb)
        for b in blobs:
            f.write(b)
    print(f'{args.out}: {(8 + len(hb) + at) / 1e6:.1f} MB, {facts}')


if __name__ == '__main__':
    main()
