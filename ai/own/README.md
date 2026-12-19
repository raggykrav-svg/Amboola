# Amboola's own models: Amboola 1.3 and Amboola 1.5

Amboola 2.1 and 4.4 are built on Qwen3.5, free open models from Alibaba's Qwen team, and Claude is the extra choice. **Amboola 1.3** and **Amboola 1.5** are different: they are Amboola's own AI models, **trained from zero** for Amboola. They started as random numbers and learned to chat from the training conversations this folder builds. They run **right on your device**, in the browser, so they are free, they work offline once downloaded, and they don't use up the usage limits.

**What they are, honestly:** they're tiny. Amboola 1.3 has about 6 million parameters (the numbers a model learns) and Amboola 1.5 about 16 million. Big AIs like ChatGPT and Claude have hundreds of billions and were trained for months on huge computers. Amboola 1.3 and 1.5 were trained on one computer's processor, with no graphics card: 1.3 in about 2 hours and 1.5 in about 3. They're good at:

- small talk and questions about themselves and the app,
- facts they can look up in their memory (13,000 Simple English Wikipedia articles),
- the coding lessons they were given (variables, loops, functions, HTML, CSS and more), and sums,
- planning games for MEGAcode, which the game kit then builds.

With anything else they often make mistakes or wander off topic, so for real work pick Amboola 4.4 or Claude. They are nowhere near ChatGPT, and no small model trained on one computer can be. What they show is how an AI is made: the same steps the big ones take, at a size one computer can manage.

## Using them

- **Models button → Amboola's own models · on your device → Amboola 1.3 or 1.5.** The first time, the model downloads (about 13 MB for 1.3, 23 MB for 1.5, including the memory they share) and stays on the device. After that it works without internet.
- **Double-click a model** for its levels: **Fast** (a sentence or two), **Medium** (about half a page), **High** (a long answer) and **MEGAcode** (games; it needs GitHub connected, like on the other models).
- **Settings → Amboola's own models** shows which ones are on this device, with buttons to download or remove them.
- Answers are written on your device: nothing is sent to a server, and they never count toward the 5-hour or weekly limits.

## How they work

| | Amboola 1.3 | Amboola 1.5 |
| --- | --- | --- |
| Parameters | 6.0 million | 16.1 million |
| Width × layers × attention heads | 256 × 6 × 8 | 384 × 8 × 8 |
| Context (how much they read at once) | 1,024 tokens | 1,024 tokens |
| File (weights in 8 bits) | 6.1 MB | 16 MB |
| Writing speed on one CPU core | about 330 tokens a second (120 in plain JavaScript) | about 170 tokens a second (47 in plain JavaScript) |
| Answer loss (lower is better) | 1.66 | 1.59 |

