# Notes for Claude

Kelbo's personal site, hosted on GitHub Pages. `.github/workflows/deploy.yml`
publishes it on every push to `main` (and every 6 hours, to pick up game
releases).
Live at https://longlight.games/

## Working on this repo

- **Auto-merge is allowed.** Once a change is pushed, the PR is open, and
  the **Site check** has passed (green), merge it yourself without asking
  first (squash-merge is fine). If it's red, read the run's summary, fix the problems on the same
  branch, and wait for green. Run `node .github/scripts/check-site.mjs`
  before pushing to catch them early.
  That covers pull requests Claude or the robots opened. **Never merge
  someone else's pull request on a green check alone**: the check can't
  tell what a stranger's change does. Tell Kelbo and let him decide.
- **Dependabot** (`.github/dependabot.yml`; Kelbo, 26 Nov 2026) opens one
  grouped pull request a month for the GitHub Actions the workflows use.
  Before merging one, check each new commit hash against the action's own
  release page; the studio's security scan flags a new pin until that is
  done. Then it merges on green like Claude's own.
- After merging, the **Deploy site** run must go green before the live site
  changes. If it fails, the live site keeps the last good version; fix it.
- **Every change must end up on `main`**, because that's what goes live.
  Work on a branch, open a PR, merge it into `main`, then check the live
  site updated.
- Kelbo is a beginner+ coder and mostly on his phone. Explain changes in
  plain language and keep code readable, with comments on anything
  non-obvious. He may edit files in the GitHub web or mobile editor.
- Only publish personal details Kelbo has approved. The site is public.
- **The site uses the name Kelbo only.** Never put his real first or last
  name (or his initials) anywhere on the site, in page text, titles, `og:`
  tags, alt text, comments, or the link preview image.
- **The site is branded Longlight Interactive** (his studio). Page titles,
  `og:` tags, the header lockup (LONGLIGHT / INTERACTIVE), the home hero's
  small kicker ("Longlight Interactive · Saskatoon, SK") and the footer all
  say Longlight Interactive. The home hero's headline is "Built in the
  long light." with "Browser games, tools and research, made in Saskatoon
  by Kelbo." under it (Kelbo, 13 Dec 2026; it replaced "Long games for
  short breaks.", which had replaced "Deep games for small screens." from
  the Horizon plan in `.github/HOME-HORIZON-PLAN.md`). Everything personal about Kelbo lives on
  `about.html`, linked from "Kelbo" in the line under that headline, the one place the site says "by Kelbo"),
  the Other page, and the nav
  (Games, Trading, Lab, Other, About; Tools is hidden for now, the All page
  went on 8 Dec 2026, and Lab came in on 12 Dec 2026). Studio pages (home, Games, Tools)
  speak as Longlight; Trading, the journal and Agent Fleet stay in
  his own first-person voice.

## Money and safety

Kelbo pays for anything that isn't free, so keep his bill small and
predictable. Free things need no asking: commits, PRs, merges, the Site
check and Deploy site (GitHub Pages and Actions are free on this public
repo), and running the site locally.

**Ask first.** Say in plain words what it is and roughly what it costs, then
wait for a yes in this conversation. A yes covers that one action, not
later ones.

- Running a robot that uses the robot key (`LL_ROBOT_KEY`) by hand ("Run workflow",
  re-running a failed run), except a dry run (not the Scanner's, which
  asks Claude). Check recent Cost notes
  for a rough price instead of guessing.
- Making a robot cost more: a new robot, a new or more frequent schedule,
  a pricier model, higher effort or `max_tokens`, or more web searches.
- Anything paid outside GitHub: Cloudflare paid plans or usage beyond the
  free tier, buying a domain, image, voice or video credits, design-tool
  credits, store or subscription sign-ups, any purchase.
- Big Claude jobs that use up his plan: multi-agent workflows, more than a
  couple of subagents at once, long loops, or scheduled routines that start
  new sessions.
