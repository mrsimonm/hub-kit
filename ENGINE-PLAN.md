# Shared lesson engine: plan

Status (26 Nov 2026): **plan only, waiting for approval.** No subject repo has been changed.

This is the "Later" step from `SHARED-SHELL-PLAN.md`: one copy of the lesson engine in hub-kit, built into all six subject repos (`bio-hub`, `eco-hub`, `geo-hub`, `stats-hub`, `micro-hub`, `opman-hub`), the same way `hub-kit/shell/` is built into the two family hubs.

## 1. What was compared

Every engine file in the six subjects, diffed against `hub-kit/base/` (the newest copy, made from Eco Hub). Numbers are line counts; "same" means the file is byte-identical.

| File | base | bio | eco | geo | stats | micro | opman |
|---|---|---|---|---|---|---|---|
| `app.js` | 1189 | 1188 | 1189 | **1111** | 1188 | 1188 | 1188 |
| `lib/lecture-lib.js` | 240 | same | same | **239, older** | same | same | same |
| `lib/path.js` | 188 | none | 188 | none | 188 | 188 | 188 |
| `lib/apply.js` | none | none | none | none | 290 | 290 | 290 |
| `lib/formulas.js` | none | none | none | none | 284 | 210 | 206 |
| `lib/tickall.js` | yes | none | yes | none | none | none | none |
| `lib/cat.js` | 553 | same | same | same | same | same | same |
| `lib/firebase-sync.js` | 220 | comment | same | comment + text | comment | comment | comment |
| `tools/validate.js` | 78 | same | same | same | same | same | same |
| `index.html` | 698 | 688 | 698 | **569** | 627 | 692 | 750 |
| `firestore.rules` | 154 | same | same | **134, older** | same | same | same |

`sw.js`, `manifest.webmanifest` and `lib/firebase-config.js` differ in every subject by design (names, cache version, Firebase settings).

Short version: **Eco is the base** (it differs from `hub-kit/base` only in names and course paths). Bio, Stats, Micro and Op Man are the same engine one version older, plus some wording of their own. **Geo is the oldest** (no study-by-test, no Apply, no study path, older lecture parser) and has two features of its own: a day/night button and the slides panel hook.

## 2. Every difference and what to keep

Key: **S** = shared (the base version is kept for everyone), **H** = subject hook (a setting each subject fills in), **F** = bug fix carried to every subject.

### app.js