- **The model** is a transformer, the same kind of neural network as ChatGPT's, only much smaller: token and position embeddings, attention and feed-forward layers with RMSNorm and GELU, and the output tied to the token embeddings ([`train/train.py`](train/train.py)). It writes one token (a piece of a word) at a time.
- **Its words** are a 4,096-token vocabulary, byte-level BPE, also learned from zero from the training text ([`train/tokenizer.py`](train/tokenizer.py)), so it can write any text, emoji included. [`tokenizer.js`](tokenizer.js) splits text in the browser exactly the same way.
- **Levels** are special tokens at the start of what the model reads (`<|fast|>`, `<|medium|>`, `<|high|>`, `<|mega|>`), and it learned how long and how detailed each level's answers are. It also knows whether it's in Chat or Coding mode.
- **Memory.** Before the model answers, the app looks the question up in Amboola's memory (`models/memory.json.gz`): 13,000 Simple English Wikipedia articles, 76 coding lessons, 13 facts about the app and 52 small-talk answers. It finds articles and lessons with BM25 search, the classic search-engine formula, and small talk ("how are you?", "what time is it?") by its exact words. What it finds goes into what the model reads, with the model's name, your name and the time, and the model learned to answer from it. Small talk's answer is there word for word, ready to say, and the app holds the model to it: its words show only while they match, and when it slips (it used to say "It's 6:20 PM." at 6:20 AM, out of habit), the rest of the ready answer shows at once. That's how a 6-million-parameter model can tell you about volcanoes or Albert Einstein: it doesn't need to remember every fact, only to read and retell. A sum in the message is worked out exactly first ("Math: 12 × 7 = 84"). The search is the same in the browser ([`memory.js`](memory.js)) and in the training data ([`train/retrieval.py`](train/retrieval.py)), so the model reads in the app what it read in training.
- **MEGAcode.** A model this small can't write a whole game line by line, so it does what it can do well: it reads the request and writes a build plan (the kind of game, a title, the player, the colour, the theme, the speed, how hard, the enemies, extras like coins or a shield, and lives). The game kit ([`kit.js`](kit.js) and [`kit/`](kit/)) builds the complete game from that plan in one HTML page, with menus, sound, touch controls, effects and a best score. There are 10 kinds of game: racing, platformer, space shooter, snake, brick breaker, flying game, pong, endless runner, maze and memory. Your own words win over the model's guesses, and "make it faster" or "add a shield" changes only that part of your game. The app tests the game like every program, rebuilds it in a safer way if the test finds a problem, and **Fix with Claude** hands it to Claude (with a Claude key or an Amboola server).
- **Running in the browser.** [`engine.js`](engine.js) runs the model in a background thread ([`worker.js`](worker.js)), so the page never freezes. The weights are stored in 8 bits with one scale per row ([`train/export.py`](train/export.py)), four times smaller than normal. Nearly all the work is one kind of sum, a table of weights times a list of numbers, and [`kernel.c`](kernel.c) does it in WebAssembly SIMD, four numbers at a time: about 4 times quicker than plain JavaScript at reading the question and 3 times quicker at writing, with the same answers (the scores differ by less than 0.00001). Browsers without WebAssembly SIMD (from before 2021, or Safari before 16.4) use plain JavaScript. Files are kept with the Cache API, so they download once. After changing `kernel.c`, `node own/build-kernel.mjs` builds it into `kernel.js` again (it needs clang).
- **Fast answers in 2 seconds.** On Fast, every answer is finished within 2 seconds of the question ([`answer.js`](answer.js)), once the model is on the device and ready. When the model loads, it runs once on a few words to measure how fast this device reads and writes. Fast keeps time for a sentence or two of answer and reads what fits in the rest: on a slow device the memory loses its last sentences and older messages are left out. It stops early at the end of a sentence when a new one wouldn't be finished in time, and an answer that runs out of time ends at its last full sentence. On a computer (one processor core), from pressing Send to the finished answer, a Fast answer takes 0.2 to 0.3 seconds with Amboola 1.3 and 0.3 to 0.7 seconds with 1.5. A phone is slower, so on a phone Fast answers can come out shorter. The first answer right after you pick a model waits for it to get ready (a second or so, or the download the first time).

## How they were trained

[`train/build_data.py`](train/build_data.py) builds **124,403 training conversations**, each laid out exactly as the app asks the model ([`prompt.js`](prompt.js)): the level, the mode, the memory, then the turns.

| Source | Conversations | What it teaches |
| --- | --- | --- |
| Smol-SmolTalk | 38,266 | everyday questions and answers, explanations, some code |
| Questions about Wikipedia articles | 29,559 | answering from an article in memory |
| MEGAcode plans | 15,200 | planning new games, changing them, and saying when it isn't a game |
| TinyStories | 14,000 | telling stories |
| Small talk and identity (written for Amboola) | 10,440 | greetings, feelings, who it is, the time and date |
| Math | 5,000 | answering with the worked-out sum |
| Everyday Conversations | 4,516 | short friendly chats |
| Coding lessons (written for Amboola) | 3,032 | variables, loops, functions, HTML, CSS, games and more |
| Not a game | 2,500 | answering normally at the MEGAcode level |
| The app (written for Amboola) | 1,890 | how the app works: levels, connect apps, usage, settings |

[`train/train.py`](train/train.py) then trains on them with the AdamW optimizer (a warm-up, then a learning rate that falls along a cosine curve), 16,384 tokens per step, and learns only from Amboola's side of each conversation. It ran on 4 CPU cores in bfloat16:

- **Amboola 1.3:** 3,356 steps from zero (about 55 million tokens, 81 minutes), then two shorter rounds on improved data (793 steps each, about 20 minutes each). Final answer loss: 1.66 (small talk 0.16, coding lessons 0.02, Wikipedia questions 0.11, game plans 0.12).
- **Amboola 1.5:** 2,746 steps from zero (about 45 million tokens, 113 minutes), then 1,831 more steps on the same data (about 30 million tokens, 78 minutes). Final answer loss: 1.59 (small talk 0.10, coding lessons 0.01, Wikipedia questions 0.10, game plans 0.11). It's bigger than 1.3, so it needed more training to beat it: after the first round alone it was at 1.79, worse than 1.3 in every part.

Answer loss measures how surprised the model is by the right answer, on conversations it never trained on. Lower is better.

## Train them again

You need Python 3 with `torch`, `tokenizers`, `numpy` and `pyarrow`. Everything below runs in `ai/own/train`, and its `data/`, `corpus/` and `runs/` folders are kept out of Git. First the four open datasets (about 400 MB):

