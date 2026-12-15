# 覚えろ Andy

An English vocabulary app for Andy. He saves English words he comes across, keeps them in decks, and plays short games with them so he doesn't forget them. Menus are in Japanese or English.

**App:** https://yash-hash12.github.io/English-app/

It's a web app (PWA). Added to the iPhone home screen, it opens full screen like a normal app and works offline. Everything is stored on the phone; there is no server or account.

## Installing it on an iPhone (for Andy)

1. **Safari** で https://yash-hash12.github.io/English-app/ を開く
2. 下の共有ボタン（□に↑）→「**ホーム画面に追加**」→「追加」
3. ホーム画面の「覚えろ Andy」から開く

Important:

- Use the home-screen app, not the Safari tab. iOS gives them separate storage, so words saved in Safari won't show up in the home-screen app.
- Make a backup now and then: 設定 → バックアップ → 共有 / コピー. If the app is deleted, or the phone is lost or changed, a backup is the only way to get the words back. To restore one on the new phone: 設定 → バックアップから復元.

## What's in it

**Saving words**

- Look up any English word (about 38,000 entries). Each shows Japanese meanings, a simple English definition, IPA, and example sentences with Japanese translations. Inflected forms like *ran* find *run*.
- Optionally note where he found the word (anime, music, games, class, signs…) and add a note such as an episode.
- Paste lyrics or a message, then pick the unknown words from it.
- Keep words in his own decks.
- **Use it!**: write his own sentence with a word. His sentences then show up in the games.

**Remembering**

- Every word has a memory meter. A new word shows up in his games; get it right and the meter fills, so the word rests and stays out of the games. The meter drains, and when it reaches its line the word comes back for a check. Each check he passes makes the next rest longer: **3 days → 2 weeks → 1 month → 3 months → 6 months**. A mistake brings the word back into the games until he gets it right, and its rests start again from 3 days.
- Words come back on a day, not at a clock time (a new day starts at 4 am), so a word due on Friday is waiting whenever he plays that Friday.
- "My words" games play only the words whose turn it is (missed, back for a check, then new ones). With none waiting, he can still practise resting words: right answers there don't change their rests, and a missed one comes back.
- A word's panel shows its meter, when it comes back, and the rests it has earned; each row in My words has a small meter too.
- Today screen: how many words are resting, back for a check or new, a word of the day, a daily goal, and a 🔥 streak.
- Stats: words at each memory stage, plus answers per day this week.

**Games** (play them on his words, a deck, or a built-in level)

| Game | What he does |
|---|---|
| Slice | Swipe the English word that matches the Japanese as words fly up |
| Stack | Drop each falling block into the column with the right meaning |
| Spell | Build the word from letters or chunks before the fuse burns out |
| Match | Pair English cards with Japanese cards |
| Listen | Hear a word, then pick it or its meaning |
| Fill the gap | Pick the word that completes an example sentence |

In the quiz games, every answer stays on screen until he taps 次へ, so he can take in the word and its meaning first.

**Special training**

- **Collocations**: words that go together, 150 of them in 15 sets: verb + noun (*make a mistake*, *take medicine*), adjective + noun (*heavy rain*, *high fever*), prepositions (*good at*, *on time*) and work English (*attend a meeting*). Pick the word that fits the sentence. A "My words" set mixes the collocations that go with words Andy saved. Word panels and Add word list them under "Goes with", one tap to add, and the dictionary can find them.
- **Sounds**: minimal pairs (L/R, B/V, TH/S…). Hear which word was said, or say the word aloud ("Say it" depends on the browser supporting speech recognition).
- **Katakana traps**: does the katakana word mean the same in English? (マンション, サイン, クーラー…) If not, what do English speakers say?
- **Phrases**: phrasal verbs (*give up*, *pick up*).

**Built-in lists**: the New General Service List (NGSL, the most useful 2,800 words, in 5 stages) and the TOEIC Service List, split into small levels.

**Other**