| # | Difference | Who | Keep |
|---|---|---|---|
| A1 | Top comment names the hub | all | S: one generic comment plus the "Generated" header |
| A2 | `KEY="<prefix>.v1"` | all | H: `prefix` from `engine.json`. Saved keys stay exactly as now |
| A3 | `GEO.course` defaults (title, code, subtitle, intro, footer, testsCard) | all | H: `engine.json` `course` block. course.json still overrides them, as today. Only Geo relies on them (its course.json has no title) |
| A4 | Default course path `courses/<x>/course.json` | all | H: `engine.json` `course.path` |
| A5 | `LV` level names (11 per subject) | all | H: `engine.json` `levels` |
| A6 | course.json keys read: base also reads `grades`, `exam`, `tickall`; geo reads only 6 keys | bio, geo, stats, micro, opman | S: the base list. Only Eco's course.json sets `grades`, `exam` or `tickall`, so nothing changes for the others |
| A7 | `grade()` uses `course.grades` if set | not in bio, geo, stats, micro, opman | S (same reason as A6) |
| A8 | Exam: base takes `course.exam` {n, min} and saves the best score as `examfull`; the others hard-code the size and save it as `exam40` only when n = 40 | all | H: `engine.json` `exam` {n, min, key}. Keys stay: `examfull` for Eco, `exam40` for the rest (the family hubs' stats pages read them, see `examKey` in `study-hub/subjects.json`). Sizes stay: bio 24 q / 30 min, geo 40/45, stats 40/45, micro 40/45, opman 40/90, eco 19/10 |
| A9 | **Bio never saves its exam best score**: it runs 24 questions but saves only when n = 40 | bio | F: with A8, bio saves it under `exam40`. This adds an entry; nothing saved is lost |
| A10 | Exam labels: "Final exam practice" and "🎓 Final exam" in stats and geo, "Exam practice" elsewhere | stats, geo | H: `text.examTitle`, `text.examNav` |
| A11 | Test page tiles say "Seminar N · Lecture M" (stats) or "Topic N" (others) | stats | H: `text.unit` ("Seminar" or "Topic") |
| A12 | Apply wording: "real seminar exercises" vs "real practice-test exercises" in 4 strings | opman | H: `text.apply` block |
| A13 | Tick-all view (button, tab, route, `v-tickall`) | base and eco only | S: shown only when `lib/tickall.js` is loaded and course.json sets `tickall`, as now |
| A14 | Study by test, test page, study path, Apply routes (about 100 lines) | geo lacks them | S: Geo's course.json has no `tests`, `paths` or `apply`, so Geo looks the same |
| A15 | Geo mock test says "roughly X of 8 points on the real test" and "Like the real one: 7 questions…" | geo | H: `engine.json` `mock` {points: 8, lede} |
| A16 | Geo day/night button (25 lines, saves `geoHub.theme`) | geo | **Your decision, see section 6.** The code does nothing where there is no button, so it goes into the engine either way, saving under `<prefix>.theme` |
| A17 | `GEOSlides.update(t)` calls (Geo's slides panel) | geo | S: kept, guarded by `if(window.GEOSlides)`. `lib/slides.js` stays Geo's own extra |
| A18 | Geo hard-codes `GEO.planned` (lecture 7 and "8+") | geo | F: removed. Geo's course.json already sets `planned`, and that wins today |

### lib/lecture-lib.js

| # | Difference | Keep |
|---|---|---|
| L1 | Table cells can contain an escaped pipe `\|` | F: Geo gets it |
| L2 | Error if a fact has more than one `{gap\|options}` | F: Geo gets it. If a Geo lecture breaks this rule, `validate.js` will say so, and I'll stop and tell you rather than edit the lecture |

### lib/path.js (eco, stats, micro, opman; not bio or geo)

| # | Difference | Keep |
|---|---|---|
| P1 | `KEY="<prefix>.path"` | H: prefix |
| P2 | Formulas card note: stats says "They are on the official sheet too…", base says "There is no formula sheet in the test…" | H: `text.path.formulasNote` |
| P3 | Start card subtitle: stats lists "Seminars 1, 2, …"; micro and opman say "idea → formulas → worked example → real exercises"; base uses the path's own `steps` field | H: `text.path.ctaSub` |
| P4 | Progress bar title "This seminar" vs "This topic" | H: `text.unit` (as A11) |

### lib/apply.js (stats, micro, opman)

| # | Difference | Keep |
|---|---|---|
| X1 | `KEY="<prefix>.apply"` | H: prefix |
| X2 | 7 wording differences (opman says "practice-test exercises" and "from <file>"; micro's test block says the real test has no formula sheet) | H: `text.apply` block (as A12) |

### lib/formulas.js (stats, micro, opman)

The file holds two things: the formula **data** (`SECTIONS`, 60 to 135 lines, subject content) and the **panel code** (about 145 lines).

| # | Difference | Keep |
|---|---|---|
| F1 | `SECTIONS` data | Subject's own: moves unchanged to `lib/formulas-data.js` |
| F2 | `KEY="<prefix>.fx"`, default section (`ts`, `pc`, `mat`) | H: prefix; the default section goes in the data file |
| F3 | Stats has official sheet images and a "Typed / Official sheet" switch; micro and opman are typed only | S: one code path. The switch shows only when a section has a sheet page |
| F4 | Panel title, offline note, search example, image alt text | H: options in the data file |

### lib/firebase-sync.js, lib/cat.js, lib/tickall.js, tools/validate.js

| # | Difference | Keep |
|---|---|---|
| Y1 | firebase-sync comment names the hubs | S |
| Y2 | Sign-in text: base says "study path, solved exercises, notes, XP…"; Geo says "XP, Mastery stars, and Review list" | F: the text lists only what the subject has (study path if `lib/path.js` is loaded, exercises and notes if `lib/apply.js` is) |
| Y3 | `cat.js`, `validate.js` | S: already identical |
| Y4 | `tickall.js`: `KEY="<prefix>.tick"` and comment | S + H prefix. Copied only into subjects that use it (Eco) |

### index.html

About 470 lines are the same in every subject (core CSS, Study Cat CSS, the view skeleton). The rest belongs to the subject: title and meta tags, brand line, exam text, cheat-sheet text, extra CSS (Op Man widgets, Geo slides panel) and extra scripts.

| # | Difference | Keep |
|---|---|---|
| I1 | Title, meta description, app title, brand line, top comment | Subject's own (outside the generated regions) |
| I2 | Exam page text and button label, cheat-sheet lede | Subject's own |
| I3 | Graph and drill CSS (`.mg-*`, `.dr-*`): in base as "leftover", used by micro and opman, missing in stats and geo | S: in the engine CSS (unused CSS is harmless) |
| I4 | Tick-all CSS (`.tk-*`) and the `v-tickall`, `v-apply`, `v-path`, `v-test` sections | S |
| I5 | Op Man widget CSS (`.om-*`), Geo slides CSS | Subject's own |
| I6 | Geo `.hud` lacks `flex-wrap:wrap` (the top chips can overflow on a phone) | F |
| I7 | Geo dark-mode CSS also supports `data-theme` (for the day/night button) | Goes with A16 |
| I8 | Stats CSS comment says "Geology Hub" | F |
| I9 | `data-key="<prefix>.cat"` on the Study Cat | H: prefix |
| I10 | Script tags: core scripts, then modules and extras | Core list generated; extras stay the subject's own |

### Not part of the engine (left as they are)

`sw.js` (cache name and file list differ; site files are fetched network-first, so no cache bump is needed, but I'll add any new file to its list), `manifest.webmanifest`, `lib/firebase-config.js`, `AUTHORING.md`, `PROMPT.md`, course data, and the extras: `opman-hub/lib/opman.js`, `micro-hub/lib/graphs.js`, `geo-hub/topics/*.js`, `geo-hub/lib/slides.js`, `eco-hub/lib/tickall.js` data, formulas data.

## 3. Layout

```
hub-kit/
  engine/                       the one engine source (new)
    app.js                      uses {{PREFIX}} and var CFG=/*{{CFG}}*/{};
    lib/lecture-lib.js
    lib/path.js                 module "path"
    lib/apply.js                module "apply"
    lib/formulas.js             module "formulas" (panel code only)
    lib/tickall.js              module "tickall"
    lib/cat.js
    lib/firebase-sync.js
    tools/validate.js
    index.html                  only the ENGINE regions (css, views, scripts)
  base/                         new-subject starter; becomes a 7th build target
  tools/build.js                gains an "engines" command

<subject>-hub/
  engine.json                   new: the subject's settings
  lib/formulas-data.js          new in stats, micro, opman (SECTIONS moved out, unchanged)
```

`engine.json` for a subject, for example Stats:

```json
{
  "prefix": "statsHub",
  "modules": ["path", "apply", "formulas"],
  "course": { "path": "courses/stats/course.json", "title": "Statistics Hub", "code": "4ST601" },
  "levels": ["Sample", "Data point", "Median", "…", "Statistician"],
  "exam": { "n": 40, "min": 45, "key": "exam40" },
  "text": { "unit": "Seminar", "examTitle": "Final exam practice", "examNav": "🎓 Final exam", "apply": {}, "path": {} },
  "mock": {}
}
```

Every value is copied from the subject's current files, so the built subject shows the same words as today.

## 4. Build step

`node ~/Projects/hub-kit/tools/build.js engines [<subjectDir>] [--check] [--diff]`

- With no subject given, it builds every subject listed (by `src`) in `study-hub/subjects.json` and `margo-hub/subjects.json`, plus `hub-kit/base`.
- For each subject it reads `engine.json`, copies the core files and the listed modules, fills `{{PREFIX}}` and `/*{{CFG}}*/{}`, and adds this first line: `/* Generated from hub-kit/engine, edit there (then run: node ~/Projects/hub-kit/tools/build.js engines). */`
- In `index.html` it replaces only the text between `<!-- ENGINE:BEGIN css -->` and `<!-- ENGINE:END css -->` (and likewise `views` and `scripts`). Everything else stays the subject's. This is the same idea as the `HUB:BEGIN/HUB:END` markers.
- `--check` lists what would change without writing, as the shell build does.
- `node tools/build.js all` still builds only the family hub shells.

## 5. Order of work (one subject at a time)

For each subject: write `engine.json`, add the markers, build, run `node tools/validate.js courses/<course>`, serve with `python3 -m http.server`, and check home, a lesson, quiz, Mastery, games, flashcards, review, dictionary, exam practice, Study Cat, phone width (375 px, no sideways scroll), dark mode and the console. Compare the main pages with the version before the build. Commit in that subject repo, run `node tools/hub.js sync` in its family hub, validate, and run `node ~/Projects/hub-kit/tools/build.js all --check`.

1. **Eco**: closest to base (names only). Proves the build. Then sync `study-hub`.
2. **Micro**: base + Apply + formulas split. Sync `margo-hub`.
3. **Stats**: as Micro, plus official sheet images and "Seminar" wording. Sync `margo-hub`.
4. **Op Man**: as Micro, plus its own wording and `opman.js`. Sync `margo-hub`.
5. **Bio**: no path, no Apply; gets the exam best-score fix. Sync `study-hub`.
6. **Geo**: biggest jump (newer engine, parser fixes, day/night decision). Sync `study-hub`.
7. `hub-kit/base` built from the engine, `GUIDE.md` gets an engine section, `SHARED-SHELL-PLAN.md` "Later" marked done.

Nothing is pushed until you say so.

## 6. Decisions for you

1. **Day/night button.** Only Geo has one today: it lets you pick light or dark instead of following the phone.
   - (a) Give it to all six (recommended). Each subject saves the choice under `<prefix>.theme`.
   - (b) Keep it in Geo only.
2. **Approve the layout** (`hub-kit/engine/`, an `engine.json` per subject, the `formulas-data.js` split) and the order above.

## Follow-ups (not in this task)

- `geo-hub/firestore.rules` is older than the other five (rules only matter once deployed to Firebase).
- `AUTHORING.md` and `PROMPT.md` have also drifted between subjects; they could be built the same way later.
- Geo's lectures 1 to 6 are still JS files in `topics/`; the engine keeps supporting them.