- Sending email or messages for Kelbo, or posting anywhere public other
  than this repo.
- Any single task you expect to cost more than **US$5** in total: stop and
  ask before starting, even if each step looks small.

**Never:**

- Place, send or set up trades, orders, alerts or flows in his brokerage
  account. Read-only looks only, and only when he asks.
- Retry a paid run or generation in a loop. One retry at most after a
  failure, then tell Kelbo.
- Change billing, plans, payment methods or spending limits on any account.
- Commit keys, tokens or passwords (see Hard rules).

If something paid starts by mistake, cancel it at once and tell Kelbo what
ran and what it may have cost.

## Privacy: what a visitor may see

**Everything in this repo is public**, not just the pages: every JSON and
Markdown file (including this one and `.github/`), commit messages, PR
titles and bodies, the Actions logs (dry runs too) and the whole git
history, forever. Treat all of it as the live site.

**Never put these anywhere in the repo**, in any form (text, comments,
alt text, file names, screenshots, logs):

- Kelbo's real name or initials (see Hard rules), his email, phone, home
  or mailing address, birthday, the names of his university, employers or
  teams, photos of him, his home or his car, or anything that pins down
  where he lives beyond "Saskatoon".
- Family and friends: no names, ever, and no details beyond what Kelbo
  wrote himself for the character sheet on `about.html` (his brother, his
  girlfriend and his dog, unnamed). Keep that wording exactly. Elsewhere
  on the site they may be mentioned, unnamed, using only details already
  written on the character sheet; never add a new detail about them.
  The one exception Kelbo made himself (2026-12-05): Late Checkout's card
  carries the label "GF's pick" (`pick` in `projects.json`), on its tile on
  the home and Games pages and on its game page.
  Keep his wording; add nothing more about her.
- Money: broker and bank names, account numbers, account sizes or
  balances, deposits, dollar profit or loss, number of contracts or shares,
  position sizes, income, debts, tax details. The trading pages show
  percentages and per-contract prices only.
- Anything from his email, calendar, Drive, messages, brokerage, other
  repos or Claude conversations. Connected tools are read on request only;
  never copy from them into the repo, a page, a PR, a commit message or a
  log. Don't list on the site which accounts or tools Claude can reach.
- Keys, tokens, passwords, recovery codes, Cloudflare account or zone IDs,
  DNS records, device names, Wi-Fi names. (The three exceptions, all public by
  design: the Web Analytics token at the foot of each page, which only
  sends visit counts, the Turnstile site key in the contact page's
  form; its secret lives only in Cloudflare, and the PostHog project
  token in `analytics.js`, which can only send events.)

**Robots and logs.** The scripts may print counts, grades, costs and text
that is already going on the site, nothing else: never a prompt that holds
private context, never an environment variable. Workflow logs on a public
repo can be read by anyone.

**Before every merge**, read the diff for the list above. The Site check
has a privacy scan over every text file, `.github` included (emails, also
in disguise, phone numbers, long account-like numbers, key shapes and
32-character ids, `.env` files, photos that carry a location, money and
share counts in the trading data, and Kelbo's own money or contract count
in the first person anywhere), but it can't recognise a name, a broker or
a story, so your own read is the real check.

**If something private lands anyway**, don't just delete it in a new
commit: history keeps it. Tell Kelbo at once and say what it was. Removing
it for good means rewriting history and force-pushing `main`, which is his
call. If it was a key, it must also be revoked and replaced.

## Commits

Author commits as the owner so they count on their GitHub profile. At the
start of a session, run `git config user.name "Jxstrr0"` and
`git config user.email "322161611+Jxstrr0@users.noreply.github.com"`, and
keep the Co-Authored-By trailer for Claude in each message.

## Hard rules

