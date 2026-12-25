# Exam mode: content format

Exam mode is a separate page in every subject hub (`#exammode`) for passing the exam from zero. It teaches in tiny
steps: a small card, then straight away an activity on that card. The engine is `engine/lib/exammode.js`; this file
describes the content, which lives in `courses/<course>/exammode/`:

    index.json      { "title": "Geology", "goal": "Pass: 50 of 100 points", "units": ["u01.json", ...], "soon": [["Lecture 11", "slides not available yet"]] }
    u01.json        one unit (one "big idea" on the map)

Optional in index.json: `mock` (`n` questions, `pass` in %, `note` shown instead of the pass mark when it is not published) and `links` (`[["Text", "https://..."]]`, shown under the map).

## Rules for the content

1. **From zero.** Assume the student knows nothing. Explain a new word on the card where it first appears.
2. **Tiny cards.** One fact per card, or up to three contrasting one-liners when the next activity sorts or matches them. At most about 45 words.
3. **Never two cards in a row.** Every card is followed at once by an activity that uses exactly that fact. An activity never needs something no card has taught yet (in this unit or an earlier one).
4. **Small wins.** A lesson is 4 to 9 items and takes 2 to 3 minutes. A unit is 3 to 5 lessons. Later extras go in as new lessons just before the unit check (at most 11 lessons in all).
5. **Mix the activities.** Prefer sort, order, match, fill, lie and label. Use `pick` at most about once per lesson. The one exception is an "Exam-style" lesson (id `mc`), which copies a real pick 1 of 4 test. Look-alikes belong in one sort or match, because contrast is what makes them stick.
6. **Recall at the end.** The last lesson of a unit has `"check": true`, no cards, mixes the whole unit and has at least 3 `type` items.
7. **Pass, not perfection.** Only what is most likely tested. Skip anything marked "not tested", "don't memorise", "extra", and course admin.
8. **Only the course material.** Every fact comes from the slides, notes or lessons of that course. Never invent. If a source is unclear, leave the fact out. Give the source in the lesson's `src`.
9. **No clue leaks.** The right answer must not be the longest or most detailed option, and no option may be a joke. A wrong option must be clearly wrong.
10. **Every word explained.** A technical word in an activity must be explained: in the hub's existing vocabulary, or in the unit's `words` (short, everyday English). The explanation must not name the answer.
11. Short, simple English. No emoji. No dashes as punctuation. Bold only with `<b>`. Other allowed tags: `<br>`, `<sub>`, `<sup>`.

## Unit

```json
{
  "id": "u02",
  "title": "Igneous rocks",
  "big": "Rock that was once melted. Where it cooled decides how it looks.",
  "words": { "crystals": "Solid pieces with a regular inner structure." },
  "art": { "bodies": "<svg viewBox='0 0 320 200'>...</svg>" },
  "lessons": [
    { "id": "l1", "title": "Slow or fast", "src": "L3 slides 10-14", "items": [ ... ] },
    { "id": "check", "title": "Unit check", "check": true, "items": [ ... ] }
  ]
}
```

Unit ids are `u01`, `u02`, …; lesson ids are unique inside the unit. Progress is saved by these ids, so never rename them later.

## Items

| `t` | Fields | What the student does |
|---|---|---|
| `learn` | `h` heading, `b` text, optional `pts`: up to 3 of `["Name", "one line"]`, optional `art` | Reads one tiny card |
| `sort` | `q`, `bins` (2 or 3 names), `items`: `[["Granite", 0], ...]` (4 to 8, number = bin), optional `why` | One item at a time, taps the right group |
| `order` | `q`, `items` in the RIGHT order (3 to 7), optional `why`, optional `art` | Taps them in order, building a chain |
| `match` | `q`, `pairs`: `[["Basalt", "Gabbro"], ...]` (3 to 5), optional `why` | Taps two that belong together |
| `pick` | `q`, `a` right answer, `w` 2 or 3 wrong ones, optional `why`, optional `art` | Picks one |
| `lie` | `q`, `true`: 2 or 3 true statements, `lie`: the false one, `why` (what is right) | Finds the false one |
| `fill` | `q` sentence with `{answers}` in braces (1 to 4), `extra`: 1 to 3 wrong words, optional `why` | Taps words into the gaps |
| `label` | `q`, `art`, `spots`: `[["Mantle", 50, 42], ...]` (2 to 6; x and y in % of the picture), optional `why` | Taps the right place on a drawing |
| `type` | `q`, `a`, optional `alt`: other accepted spellings, optional `hint`, optional `why` | Types the answer (small typos are accepted) |