```bash
mkdir -p data
curl -L -o data/smoltalk0.parquet https://huggingface.co/datasets/HuggingFaceTB/smol-smoltalk/resolve/main/data/train-00000-of-00004.parquet
curl -L -o data/everyday.parquet https://huggingface.co/datasets/HuggingFaceTB/everyday-conversations-llama3.1-2k/resolve/main/data/train_sft-00000-of-00001.parquet
curl -L -o data/tinystories-valid.txt https://huggingface.co/datasets/roneneldan/TinyStories/resolve/main/TinyStoriesV2-GPT4-valid.txt
curl -L -o data/simplewiki.parquet https://huggingface.co/datasets/wikimedia/wikipedia/resolve/main/20231101.simple/train-00000-of-00001.parquet
```

Then the training conversations and the memory (about 2 minutes):

```bash
python build_data.py data corpus
```

```bash
cp tokenizer.json corpus/
```

```bash
python train.py --size 1.3 --data corpus --out runs/1.3 --tokens 55e6
```

```bash
python export.py runs/1.3/final.pt ../models/amboola-1.3.bin --name "Amboola 1.3" --log runs/1.3/log.jsonl
```

- `cp tokenizer.json` keeps the words the models know, which must match `models/vocab.json`. To start completely over with new words, run `python tokenizer.py corpus` instead, and copy its `corpus/vocab.json` to `models/`.
- `--size 1.5` trains Amboola 1.5 (`--tokens 45e6`, then `--init runs/1.5/final.pt --tokens 30e6 --lr 5e-4` for the second round). `--resume` continues a training that stopped, and `--init runs/1.3/final.pt` trains a model further on new data. The full training files (`final.pt`) are too big for the repository, so training again starts from zero.
- The memory goes to the app gzipped:

```bash
gzip -9 -n -c corpus/memory.json > ../models/memory.json.gz
```

- Then raise `VERSION` in [`files.js`](files.js), so devices download the new files instead of keeping the old ones.
- `npm test` in `ai/` checks the tokenizer, the memory search, the prompt, every game of the kit, and that each model loads and answers.

## Where the training text comes from

| Data | Used for | License |
| --- | --- | --- |
| [Smol-SmolTalk](https://huggingface.co/datasets/HuggingFaceTB/smol-smoltalk) by Hugging Face | conversations | Apache-2.0 |
| [Everyday Conversations](https://huggingface.co/datasets/HuggingFaceTB/everyday-conversations-llama3.1-2k) by Hugging Face | conversations | Apache-2.0 |
| [TinyStories](https://huggingface.co/datasets/roneneldan/TinyStories) by Ronen Eldan and Yuanzhi Li | stories | CDLA-Sharing-1.0 |
| [Simple English Wikipedia](https://simple.wikipedia.org/) (the [wikimedia/wikipedia](https://huggingface.co/datasets/wikimedia/wikipedia) dump of 1 November 2023) by Wikipedia's contributors | questions about articles, and the memory | CC BY-SA 3.0 and GFDL |
| The lessons in [`train/lessons_talk.py`](train/lessons_talk.py), [`train/lessons_code.py`](train/lessons_code.py) and [`train/megacode.py`](train/megacode.py) | small talk, the app, coding lessons, game plans | written for Amboola |

- **Other AIs wrote much of this text.** Amboola 1.3 and 1.5 are trained from zero, but they learned partly from conversations and stories that other AI models wrote. According to the dataset cards, those models include Llama 3.1 (most of Smol-SmolTalk, and Everyday Conversations), StarCoder2 (Smol-SmolTalk's coding part) and GPT-4 (TinyStories), among others. The datasets themselves are open, but some of those models' licenses have rules for training another model on their output. For example, Llama 3.1's license asks for "Llama" at the start of the new model's name. Check these rules before a big public launch, or build the data without those sources.
- **The memory is Wikipedia's text.** The article text in `models/memory.json.gz` comes from Simple English Wikipedia, by its contributors, under [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). The memory file is shared under the same license. The articles were shortened to their first paragraphs (about 270 words) and cleaned up: headings, references and broken sentences were taken out.

## The files

| File | What it does |
| --- | --- |
| `own.js` | What the app uses: download a model, ask it, follow the download, remove it |
| `worker.js` | The background thread: loads the files (from the device when they're there), builds the prompt and writes the answer token by token, with Stop |
| `engine.js` | The transformer in JavaScript, and how the next token is picked |
| `tokenizer.js` | Turns text into tokens and back, exactly like training did |
| `memory.js` | Amboola's memory and its search |
| `prompt.js` | What the model reads before it answers, laid out like its training conversations, and how each level picks its words |
| `files.js` | The model files, where they are and their version |
| `kit.js`, `kit/` | The game kit MEGAcode builds games with |
| `models/` | The trained models (`amboola-1.3.bin`, `amboola-1.5.bin`), their words (`vocab.json`) and their memory (`memory.json.gz`) |
| `train/` | How the models were made: the data, the tokenizer, the training and the export (Python; the server never serves this folder) |