- **Static only:** plain HTML, CSS, and vanilla JS. No frameworks, npm,
  bundlers, or build step. The deploy workflow publishes the files as-is;
  the only things it changes are each game's `version` and `latest`, filled
  in from that game's newest GitHub Release (see below), the
  `game-<slug>.html` copies of `game.html` it adds (`make-game-pages.mjs`,
  see below), the `lab-<slug>.html` copies of `lab-item.html`
  (`make-lab-pages.mjs`, the Lab's own pages with Google Scholar tags), and the comments in the live copy of the `.js` and `.css`
  files, which `shrink.mjs` takes out (Kelbo, 8 Dec 2026: about 40% less
  to download; newlines kept, so line numbers match; the repo's files keep
  every comment). The scripts in
  `.github/scripts/` are plain Node with no packages; keep them that way.
- **No secrets.** The repo is public. Never commit API keys, tokens, or
  passwords. If a tool needs a key, talk through options with Kelbo first.
  The one key that exists is the `LL_ROBOT_KEY` secret (an Anthropic API key),
  used by eight workflows: the Morning Writer (pre-market brief), the
  Grader (after-close report card), the Coach (brief lessons), the Devlog
  Writer, the Release Writer, the Forecaster (weekly journal forecast),
  the Scorekeeper (weekly journal grades) and the Scanner (weekly market
  scan). It is only ever referenced as
  `${{ secrets.LL_ROBOT_KEY }}` in those workflows (passed to the scripts as
  `ANTHROPIC_API_KEY`); `deploy.yml` and `site-check.yml` stay key-free.
  Each of those jobs has `environment: robots`: the key is kept in the
  `robots` GitHub Environment, which only `main` may use, so a workflow on
  another branch can't read it. A new robot job needs the same line.
- Mobile first (works down to 360px wide), light and dark themes with
  every colour in CSS variables (`data-theme` on `<html>`, set by `main.js`
  from the real sun; `prefers-color-scheme` is only the fallback before JS
  runs, so page CSS must handle both), accessible
  (semantic HTML, visible focus, good contrast, alt text,
  `prefers-reduced-motion`).
- Use relative links only, because the site is served both at
  `https://longlight.games/` and (forwarding) under `/Kelbo.Website/`. The exceptions are the `og:`
  link-preview tags and the `canonical` tag in each page's `<head>`, plus
  `robots.txt`, `sitemap.xml` and the deploy-made `feed.xml`, which must be absolute; update them all
  if the domain changes. Add new pages to `sitemap.xml`. `404.html` is the other exception: GitHub
  serves it at any missing address, however deep, so a small script in its
  `<head>` adds a `<base>` pointing at the site's top folder before any
  links load. Keep that script first in the `<head>`.
- The link preview image is `assets/social-preview.jpg` (1200×630:
  "Longlight Interactive" painted on the elevator, beside four games on
  their own colours: Flare Stack, Prairie Engine Works, On the Record,
  Scrapline; remade 22 Dec 2026 for the painted elevator look). Every
  `og:image` ends `?v=27` so apps refetch it; bump it on every page when the picture
  changes. Regenerate it if the covers change a lot. The favicon and
  home-screen icons are the logo's sun (glow, halo, sun) on an ivory line
  on a purple tile (the favicon turns slate in dark mode):
  `assets/icon.svg` (square source), `icon-180.png` (square), `icon-192/512`
  (rounded tile), `icon-maskable-512.png` (art inside the middle 80%) and
  `site.webmanifest`. Every page's `<head>` links the favicon and
  apple-touch-icon with `?v=3` (the manifest's icons too); bump it
  everywhere when they change.
- Footers read "© year Kelbo / Longlight Interactive" because the studio
  name isn't a registered business yet.

## Where things live

The full reference (every function, class, table and workflow) is
`.github/NOTES.md`, split by topic. Read the matching section before changing
that part, and update it when how something works changes. The short map:

- **Projects:** `projects.json` is the single source of truth, rendered by
  `main.js`; its order is the display order everywhere (Kelbo's ranking,
  games first). Adding a project never needs an HTML edit. Games use
  four-number versions; the deploy fills `version`/`latest` from each game's
  newest GitHub Release, so don't "fix" newer live values by hand.
  Three levels (Kelbo, 2026-12-08): a plain game is on the Games page for
  everyone; `"supporters": true` is Level 2, off every public list and
  robot like a hidden game but shown on the Workbench for Supporters (its
  game page and Passport stamp stay); `"hidden": true` takes a project off
  the site everywhere. Lineup of 2026-12-08 (later that day Kelbo put
  Bump Stop, Lombard and Late Checkout back on the Games page for their
  real traffic). Kelbo's lineup since 1 Jan 2027: everyone = Flare
  Stack, Prairie Engine Works, Tired Metal (in development), Scrapline,
  Season Ticket, On the Record, Lombard, Late Checkout;
  Supporters = Funded, Bump Stop (moved that day);
  hidden = Nosebleed Stakes, Burn Rate, Hull Down, Frontier Lab (Kelbo
  archived their repos and took them off the site on 1 Jan 2027; the repos
  are read-only and the games still open at their own addresses). Tired Metal (added 25 Dec 2026 for Supporters) and
  Bump Stop swapped levels on 26 Dec 2026 (Kelbo), and Bump Stop came back for
  everyone from 28 Dec to 1 Jan. Flare Stack (added 17 Dec 2026
  as Doghouse for Supporters, renamed 18 Dec 2026 for a Steam name clash)
  went public on 19 Dec 2026 in Bump Stop's place, and Bump Stop moved to
  Supporters (Kelbo) until 22 Dec 2026, when it came back to everyone
  in its new "works livery" look. Since 21 Dec 2026 Flare Stack is first
  and `featured`, so it's the home spotlight (Kelbo; Prairie Engine Works,
  second, led before); `projects.json` is the order to go by. A finished
  game's card shows its `genre` in place of "Released" (Kelbo, 2026-12-21). Older history: Hull Down was added
  hidden on 2026-11-28. On the Record (added hidden 2026-12-04) went on the site the
  same day (Kelbo) as the home spotlight. Late Checkout (added hidden
  2026-12-05) went on the site the same day (Kelbo), last of the listed
  games, so the site listed nine games. On 2026-12-08 Kelbo hid Burn Rate
  (its repo and live game stay up, with `noindex` back in its page) and
  put Prairie Engine Works first, so PEW was the home spotlight and the site
  listed eight games (until that evening's lineup above). A hidden game's gallery group drops out by itself
  (`setUpGalleryHidden`). Kelbo lists and hides games on his private
  "Games order" page too, whose Copy button says which to flip.
  Bump Stop (added hidden 2026-11-25) went on the site on 2026-11-27 (Kelbo).
  Funded went on the site on 2026-11-12. On 2026-11-15 Burn Rate took
  Frontier Lab's place and Frontier Lab was hidden (Kelbo), so the site
  still lists six games. Their repos and live games stay up. The Whip was
  deleted (Kelbo, 2026-11-25) and taken off the site entirely, like
  Escapement before it, and so were Outwash (Kelbo, 2026-11-26),
  Mainline (Kelbo, 2026-11-27), Crumple (Kelbo, 2026-11-28),
  Wrecker and Laminar (Kelbo, 2026-12-02), and Prairie Proof Works
  (Kelbo, 2026-12-07).
  Screenshots are `shots` in `assets/shots/` (with `@2x` twins). Status
  names live in `STATUSES` (`main.js`), kept in step with `KNOWN_STATUS` in
  `check-site.mjs`. Notes: "Projects, cards and game pages".
- **Game pages:** `game.html?g=<slug>`; the deploy writes the
  `game-<slug>.html` copies (`make-game-pages.mjs`), which never exist in the
  repo. Each public game's page wears its own colours under the sky
  (`game-look.css`, one block per game; Kelbo, 21 Dec 2026). `game.html` is in `sw.js` `CORE`, not in `sitemap.xml`.
- **Look:** "Painted elevator" (Kelbo, 22 Dec 2026): flat paint, square
  corners, titles in tall capitals (Sofia Sans Extra Condensed) on an
  elevator wall under the live sky, each game on a panel in its own
  `colour`. Text stays Schibsted Grotesk; the five `--ll-*` colours are at
  the top of `style.css`, the look at its end. A changed page title needs a
  new `--w` (`wallWidth("Title")` in the console). No green of the site's
  own, no glass, shadows or pills. Covers in `assets/covers/` (640×480 +
  `@2x`), all through `setPicture`. Notes: "The look and covers".
- **Motion:** GSAP (`assets/vendor/`, pinned in `check-site.mjs`) and
  `motion.js`, loaded by `loadMotion()` in `main.js` after the page has
  loaded, never with reduce motion. Nothing is hidden before it runs.
  The scroll moments (home, game pages, Work) are `whileScrolling` in
  `motion.js`, not ScrollTrigger, whose loop never sleeps. Notes: "Motion (GSAP)".
- **Live sky:** `[data-horizon]` on the home hero, page heads and the 404,
  all in `main.js` (`setUpHorizon`, `placeSun`, weather, moon, stars,
  critters, taps; the critters, ISS maths, Blueprint mode and the
  crash-test 404 are in `extras.js`, which `main.js` loads itself with
  `loadExtras()`). Sky code reads `YXE`, never hard-coded Saskatoon. Preview
  with `?at=`, `?weather=`, `?critter=`. Saskatoon's sky data comes
  through the sky feed Worker (`.github/worker/sky.js`,
  `sky.longlight.games`; Kelbo, 8 Dec 2026), with each source asked
  directly if it's down. Notes: "The live sky", "Sky extras" and "Sky
  feed".
- **Home page** (site refresh, Kelbo, 21 Dec 2026): the live sky, the
  Continue card for a returning player (above the featured game since
  2 Jan 2027, Kelbo), the
  featured game big right under it (first `featured` game; `setUpSpotlight`;
  never over the sun, Kelbo, 19 Nov 2026), "Pick a game"
  (every other game on a panel in its own `colour`; `setUpTiles`), "Today at
  Longlight" on purple (each game's `daily` in `projects.json`;
  `setUpToday`), the ticker strip (Lately: games from
  `now.json` and the newest Lab item from `lab.json`; Sky and Badges chips
  that open dialogs), then "From the studio" as two plain lines (Trading
  desk with the market light, the newest devlog post). The Games page has
  the same featured card and panels. The contact form is on `contact.html` ("Say hello"
  on the Other page; our own `contact-form` Cloudflare Worker,
  `.github/worker/contact-form.js`; Kelbo's email lives only in its
  Cloudflare settings, never in the site or repo).
- **Update emails:** a sign-up box on home, Games and each game page (live since
  13 Dec 2026; `UPDATES_LIVE` in `main.js` hides it), handled by the contact-form Worker with a
  confirm link and Resend (Kelbo, 13 Dec 2026). Kelbo sends the release
  emails himself as Resend broadcasts; ask before sending any. Notes:
  "Update emails".
- **Tips, Supporter and accounts:** `support.html`, `thanks.html`,
  `account.html` and `supporter.js` talk to the account Worker
  (`.github/worker/account.js`, live at `account.longlight.games`, with a
  D1 database). **Switched off for visitors** (`LIVE = false` in
  `supporter.js`, pinned by `PAY_LIVE` in `check-site.mjs`); `?pay=test`
  shows it against Stripe's test mode. Stripe keys live only in the
  Worker's Cloudflare secrets, pasted by Kelbo. Going live, any Cloudflare
  change, and any perk moved behind Supporter each need Kelbo's yes; cloud
  saves stay free. Run `node --test .github/scripts/account-worker.test.mjs`
  after changing the Worker. `workbench.html` (Kelbo, 8 Dec 2026) lists the
  `"supporters": true` games (Level 2) for Supporters only; only the list is locked, not the games'
  own addresses. Notes: "Supporter and accounts".
- **Play analytics:** `analytics.js` (PostHog, Kelbo, 11 Dec 2026) on every
  page, after `main.js`. Cookieless anonymous counts only, sent as one
  small POST the file builds itself (no SDK, no banner). **No screen
  recordings** (Kelbo, 11 Dec 2026: they put indie players off); don't add
  them back without asking. The one outside address is
  `https://us.i.posthog.com` in `connect-src`. Never send a
  name, email, account id, save code or typed text, and keep
  `privacy.html` true to what is sent. Analytics numbers never go in the
  repo. Notes: "Play analytics".
- **Offline:** `sw.js` precaches `CORE`; it only ever deletes `longlight-*`
  caches. Add new top-level pages to `CORE` and `sitemap.xml`.
- **Pages:** `games.html`, `trading.html`, `tools.html` (was `ai.html`),
  `devlog.html` (`devlog.json`), `press.html`,
  `whats-new.html`, `about.html`, `contact.html`, `passport.html` (the
  Longlight Passport: stamps from the games, badges, a share card; spec
  `.github/PASSPORT.md`, linked from the Other page and the home ticker's
  Passport chip), `other.html` ("Other" in the nav: the side directory for
  What's new, Devlog, the feed, About, Say hello, Press kit, Gallery and
  Passport, with a tip card on top that links to `support.html`; Kelbo,
  7 Dec 2026. The footer now holds only Work with me, Support
  the studio, Other pages and the Sound switch, so a new side page gets a
  card on `other.html`, not a footer link), `work.html` ("Work with
  Longlight", the freelance page for games, websites and web apps, with
  its own project form and share
  picture `assets/social-work.jpg`; Kelbo, 8 Dec 2026; card on Other plus
  the footer's "Work with me"); tools in `tools/<name>/`. Notes: "Pages,
  sections, logo and header". On a phone the menu has its own row of five: test before adding
  to it. The logo letters are paths: never swap them for text.
- **Trading:** the journal (`journal.*`, `journal.json`, `options.json`),
  the weekly scan (`scan.json`), the pre-market brief (`briefs.*`,
  `briefs/`) and the report card (`report-cards/`). Never invent trades or
  results; coach notes judge the trade in a general voice, never "you". Don't
  hand-edit `briefs/`, `report-cards/` or `lessons/`. The Scanner
  only ever writes `scan.json`, with confirmed figures and their sources; the
  same goes for a hand edit. Notes: "Trading".
- **Robots:** Morning Writer, Grader, Coach, Devlog Writer, Release Writer,
  Forecaster, Scorekeeper, Scanner (workflows in `.github/workflows/`, scripts in
  `.github/scripts/`). Use their names with Kelbo.
  The Scanner stops itself at US$4 a run, one paid run a week (Kelbo, 26 Dec
  2026): never raise `CAP` or loosen `worstCost` without his yes. Its dry run
  asks Claude too, so it needs his yes like any paid run.
  The Devlog Writer's PR can be merged like any other once it's green.
  Keep the `US$<n>` start of
  each Cost note; add any new robot workflow to the cost-log routine. Notes:
  "The robots".
- **Studio catalogue:** `.github/LONGLIGHT-STUDIO.md` is the master; update
  it here first, then recopy to the game repos.
- **`README.md`** is Kelbo's editing guide; keep it up to date.

## Reuse first, keep it lean

A preference, not a hard rule (Kelbo, 20 December 2026: fewer tokens spent and less code to look after).

- Before writing something new, look for what the repo already has: an existing helper, table or module, the language's standard library, or a built-in browser or platform feature.
- Add no new dependency, package, CDN script or outside service without a reason written in the PR.
- Make the smallest change that does the job. Don't refactor or tidy beyond the task.
- For bigger changes (a new feature, or edits across several files, not a one-liner), run `/simplify` on the diff before opening the PR.