- Japanese or English menus, US or UK voice, speaking speed.
- Sound effects: a chime for a right answer, a buzzer for a wrong one. Like the spoken words, they play even with the iPhone in silent mode (Safari's audio session API, iOS 16.4+). A sound and a spoken word take turns, since on an iPhone speech ducks or cuts off any sound under it. 設定 → 効果音 turns them off.
- Daily reminder: iPhone web apps can't send their own notifications, so Settings offers a calendar file. Adding it to the Calendar app gives a daily alert at the chosen time.
- Backup as a file or as text, restored by merging or replacing.

## Development

Requires Node 22+.

```bash
npm install
```

```bash
npm run dev
```

```bash
npm test
```

```bash
npm run build
```

Pushing to the default branch builds the app and deploys it to GitHub Pages (`.github/workflows/deploy.yml`).

Other scripts:

- `npm run icons` regenerates the app icons (uses the pre-installed Playwright Chromium).
- `npm run reminders` regenerates the calendar reminder files in `public/reminders/`.
- `scripts/fetch-sources.sh` then `python3 scripts/build_data.py` rebuild the word database in `public/data/` from the open sources below. The downloads go to `sources/`, which is not committed.

Hand-made content lives in `src/content/`: katakana traps, sound pairs, phrases, collocations. Each collocation's wrong choices were checked against the Tatoeba sentences and read in their sentence, to leave out any that would also be correct.

## Credits and licences

The word database in `public/data/` is built from:

- **EJDict-hand** (Japanese meanings): public domain. https://github.com/kujirahand/EJDict
- **WordNet 3.1** (English definitions), © Princeton University. Used under the WordNet License, quoted below. https://wordnet.princeton.edu/
- **CMU Pronouncing Dictionary** (pronunciation, converted to IPA), © Carnegie Mellon University: BSD 2-clause licence (https://github.com/cmusphinx/cmudict). It was read from the `cmu-pronouncing-dictionary` npm package (ISC, © Zeke Sikelianos).
- **Tatoeba** (example sentences and translations): CC BY 2.0 FR. https://tatoeba.org/
- **New General Service List 1.01 and TOEIC Service List** by Charles Browne, Brent Culligan and Joseph Phillips: CC BY-SA 4.0. https://www.newgeneralservicelist.com/. The level files `public/data/list-*.json` are adapted from these lists and are shared under CC BY-SA 4.0.
- **wordfreq** by Robyn Speer (word frequencies): data CC BY-SA 4.0.

Fonts:

- **Nunito**: SIL Open Font License 1.1.
- **M PLUS Rounded 1c** (the 覚 in the app icon): SIL Open Font License 1.1.

WordNet License, as shipped with the `wordnet-db` package:

> WordNet Release 3.0. This software and database is being provided to you, the LICENSEE, by Princeton University under the following license. By obtaining, using and/or copying this software and database, you agree that you have read, understood, and will comply with these terms and conditions.: Permission to use, copy, modify and distribute this software and database and its documentation for any purpose and without fee or royalty is hereby granted, provided that you agree to comply with the following copyright notice and statements, including the disclaimer, and that the same appear on ALL copies of the software, database and documentation, including modifications that you make for internal use or for distribution. WordNet 3.0 Copyright 2006 by Princeton University. All rights reserved. THIS SOFTWARE AND DATABASE IS PROVIDED "AS IS" AND PRINCETON UNIVERSITY MAKES NO REPRESENTATIONS OR WARRANTIES, EXPRESS OR IMPLIED. BY WAY OF EXAMPLE, BUT NOT LIMITATION, PRINCETON UNIVERSITY MAKES NO REPRESENTATIONS OR WARRANTIES OF MERCHANT- ABILITY OR FITNESS FOR ANY PARTICULAR PURPOSE OR THAT THE USE OF THE LICENSED SOFTWARE, DATABASE OR DOCUMENTATION WILL NOT INFRINGE ANY THIRD PARTY PATENTS, COPYRIGHTS, TRADEMARKS OR OTHER RIGHTS. The name of Princeton University or Princeton may not be used in advertising or publicity pertaining to distribution of the software and/or database. Title to copyright in this software, database and any associated documentation shall at all times remain with Princeton University and LICENSEE agrees to preserve same.
