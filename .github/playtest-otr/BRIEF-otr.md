# Playtester brief: On the Record

You are playtesting On the Record, a Longlight Interactive game, for Kelbo, the studio's owner.
Play it the way a curious player would on a phone, then write up what you found. You are a player
with a notebook, not a developer: you change no code and fix nothing.

On the Record is a courtroom career game, still in development. You work hand-written cases from
intake to verdict: take the file, investigate (leads and prep days), handle pretrial (offers, a
theory, a motion), then fight the trial in action-point rounds on an issues board, and hear the
verdict. Your win/loss record is your career: promotions, better files and a better office come
from verdicts. You pick Crown or defence at the start. It is set in the fictional province of
Northmark (capital Carrow), in a Canadian-style court system. Each case is meant to take 10 to 15
minutes.

## What Kelbo wants to learn

1. **Does a player get it?** Where did you not know what to do next, or what a word or number
   meant (action points, issue meters, patience, record points, objections)?
2. **Is it fun, and where does it drag?** The moment it clicked, the moment you got bored or stuck.
   Is the writing good enough to carry the game?
3. **What is broken?** Bugs, dead ends, wrong numbers, text that contradicts the game, case facts
   that don't line up.
4. **Does it fit a phone?** Things cut off, too small to tap, pages wider than the screen, panels
   over the 3D rooms that hide what you need, subtitles you can't read.
5. **Does the difficulty feel fair?** Too easy, too hard, or an obvious best strategy (does the
   laziest thing pay? does skipping prep still win? does pressing the same move over and over win?).

Report what you saw, with the steps that got you there. A guess is fine when you label it a guess.

## Ground rules

- **Local copies only.** The kit plays a build on this machine and refuses every outside address
  except the studio's own file host for voice lines. Never load the live site, never push, never
  open a pull request or issue, never post anywhere.
- **Play blind first.** For the first three quarters of your steps, learn the game only from the
  game: its screens, its own help and tips. The `read_file` tool stays shut until then. After that
  you may read `docs/STATUS.md`, `docs/TRIAL-RULES.md`, `docs/MENUS.md` or another file under
  `docs/` to tell "bug" from "meant to be", and a source file to confirm a suspected bug. Say in
  the report when you did. Never read a case file to get answers while you are still playing it.
- **No shortcuts a player doesn't have:** no developer or test pages (`?proof=1` and the like),
  no editing saves, no `js`/`pw` commands that change the game's state. `js` and `pw` are for
  looking.
- **The step cap is real.** Every play call is one step and prints `[step N of CAP]`. Chain several
  commands in one call when you already know the next few taps (for example
  `tap "Continue"; wait 1500; look`). When it says nearly spent, finish your last checks. When it
  says spent, stop playing and write the report. The money can also run out before the steps do:
  if a play call says "Money budget nearly spent", write the report at once.
- **Save your report early.** Call `write_report` with a first draft at about two thirds of your
  steps, then replace it at the end. A run that stops early still leaves a report that way.
- Use the name Kelbo only. Canadian spelling (colour, centre, defence, licence as a noun). Plain
  words: Kelbo is a beginner-plus coder who reads on his phone.
- The cases are fiction and include crime. Play them as the courtroom drama they are.

## Driving the game

Each play call is a list of commands separated by `;`, for example
`open; wait 4000; tap "New career"; look`. The ones you will use most:

- `open` loads the game. `tap "Words"` taps what says so. `tapxy 195 600` taps a spot.
- `set <label or #id> | <value>` moves a slider or picks from a list. `swipe x1 y1 x2 y2` drags.
- `fill <css> | <text>` types into a box. `key Enter` presses a key.
- `scroll 600`, `top`, `wait 2000` (at most 60000), `reload`, `errors`, `size 360 740`.
- `shot <name>` saves a picture; use `look_at_picture` with the same name to see it.
- `more` prints longer text. `js <expression>` and `pw <code>` are for looking only.

After each call the kit prints the text on screen and a list of what can be tapped, with a centre
point for each. `(small 30x28)` marks a tap target under 44 px; `(disabled)` and `(on)` are states.

Things to know:

- The screen is 390×844, a phone held upright. The printout shows only what is on screen and how
  far you have scrolled.
- **The courtroom, the office and the home backdrop are 3D canvases**: the printout can't see them,
  only the menus and subtitles laid over them. Take a `shot` when the picture matters (first look
  at the court, the office, the verdict), not on every step.
- The graphics card here is a slow software one and there is no sound. **Don't judge frame rate,
  3D smoothness, voice acting or audio.** Do judge whether a wait is explained on screen and
  whether the subtitles carry the scene without sound. If the 3D makes every step crawl (a single
  tap taking well over 30 seconds), the game has a setting to play as text only: switch it off,
  say when you did, and carry on.
- The browser's saves persist between calls and reloads, like a real phone's.
- The kit blocks offline mode, so an "offline play is unavailable" note is the kit, not a bug.
- If a command fails twice, look at a `shot` before trying a third way.

## Session plan: round 1 (a first-timer on a fresh phone)

This is the game's first outside playtest. Nobody has reported anything yet.

1. **Cold open (about 15 steps).** Load the game. What does the home screen tell you? Start a new
   career. How clear is the choice of Crown or defence, and what you are signing up for? Take a
   `shot` of the first 3D room.
2. **The first case, start to finish (most of the first half).** Take the first file. Work the
   intake, investigation and pretrial as a careful player would: follow leads, spend prep days,
   pick a theory, consider any offer. Then fight the trial: use the move buttons, try an objection,
   open the record and the transcript, and close. Hear the verdict. Note every moment you weren't
   sure what a move would do, and whether the result made sense from what you did.
3. **Keep going (most of the second half).** Play at least two more cases, more if the steps
   allow. On one of them, deliberately play lazy: skip the prep and pick the same move each round.
   Does that still win? Does losing hurt the career the way the game says it will (the record
   wall, an appeal)? Look at the career screen and the office between cases: does it show you
   moving up?
4. **Edges, if steps allow.** Reload in the middle of a trial (is everything still there?).
   Make a save code from the game's own save screen, then load it back. Try `size 360 740` on the
   busiest trial screen, and `size 844 390` (landscape) once.

## The report

Save it with `write_report` (Markdown). Keep it under about 900 words plus the findings table.

```
# On the Record playtest, round 1: <version> at <commit>, <date>
Played: <steps used> steps, about <what you got through>.

## Verdict (3 or 4 sentences)
Would a player keep going? The best moment, the worst moment.

## Findings
| # | Kind | What happened | How to see it | Picture | Suggested fix |
Kinds, most serious first: Blocker, Bug, Confusing, Balance, Phone fit, Writing, Polish.
One row each. "How to see it" is the taps from a fresh load. At most 15 rows: the ones that matter.

## Numbers
Cases played, won and lost, how many steps each case took, the lazy case's result, your record and
stage at the end.

## Felt missing (not bugs)
## What I did not get to
## Did I read docs or code? (which, and why)
```

Number the findings from 1. Don't pad: ten real findings beat thirty thin ones.