`match` pairs must be unique both ways. In `order` no two items may be interchangeable. A `fill` gap may only have one correct word.

## Practice activities (made by the engine)

Nothing to write for these. *Practise this idea* (on the map, once a lesson of that idea is done), *Mixed review* and the *Mock test* also use
activities made from the items above, only with their own texts:

| Made from | Gives |
|---|---|
| `sort` | Odd one out (a group needs 3 or more items); quick calls (one item, pick its group) |
| `match` | Which one fits (both directions) |
| `order` | What comes next, Find the swap (4 or more items) |
| `fill` | Finish the word: type the missing word (letters only, 4 or more) |
| `lie` | Quick calls: true or false |

So write items that also work alone: a `sort` item must fit only one group, a `match` pair must be right without the other pairs, and a `lie`
statement should name its subject instead of starting with "It" (or use a question like "Which one is false about viruses?").
New activities come first, then the ones not seen for longest; misses come back in the next round. What was seen and missed is kept per item
position (`xm-u01-l1-3~odd2`) on the device only, so add new items at the end of a lesson.

Drawings are inline SVG in `art`: use single quotes inside, `viewBox`, no scripts, no outside files, and only the hub's colours
(`var(--ink)`, `var(--mute)`, `var(--line)`, `var(--card)`, `var(--soft)`, `var(--acc)`, `var(--acc-soft)`, `var(--teach)`, `var(--teach-soft)`,
`var(--trap)`, `var(--trap-soft)`, `var(--ok)`, `var(--ok-soft)`, `var(--ana)`, `var(--ana-soft)`), so they work in light and dark. For `label`, never write the answers in the drawing.

## Exam prep (the study path)

With `fast` in `index.json`, Exam mode opens as **Exam prep**: one continuous path with a single Continue button, plus Words, Mistakes, Memorise and
"Am I ready?". It adds no facts: everything points to lessons and items that exist. Lessons keep their normal keys, so progress counts in both views.
With `password` the path only opens on a device where it was typed once (`localStorage` `hubKit.examprep` = `1`, shared by all subjects and by
study-hub `prep/`); everybody else keeps the map. It is a door sign, not protection. Remove `password` to open it for all.

    "fast": {
      "password": "exam",
      "note": "How the lessons were picked, shown above the whole path",
      "chapters": [{ "id": "cell", "title": "The cell", "steps": [["u01-l1", "Why it is in the path"], ["u01-l2", "The teacher: learn this", 1]],
                     "link": { "id": "rocks", "title": "...", "href": "https://...", "text": "..." } }],
      "memo": [{ "id": "div", "title": "Cell division", "from": ["u05-l1-1"] }],
      "checks": [{ "id": "final", "title": "Biology exam", "n": 24, "pass": 60, "min": 10, "units": ["u01"], "kinds": ["pick", "pair", "odd", "lie", "next"], "real": "What we know about the real exam" }]
    }

- `steps`: lesson, reason, and `1` when the reason is a teacher's hint. Never a unit check (it asks about lessons the path leaves out). Keep the reason honest and short.
- After each part comes a mixed round by itself. Chapter ids are saved as progress (`xm-mix-<id>`): never rename them.
- `memo.from`: `unit-lesson-item number` (from 0) of an `order`, a `match`, or a card with `pts`.
- `checks`: `min` only when the real time limit is known, and `real` says what is known and what is our own target. `tick: true` uses the tick-all questions (`fast.tick`: file and lecture to unit). `weekly` adds the points from weekly tests.
- `tickTry`: a few tick-all questions after each part. `skipWords`: vocabulary groups to leave out. `memoLinks`: links under Memorise.
- Words come from the vocabulary of the lessons; a subject without one uses the names on the cards.
- Words, mistakes and check results work from the device (`<key>.exammode.local`) and are synced as one JSON text in `pt.cur.xm`; for each word or mistake
  the newest change wins (`xmSync`, `xmMerge`). `lib/path.js` must call `GEOXM.merge` for that key. The round clock and an open check stay on the device.
- `"guess": true` on a check says on the result page that the pass mark is our own target.

## Check

    node ~/Projects/hub-kit/engine/tools/exammode-check.js ~/Projects/<subject>-hub/courses/<course>/exammode [u01.json ...]

It must end with `OK`. With file names it checks only those units.
