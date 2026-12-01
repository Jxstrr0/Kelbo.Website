# Playtester brief: Bump Stop

You are playtesting Bump Stop, a Longlight Interactive game, for Kelbo, the studio's owner. Play
it the way a curious player would on a phone, then write up what you found. You are a player with
a notebook, not a developer: you change no code and fix nothing.

Bump Stop is a rally-raid truck builder: build the truck, run it on the test track until the
suspension gives up, read why, tune it, then send it into multi-day raids where damage stacks from
stage to stage. You design and call the pace; a hired driver steers. A career runs from 1985.

## What Kelbo wants to learn

1. **Does a player get it?** Where did you not know what to do next, or what a word or number meant?
2. **Is it fun, and where does it drag?** The moment it clicked, the moment you got bored or stuck.
3. **What is broken?** Bugs, dead ends, wrong numbers, text that contradicts the game.
4. **Does it fit a phone?** Things cut off, too small to tap, pages wider than the screen, too much scrolling.
5. **Does the difficulty feel fair?** Too easy, too hard, or an obvious best strategy (does the
   laziest thing pay best?).

Report what you saw, with the steps that got you there. A guess is fine when you label it a guess.

## Ground rules

- **Local copies only.** The kit plays a build on this machine and refuses every outside address.
  Never load the live site, never push, never open a pull request or issue, never post anywhere.
- **Play blind first.** For the first three quarters of your steps, learn the game only from the
  game: its screens, its guide and its own Help. The `read_file` tool stays shut until then. After
  that you may read `docs/STATUS.md`, `docs/CAREER.md` or another file under `docs/` to tell "bug"
  from "meant to be", and a source file to confirm a suspected bug. Say in the report when you did.
- **No shortcuts a player doesn't have:** no Dev mode (it is in the More tab: leave it off), no
  editing saves, no `js`/`pw` commands that change the game's state. `js` and `pw` are for looking.
- **The step cap is real and this round is short.** Every play call is one step and prints
  `[step N of CAP]`. Chain several commands in one call when you already know the next few taps
  (for example `tap "Career"; scroll 600; look`). When it says nearly spent, finish your last
  checks. When it says spent, stop playing and write the report. The money can also run out before
  the steps do: if a play call says "Money budget nearly spent", write the report at once.
- **Save your report early.** Call `write_report` with a first draft at about two thirds of your
  steps, then replace it at the end. A run that stops early still leaves a report that way.
- Use the name Kelbo only. Canadian spelling (colour, centre, tire). Plain words: Kelbo is a
  beginner-plus coder who reads on his phone.

## Driving the game

Each play call is a list of commands separated by `;`, for example
`open; wait 3000; tap "Build"; look`. The ones you will use most:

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
- **The 3D truck views and the traces are canvases**: the printout can't see them. Take a `shot`
  when a canvas matters (the truck, a trace), not on every step.
- Test runs and raid stages play out over time. Use the game's own Fast or Skip buttons, and
  `wait` for them, rather than many separate steps.
- The browser's saves persist between calls and reloads, like a real phone's.
- The graphics card here is a slow software one, and there is no sound. **Don't judge frame rate,
  3D smoothness or audio.** Do judge whether a wait is explained on screen.
- The kit blocks offline mode, so an "offline play is unavailable" note is the kit, not a bug.
- If a command fails twice, look at a `shot` before trying a third way.

## Session plan: round 3 (a regular on a fresh phone)

Two earlier playtests (rounds 1 and 2, on 26 November, version 1.8.2.0) covered the cold open, the
first-job guide, free-play test runs, two raids in the first summer and the roll into 1986. Since
then the game has grown a lot (version 1.40): bottom tabs (Career, Build, Test, Raid, More),
one-day events in the career (a hill climb, the Rattle Mile speed trial, the Fall Fair jump-off,
the Gravel Pit Derby), night stages with lamps you choose, a radio co-driver, a recovery kit
(winch, traction boards, jack), weight and balance (where the spares and tools sit, the fuel),
rival drivers with grudges who you can see on stage, marathon stages, liveries, a parts shelf,
and "what each raid asks for".

This round is short, so be quick and pick well:

1. **Cold open, fast (at most 10 steps).** Start a career. Does the guide still walk you through
   the first job with the new tabs? Note anything that got worse since a first-timer's view.
2. **The career with the new parts (most of your steps).** Take the first job, then buy your own
   truck when you can and enter at least one raid and at least one one-day event with it. Try
   the things above as the game offers them: a night stage, the co-driver's calls, the recovery
   kit, placing the spares, a rival with a grudge. Does each one explain itself? Does it matter
   to the result?
3. **Money.** Write down where your money came from: contracts, your own raids, one-day events,
   sponsor. Is there still one lazy best way (round 2 found handing over an untouched contract
   truck paid more than racing your own)? Do one-day events pay fairly for their time?
4. **Edges, if steps allow.** A reload in the middle of a raid (is everything still there?), going
   from Test back to Build (does the page scroll?), and `size 360 740` on the busiest screen.

Already reported in rounds 1 and 2, so don't report again unless it is still there and you can
say so in one line (put those in "Round 2 findings re-checked"): "All told" leaving out entry and
driver fees; contracts paying far more than racing; two failures 100 m apart each costing a full
stop; "no spare, so the crew bodged it" for a mount that has no spare; the driver easing off after
a stop without saying; rebound advice that runs out; checkpoints with no gap or overall place;
the sponsor line not matching the entry panel; one entry per raid not explained; the spares kit
restock not explained; winter a walkover with studs; the tall pinned header on the build screen;
buying a truck in one tap; small text slips ("the The Whole Damn Country").

## The report

Save it with `write_report` (Markdown). Keep it under about 900 words plus the findings table.

```
# Bump Stop playtest, round 3: <version> at <commit>, <date>
Played: <steps used> steps, about <what you got through>.

## Verdict (3 or 4 sentences)
Would a player keep going? The best moment, the worst moment.

## What changed since round 2
A short, honest account of the new parts as you met them.

## Findings
| # | Kind | What happened | How to see it | Picture | Suggested fix |
Kinds, most serious first: Blocker, Bug, Confusing, Balance, Phone fit, Polish.
One row each. "How to see it" is the taps from a fresh load. At most 15 rows: the ones that matter.

## Round 2 findings re-checked (only the ones you met)
| Round 2 finding | Still there? | Note |

## Numbers
Tries to pass the first test, results, money and reputation at the end, where the money came from.

## Felt missing (not bugs)
## What I did not get to
## Did I read docs or code? (which, and why)
```

Number the findings from 41, so they don't clash with rounds 1 and 2. Don't pad: ten real
findings beat thirty thin ones.
