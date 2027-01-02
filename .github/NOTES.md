# Longlight site: detailed notes

The full "where things live" reference for Kelbo.Website, moved out of
`CLAUDE.md` (which loads on every turn) so it's read only when a task touches
that part. It lives in `.github` so the site never publishes it. When a
change alters how something works, update the matching section here; keep
the short map in `CLAUDE.md` in step if a file or rule moves.


## Projects, cards and game pages

- Addresses in `projects.json` and `now.json` (links, covers, clips,
  screenshots) are only used when they are `https://...` or a file on the
  site (`safeAddress`, `cleanProject` in `main.js`); anything else is
  dropped. The Site check also rejects a `now.json` link that isn't one.
- **Tighter since 30 November 2026** (a test planted 32 bad values in the
  game list and the Passport registry; the Site check caught 19, now 31;
  the 13 it missed did nothing on the pages, which write these words as
  plain text). In `projects.json` a full address in `link` must be
  `https://` on `longlight.games` or one name in front of it (no
  look-alike host, no plain `http://`), `code` must be
  `https://github.com/Jxstrr0/<Repo>` or empty, and no text may hold a `<`
  or `>` (`latest` is left out: the deploy copies it from a game's release
  title). In `passport/registry.json` no text may hold one either, `accent`
  must be `#` and six letters or numbers, and `stampKey` must end
  `-passport` or `.passport` and belong to one game only. The one plant
  still let through is a hidden game added to the registry: that is by
  design, since the registry lists hidden games and the Passport takes
  `hidden` from `projects.json`.
- `projects.json` is the single source of truth for projects. `main.js`
  renders it. Its order is the display order everywhere (Games, Projects,
  What's new, the home grid, "More games"): Kelbo's own ranking, games
  first. Kelbo's lineup (2027-01-01), in three levels: everyone, Flare
  Stack (the home spotlight, the first `featured` game), Prairie Engine
  Works, Tired Metal (in development), Scrapline, Season Ticket, On the
  Record, Lombard, Late Checkout; Supporters
  (`"supporters": true`, the Workbench), Funded and Bump Stop (moved there on
  1 Jan 2027); hidden, Nosebleed Stakes,
  Burn Rate, Hull Down, Frontier Lab. Kelbo archived those four repos and
  took the games off the site on 1 Jan 2027. Their addresses, saves and
  Passport bridges were left alone: an old link to a game page lands on
  "Game not found" with a way to the Games page, and a stamp already in
  someone's Passport stays on their phone but isn't shown or counted. Flare Stack (added
  17 Dec 2026 as Doghouse for Supporters, renamed 18 Dec) went public on
  19 Dec in Bump Stop's place, and Bump Stop moved to Supporters; it came back
  to everyone on 22 Dec. On 26 Dec it swapped levels with Tired Metal (added
  25 Dec for Supporters); Kelbo turned the Release Writer on for it that day.
  On 28 Dec Bump Stop came back for everyone, until 1 Jan 2027. `genre` (32 letters at most) is
  the pill on each finished game's card, on home and the Games page, in
  place of "Released" (`cardPill`; Kelbo, 21 Dec 2026). A game still in the
  works keeps its status pill, with the genre as the small line at the
  foot of its row (`.shelf-row__genre`). check-site refuses an empty or
  long genre. `age` is our own guess at an age rating (Kelbo, 23 Dec 2026),
  one line above Play on the game page, worked out from ESRB's public guide.
  Keep "not official" beside it, and don't use ESRB's names or icons: they are
  trademarks that need written permission. A `supporters` game is treated like a
  hidden one everywhere public (the Games page, the home page, What's new,
  the feed, the Now strip, the Release Writer, the Devlog Writer, the
  gallery and the press fact sheet) but keeps its game page and its
  Passport stamp (both with Play locked to Supporters, `askSupporter`), and
  shows on the Workbench. A game can't be both. A hidden game's gallery group is hidden in the browser by
  `setUpGalleryHidden` (`main.js`), so the HTML keeps every group. The art gallery (`gallery.html`) and the
  Passport's `passport/registry.json` list their games in the same order.
  `.github/scripts/reorder-games.mjs "Title" "Title" ...` (every game,
  hidden ones too, top to bottom) moves them in all three files at once
  and stops without writing if a title is missing, unknown or doubled;
  with no titles it prints the current order. Kelbo picks the order on
  his private "Games order" artifact, whose Copy button gives that list;
  refresh the artifact's built-in list when a game is added, hidden or
  shown. Since 2026-12-08 the page also has a Listed / Hidden switch per
  game; flipping one means setting `hidden` here as well as reordering. Nothing sorts by progress except the
  Projects page's filter buttons (`sortByProgress`). Adding a project should never need an HTML edit. Each project
  can carry a `version` ("1.4.0.0", no "v") and `latest` (what changed),
  shown as "v1.4.0.0 · Added night mode" under the summary; either may be
  "". Every game uses four numbers, Major.Minor.Patch.Build (Kelbo's rule,
  November 2026; check-site warns on fewer, `fourPart` in sync-releases
  pads older tags). A version may only hold numbers and dots: the Site
  check fails on anything else, and `sync-releases.mjs` skips a release
  whose tag isn't one to four short numbers. A release's title is tidied
  before use (`tidy`: control and text-flipping characters out, one line,
  140 characters at most). A title that is only the game's name and a
  number, or a bare word like "update" (`saysSomething`), gives way to the
  first line of the release notes (`firstNote`); if that says nothing
  either, `latest` is left blank and Lately skips the game.
  For games whose `code` repo has GitHub Releases, the deploy fills these
  in from the newest release (tag `v1.4.0.0` → `"1.4.0.0"`, release title →
  `latest`), so the live values can be newer than this file. Don't "fix"
  that by hand. Prefer publishing a release in the game's repo; editing
  them here is the fallback for games without releases. Every
  game publishes its own: `publish-release.yml` in each repo
  (key-free) makes release `v<VERSION>` on a push to `main` when that
  version has none, titled from the `x.y.z.w: summary` merge commit.
  It can also carry `shots` (`[{src, alt}]`, files in `assets/shots/`,
  about 360px tall JPG, under 40 KB, plus an `@2x` twin about 720px tall
  under 90 KB): `renderProject` makes a closed
  `<details class="shots">` "Screenshots (N)" with a scroll-snap strip of
  lazy images, all `12rem` tall so portrait and landscape mix. Hidden on
  the home grid by CSS; the What's new rows don't show it.
- A game can carry a `clip` (`assets/clips/<slug>.mp4`, silent H.264,
  720×1440, 30 frames a second, 12 to 15 seconds, under 1.5 MB, with a
  same-named `.jpg` still, its first frame, beside it; Kelbo, 22 Dec 2026:
  promo videos at their best, was 360×720). It opens in the middle of the
  action and ends on a payoff. `setUpGame` shows it under "See it move" as a `<video>` with
  `preload="none"`, so only the still downloads until play is pressed.
  `sw.js` lets `.mp4` requests go straight to the network. Clips and the
  newer screenshots are recorded from the live game with Playwright at a
  phone size, then cut with ffmpeg. check-site checks the files exist.
- A game can carry a `trailer` (`assets/trailers/<slug>.mp4`, H.264 with
  sound, 1280×720, under 8 MB, with a same-named `.jpg` still; Kelbo,
  22 Dec 2026, for Flare Stack). `setUpGame` shows it first under the top
  of the game page, `preload="none"`, never muted and never by itself.
- A game can carry `art` (640×480 JPG plus `@2x`), a picture that takes
  the cover's place at the top of the game page only (cards, the home row,
  the press kit and the link preview keep `image`), and a `film` (silent
  H.264 1280×720, about 10 s, under 1.2 MB, with a same-named `.jpg`
  still): a "Cinematic" section under "See it move", `preload="none"`.
  No game uses either now: on 2026-11-27 Kelbo had the AI-made Higgsfield
  key art (Prairie Engine Works, Lombard) and films (Prairie Engine Works,
  Scrapline) taken off the site, so every game page leads with its
  in-game cover and the gallery shows only pictures from the games.
  Prefer an in-game capture if either comes back.
- A game can also carry a `cardClip` (`assets/clips/<slug>-card.mp4`,
  silent H.264, 1280×960 like the `@2x` cover, 30 frames a second, 6 to 9
  seconds, under 1.5 MB, the best moment inside the first two seconds). `watchClip`/`playClip` fade it in over the card's
  cover once the cover has stayed 60% on screen for 0.7 s (`CLIP_WAIT`), so
  scrolling past downloads nothing (Kelbo, 2 Jan 2027: one scroll of the
  home page used to fetch all eight, about 9 MB). A clip plays three times
  (`CLIP_LOOPS`), then the still comes back; pointing at the cover or
  tapping it plays three more. Not with reduced motion or Data Saver
  (iPhones never report it, hence the wait and the three loops for all); without one the tall `clip` stands in. The cover picture
  (`assets/covers/<slug>.jpg` and `@2x`) is the card clip's first frame,
  so the still simply starts moving, and the clip's last half second is
  cross-faded into its lead-in so the loop has no jump. Recorded from the
  game itself with Playwright in headless Chromium, UI hidden, the game's
  clock stepped one thirtieth of a second per frame and the canvas read
  each step (so it is smooth however slow the machine is), then cut with
  ffmpeg. Re-record the cover and the card clip together.
- The home and Games tiles (`gameTile`) play a game's `cardClip` (not the
  tall `clip`) over the cover at every size, phones too (Kelbo, 22 Dec
  2026): the same wait and three loops, and it pauses off screen. The Workbench's rows (`shelfRow`) play it only when
  they are big tiles (64rem and wider, `TILE_WIDTH`, `data-clip-wide`);
  on a phone they keep the small still.
- Game cards with a `link` say "Plays in your browser" beside the category
  pill (`playsInBrowser`, `.project__instant`); the game page adds ", no
  download".
- Whole cards are tappable: the main link (`.project__main`) stretches an
  invisible `::after` over its `.project` or `.news` card; the other links
  and `.shots` sit above it (`z-index: 2`). On a game that main link is
  "About this game" (its info page), so "Play" is a separate button; on
  other projects it's "Take a look". Every Play button on the site says
  "Play" (Kelbo, 2 Jan 2027; cards, What's new and the press kit said
  "Play it" before).
  Don't put a `transform` on `.project__main`, it would shrink that layer.
- `game.html?g=<slug>` is one game's own page (`setUpGame` in `main.js`,
  slug from `projectSlug(title)`, e.g. `prairie-engine-works`). Games' cards
  link to `gamePage(title)`, `game-<slug>.html`: the deploy writes one per
  game into `_site` (`.github/scripts/make-game-pages.mjs`, after
  `sync-releases.mjs`), a copy of `game.html` with that game's title,
  summary, cover (640×480) and address in the `<head>` and `data-game` on
  the box, plus a schema.org `VideoGame` block (`application/ld+json`:
  name, summary, cover, plays in a browser, genre from `kind`, and, except
  for a Supporter game, free and its play address,
  version; 8 Dec 2026, speed audit) for search engines, and adds them to
  the deployed `sitemap.xml`. `index.html` carries the studio's own
  `Organization` and `WebSite` block. JSON blocks never run, so the CSP
  needs no fingerprint for them. They never exist
  in the repo, so test them with a `_site` copy; the Site check makes them
  too. `404.html` sends a missing `game-<slug>.html` to `game.html?g=`. Cards
  link to it ("About this game →"). It opens with the
  status, tagline and Play buttons (`.game__lead`, so Play is on the first
  screen; Kelbo, 21 Dec 2026), then the cover (beside them from 48rem), the
  summary and version. Since 21 Dec 2026 (Kelbo) a public game's page wears
  that game's own colours under the sky: `game-look.css`, loaded only by
  `game.html`, one block per game keyed on `<body data-look="<slug>">`
  (written by `make-game-pages.mjs`, set by `setUpGame` for `?g=`). There
  the tagline, one genre line and Play sit in a full-width dark band with the
  cover, with no pills and no progress field, and the summary follows on the
  tinted page. The sky, menu, logo and font stay the site's. Level 2 games
  get no `data-look`, so they keep the site's look. A new game works without
  a block (site colours); copy one to give it its own, words at 4.5:1 or
  better in both themes. The same pair comes
  again after the screenshots (`.game__play-end`, 2 Jan 2027, made by the
  same `addPlayButtons`; a Supporter game shows its lock there too).
  "Play here", whose button reads "Play on this
  page" since 2 Jan 2027 (Kelbo; beside it the main button reads "Play")
  (`openPlayer`: the game's
  `link` in a full-screen `.player` iframe with a slate bar of Full screen
  where `requestFullscreen` exists, New tab and Close; it pushes a history
  step so Back closes it, and removing the frame stops the game), an optional `story` (paragraphs split
  on blank lines), an optional `guide` (a "How to play" card,
  `#how-to-play`: `start` and `tips` lists and a `mistake` line, all text; check-site
  checks the shape), an optional `engine` ("Under the hood", `#under-the-hood`,
  `addEngineSection`: an `intro`, `stats` tiles of `value` and `label`, `notes`,
  and a `demo` module under `assets/demos/` that is imported only when the
  visitor taps "Watch a live match" and then `mount(element)`s itself; real
  numbers only. Season Ticket's demo is built from the game's own engine with
  `npm run engine-demo` in Jxstrr0/SeasonTicket and copied in as it is;
  `shrink.mjs` leaves `assets/demos/` alone and check-site checks the shape),
  all `shots` open in a strip, and the other games. It sets
  the tab title and description in JS; link-preview crawlers don't run JS, so
  only the `game-<slug>.html` copies show the game's own link preview.
  `game.html` itself is not in `sitemap.xml`; it is in `sw.js` `CORE`.
- The "Lately" strip under the home hero (Kelbo, 16 Dec 2026; it was
  "Now building", games only) has two lines, filled by `setUpNow` in
  `main.js`: **Games**, the first two `now.json` items joined on one line,
  and **Lab**, the newest `lab.json` item with a `date` (the later one in
  the file on a tie), its title up to the first ": " (cut at 70
  characters), linked to `lab-<slug>.html`. A line whose file fails stays
  out; the strip hides only when both do. It sits above the chip row, so
  a phone never cuts it off. `now.json` has an `updated` date plus
  `items`, each `text` with an optional `link`; an empty list is
  fine (2 Jan 2027): the deploy fills the line from the two newest releases
  and the Site check's "last updated N days ago" warning is skipped. When
  a listed game becomes Released, drop its line. The Devlog Writer proposes new lines weekly in its draft PR;
  also refresh it when Kelbo says what he's working on. Once now.json is a
  week old (`KEEP_DAYS` 7), the deploy fills the `_site` copy from the two
  newest releases of games on the site (`.github/scripts/make-now.mjs`,
  after `make-game-pages.mjs`): "<Title>: <latest>", PR numbers dropped,
  cut at 90 characters, linked to `game-<slug>.html`, `updated` = that
  release's date. The repo's now.json never changes; no robot call.
- The status labels, progress-bar fill amounts and colour stages are in
  `STATUSES` at the top of `main.js`: Complete, Released (solid clay pill),
  Live (clay outline), Polishing, In development, Prototype (purple),
  Concept (lilac outline). Each has `old` names from before October 2026
  that still work. Keep `KNOWN_STATUS` in `check-site.mjs` in step.
## The look and covers

**Painted elevator (Kelbo, 22 Dec 2026; mock-up pick of three).** The look
of the whole site; the last part of `style.css` holds it.

- **Lettering:** `--font-paint`, Sofia Sans Extra Condensed 900 in capitals
  (OFL, self-hosted, preloaded, in `sw.js` `CORE`) for every h1, h2 and game
  name. Everything else stays Schibsted Grotesk. The Lab's papers keep Lab
  Roman.
- **Page heads:** `<section class="page-head page-head--clay" style="--w: 2.31">`.
  The h1 is an elevator wall (a `clip-path` on the h1) standing in the live
  sky; the horizon and the h1 share one grid cell and the words under them
  sit on slate. The drawing (roof edges, eaves, trim, boards, the windows
  that light up in the dark theme) is three small SVGs in `--el-roof`,
  `--el-windows` and `--el-boards`, slate and white at part strength, so
  they shade any wall colour (Kelbo, 23 Dec 2026). The roof drawing and the
  clip-path share corners: change them together. The link previews read the
  same drawing. `--clay`, `--lilac` and `--white` are the walls. `--w` is the
  title's width at a letter height of 1: after changing a title, run
  `wallWidth("New title")` in the browser console and put the number in.
  `page-head--sky` keeps the open sky for long titles (`lab-item.html`).
  Game pages get `--w` and `--wall` (the game's colour) from
  `make-game-pages.mjs`, and `setUpGame` for `game.html?g=`.
- **Game colours:** `gamePaint` (main.js, copied in `make-game-pages.mjs`)
  lightens a dark `colour` until slate words read on it at 5.5:1.
- **Bands:** `.band` with `--clay`, `--lilac`, `--purple` or `--slate` paints
  any `.wrap` or block edge to edge and re-points the colour names inside.
- **Lists:** `.offers`/`.offer` (Work, Trading), `.other-list` (Other): thick
  rules, no boxes. Square corners, no shadows, no glass, no gradients.
- Inner pages show the sky without the small elevator, depot and windmill.

- The look is the Longlight Interactive "Horizon" brand: a half-set clay
  sun on a long horizon line. Five colours only (Clay #D97757, Purple
  #7B3FC4, Slate #141413, Ivory #FAF9F5, Lilac #B48CE8) as `--ll-*` tokens at
  the top of `style.css`; one font, Schibsted Grotesk (body 500, headings
  700, page titles 800, heading tracking -0.022em), self-hosted (the
  variable woff2 files in `assets/fonts/`, licence `SCHIBSTED-OFL.txt`,
  `@font-face` at the top of `style.css`, the latin file preloaded in every
  page's `<head>`; no Google Fonts, no other font host). Kelbo picked it on
  15 Dec 2026 to replace Space Grotesk (close to it, less generic). Space
  Grotesk's files stay in `assets/fonts/` (`OFL.txt`) because it is still
  the face of the logo's letters and the games' studio pieces, but the
  site no longer loads it. One exception, the Lab's Research section
  (13 Dec 2026): "Lab Roman", a cut-down, renamed Latin Modern Roman 12
  (the TeX typeface the papers use; `assets/fonts/lab-roman*.woff2`, GUST
  Font License, `LAB-ROMAN.txt`), so it reads like the papers. Only pages
  that use it download it. Light theme =
  purple sky (hero, page heads, header, footer) with ivory body; dark theme
  = slate. Clay text on the purple sky is too faint, so keep clay for the
  sun, buttons and underlines there. Game covers live in `assets/covers/`
  (640×480 JPG plus a 1280×960 `name@2x.jpg` twin for sharp 3x phones; every
  cover and shot `<img>` goes through `setPicture` in `main.js`, which adds
  `srcset` "1x, @2x 2x" and drops it if the twin fails to load; check-site
  warns when a twin is missing; captured from each live game;
  **WebP twins** (8 Dec 2026, site speed audit): every JPG in `assets/covers`,
  `assets/shots` and `assets/gallery` has a `.webp` twin beside it
  (`name.webp`, `name@2x.webp`, about half the download). `setPicture`
  asks for the WebP pair first, then the JPG pair, then the small JPG;
  `gallery.html` and `work.html` wrap their `<img>` in a `<picture>` with a
  WebP `<source>` (`picture { display: contents }` in `style.css`). The
  Site check warns when a JPG there has no `.webp` twin. Make one in a
  session with Pillow: `python3 -c "from PIL import Image; import sys;
  [Image.open(f).convert('RGB').save(f[:-4]+'.webp','WEBP',quality=72 if
  '@2x' in f else 80,method=6) for f in sys.argv[1:]]" assets/covers/x.jpg
  assets/covers/x@2x.jpg` (quality 80 for the small one, 72 for `@2x`;
  saving this way also drops any photo location data);
  Prairie Engine Works is the first frame of its card clip (22 Dec 2026): the
  supercharged 6.2 (`hellcat_112`) in a Pro Mod on slicks at the night drag
  strip, Ultra graphics, the burnout and then the launch. The tall clip swaps
  engines on the stand, pulls one on the dyno, then runs a whole night pass
  to the scoreboard (start a run with `#runTest`, not `dragStart()`, or the
  rev counter stays still; the strip parts of both clips were filmed again on
  23 Dec 2026, from 1.76.221.3, once the nose stopped bobbing on the shifts,
  and the tall clip's engine swaps and dyno pull the same day, from 1.76.222.0); Season Ticket is
  the first frame of its card clip, a goal replay from a floodlit 3D match (behind-goal
  camera, the score chip and commentary line hidden)). The non-game projects have drawn covers
  (inline SVG rendered to 640×480 JPG, palette only, no text): Pre-market
  brief (dawn sky, candles rising off the horizon, clay sun), AI Trading
  Journal (notebook with results bars and a running line), Agent Fleet
  (a V of small bots over the sun). Brief sits above the journal.
### Motion (GSAP)

Kelbo, 14 Dec 2026: GSAP motion in three stages, each its own pull request
so any one can be rolled back: A) scroll reveals on game pages, B) the home
spotlight, C) page and menu transitions.

- **The library:** `assets/vendor/gsap-3.15.1.min.js`, `dist/gsap.min.js`
  from the npm package, unchanged (about 28 KB gzipped). Free under GSAP's
  standard licence (https://gsap.com/standard-license): keep its notice at
  the top. Pinned by fingerprint in `VENDOR` in `check-site.mjs`; `shrink.mjs`
  leaves `assets/vendor/` alone. A new version gets a new file name, a new
  `GSAP_SRC` in `main.js` and a new `VENDOR` line. No plugins yet.
- **Loading:** `loadMotion()` in `main.js` adds the library and `motion.js`
  next to `main.js` once the page has loaded and the phone is idle, so
  neither touches the first paint. Never with "reduce motion" on. Neither is
  in `sw.js` `CORE`; they are saved the first time a page loads them.
- **The rule:** nothing is hidden before `motion.js` runs. A part already on
  screen or scrolled past is left alone; only parts still below the screen
  are tucked (see-through and a little low, never `visibility: hidden`, so a
  keyboard can still tab in) and slid up as they arrive. When a move ends,
  GSAP's inline styles come off (`clearProps`). If the files never load,
  the page simply shows as before.
- **Stage A, game pages** (`LLMotion.gamePage`, called at the end of
  `setUpGame`): each section rises in, heading first, then its paragraphs,
  video and list items one after another; screenshots slide in along their
  strip; the "Under the hood" numbers count up (a screen reader gets the
  final number at once). "From the devlog", added later, is picked up by a
  MutationObserver.
- **Stage B, home page** (`LLMotion.home`, called after `setUpSpotlight`): the
  featured game's card, if still below the screen, builds
  itself as it arrives (card rises, cover settles from a slight zoom,
  words, then Play), then a soft band of light (`.motion-shine`
  in `style.css`) sweeps the cover once. Already on screen (the Featured
  card on most phones), nothing is hidden: the cover catches the light once.
  The Play button's
  own hover transition is paused during its move. (The Now building peek
  went with the Lately strip, 16 Dec 2026: Lately is never cut off.)
- **Stage C, menus and pages.** GSAP can't run across a page change, so
  moving between pages stays the browser's own page transition (fade,
  hold-and-slide swipe, the cover hop; "view-transition" in `style.css`).
  New there: the menu's filled pill (`.nav a[aria-current]`, named
  `nav-pill`) glides from the old tab to the new one with a small
  overshoot. On the page, `LLMotion.pills` (loaded by `motionPills()` in
  `main.js` wherever a filter row is made: the home games, the Lab, the
  devlog, the journal's options) makes a tapped filter's filled pill spring
  over from the old choice, using hold and slide's `.pill-glide` stand-in.
  It reads the old choice in a capture-phase click listener (before the
  row's own handler) and glides after it; a hold and slide (row already
  `is-gliding`) is left to move its own pill.
- **Round two, side pages** (Kelbo, 14 Dec 2026). About, Other, Work,
  Devlog, Lab and Press mark their `<main data-motion="reveal">`; `init`
  then calls `LLMotion.pageReveals`. Every piece (headings, paragraphs,
  list items, `dl` rows, FAQ `details`, figures, forms, the Lab's
  `.lab-band` headers; only the outermost match, so a card's text rides
  with its card) still below the screen is tucked and rises in as it
  arrives; pieces that arrive in the same frame are staggered top to
  bottom. Parts that already use the CSS `.reveal` (About's party, the
  devlog posts, Press's game cards) are left to it. Pieces added later from
  JSON (the quest log, the Lab's last shelf) are picked up for 15 s by a
  MutationObserver. A new side page only needs the attribute on `<main>`.
- **Round two, small touches** (`LLMotion.micro`, loaded by `init` on any
  page with a `.button`, a Play link, a `dialog.sheet-dialog` or the
  Passport book). Buttons (`.button`, `.tile__play`)
  squash to 0.94 under a finger and spring back when let go or slid off;
  their CSS transition is paused meanwhile and cleared after. The home
  page's Sky this week and Your badges sheets deal their rows in when they
  open (a MutationObserver on `open`; the CSS `sheet-in` still slides the
  sheet), and earned badges pop. A new-badge toast's title lands with
  `LLMotion.thunk` when motion has already loaded (`toastBadges`). On the
  Passport, inked stamps on screen give a small thunk; ones off screen
  (the next pages of the swipe, or below) are tucked and pressed on, from
  bigger and more tilted down to their -6deg, as they come into view.
- **Round two, scroll moments** (`LLMotion.scrollMoments`), only on the
  home page, game pages and Work. Every moment goes through
  `whileScrolling` in motion.js: it follows the scroll both ways, starts
  from where the page already is (`goingAway`), and does nothing at all
  while nobody scrolls. Until 22 Dec 2026 this was GSAP's ScrollTrigger;
  its own frame loop never stops, so it kept the page (and every sky
  animation) awake 60 times a second at rest. Don't bring it back.
  - Game pages (`coverDrift`): the big cover's picture grows to 1.08 and
    drifts down 5% inside its frame as the cover scrolls away.
  - Work (`stepsLine`): a clay line (`.motion-steps-line`, style.css) runs
    down through the How it works numbers; each step nods as it's reached.
  - Home (`skySink`): the sun and moon sink by `--sink` (up to 30% of the
    sky's height) as the hero scrolls away, going down behind the ground.
    Set on those two only, never on the sky (that restyled everything in
    it each frame), and used in `transform` (sun) and `translate` (moon),
    so nothing is laid out again. The sun's own placing, wobble and the
    opening spin are untouched.

## The live sky (the horizon)

**Keeping it smooth** (Kelbo, 22 Dec 2026). At rest the sky should cost the
page nothing: every endless animation runs on the graphics chip. One that
can't drags all the others back onto the page's own thread, 60 times a
second. For anything new that loops:

- Animate only `transform`, `translate`, `scale`, `rotate` or `opacity`, on
  an HTML element or a whole `<svg>`, never on a shape inside an svg, and
  never `mask-position`, `background-position` or a growing shadow. To
  make a glow breathe, fade a second one (`.moon__pulse`).
- Start it once it can be seen and the opening spin is over
  (`horizon--settled`, from `settleSky`; `horizon__glint--lit`;
  `horizon--aurora`). A browser decides at the start and may not look again.
- If something sways and its insides move too, put the insides on an
  element of their own (`.glint__stripes`, `.aurora__curtains`).
- Rain and snow (`.horizon__precip`) are one tile taller than the sky and
  fall exactly one tile a loop along their `--lean`, so there's no seam.

The one exception is `sun-rim`, the sun's edge in its last minutes.
To check: in Chrome's Performance panel, Home at rest should show almost no
"Recalculate style" (it was about 60 a second, now 0 to 3).

- Page-head size: `--hz` on `.page-head .horizon` (style.css) scales the
  whole page-head horizon at once: sky, sun (and moon), ground, the
  elevator and everything sized from `--elevator-h` (windmill, depot,
  pumpkin, train, tumbleweed, combine, stock car), wheat, crocuses and the
  Long Night lanterns. 1 is the old size; 1.77 since 8 Dec 2026 (Kelbo, after trying 2). The
  line and the rails keep their thickness, and the birds and sparks their
  size. Clouds read it too (`paintWeather`, capped at the home size).
  The home hero is not affected.
- Sunset bloom (Kelbo, 8 Dec 2026): `placeLowSun` sets `--bloom` (0..1,
  eased over the last `BLOOM_MS`, 30 minutes, before sunset, held while
  the sun sinks) on `.horizon__sun` and toggles `horizon--bloom`. style.css
  swells the glow (`::before`), brightens the halo outline and pushes it
  out; in the motion block the glow breathes deeper (`sun-bloom`) and the
  halo pulses (`sun-halo`). Every horizon, home included. Preview
  `?at=sunset`.
- The glowing disc sun (Kelbo, 8 Dec 2026, option A of three mocked up):
  `.horizon__sun` is a limb-darkened disc (pale hot middle to a darker,
  redder rim, stops `--sun-c0`..`--sun-c4`), mixed from a white-gold noon
  set to a deep orange low set by `--sun-low`, and toward dull red by
  `--smoke`. A low sun gets haze bands of sky colour across its lower half
  (`--sun-flat`). No spokes and no halo ring any more: `::after` is a soft
  corona (clear over the disc, shimmering on breezy days), `::before` the
  wide glow with a hole over the disc's middle so the glow can't muddy it.
  The logo's ray (`.horizon__ray`) stays. Softened the same day (Kelbo):
  a warmer, less white middle, and a fainter edge, glow and corona.
- Clouds, the jet and the snow strip (Kelbo, 8 Dec 2026): clouds ride in
  the top third of the sky (on a page head from a little above its top
  edge). The jet flies in its own layer, `.horizon__jetway`: the sky plus
  `--jet-reach` above it (the gap under the page head's words; 1rem x
  `--hz`, 0.6rem on a phone, 0.4rem elsewhere). `jet()` tries up to 40
  heights and headings (up to 9 degrees) and flies the first whose line
  misses the sun's and moon's discs (`jetAvoid`); if none does, no jet
  that time. The white line under the sky is the logo's horizon line
  (ivory in the light theme) plus `.horizon__snowline` when there's snow
  on the ground; the snow strip is now 5px and 0.55 opacity, ending at
  the rails, and the train has a solid frame under its cars so the strip
  never shows through it (it stays z-index 3, with `will-change`).
- Elevator lights and farm detail (Kelbo, 8 Dec 2026): the December
  bulbs (`.xmas`) hang on up to 20 see-through sheets (`.xmas-sheet`, `--i`
  is its step in the wave) laid over the elevator, and the motion block
  fades whole sheets: a slow wave of brightness chases along the string
  (`xmas-chase`) and the lilac sheets twinkle out of step
  (`xmas-twinkle`). The depot is drawn from `DEPOT_DRAW` and `DEPOT_DARK`
  (eaves, capped chimney, name board, door, two windows that light after
  dark, an open canopy on posts, a bench); `DEPOT` stays the outline its
  shadow is cast from. The windmill is `--mill-k` (0.84, was 0.72) of
  the elevator's height, with a second X brace, a platform, pump rod,
  stand and footing, and a 16-blade wheel with an inner ring.
- The live horizon (`[data-horizon]` in the home hero, every page head and
  the 404) puts the sun where the real sun is over Saskatoon (`YXE` in
  `main.js`, no network; only the optional weather, air quality, aurora, ISS orbit, forecast and alert fetches; the Trading page's USD/CAD line is the one other outside call), switches to the dark theme at real sunset, and
  warms the sky toward clay as the sun drops under 7° (`GOLDEN_DEG`, by
  altitude, so morning and evening alike and longer in winter; `--warm`).
  Living skies (Kelbo, 14 Dec 2026): `placeTwilight` (called from
  `placeSun`) paints `.horizon__twilight`, a full-bleed layer of
  horizon, middle and upper colour bands plus a hot glow over the sun
  (`--tw-h`, `--tw-m`, `--tw-u`, `--tw-hot`, `--tw-x`), looked up by sun
  altitude in `TWILIGHT_KEYS` (10° to -18°: gold, orange, rose, violet,
  then indigo). It runs from golden hour through nautical twilight, so
  a June night keeps a faint northern glow (the sun only gets to about
  -14.5° here) and a December dusk lasts. Dawn is pinker (`DAWN_TINT`),
  snow on the ground gives pastel skies (`SNOW_TINT`), smoke turns them
  red (`SMOKE_TINT`), fog, falling weather and overcast veil them.
  `twilightSky` also lights the clouds from below (`--cloud-lit`,
  `--cloud-top`, `--cloud-glow`, on `.horizon__clouds`) and fades the
  stars in through twilight (`--star-dim`). All of it is set only on
  those layers (`SKY_VAR_USERS`); outside the band the colours sit at
  transparent and the clouds go back to ivory.
  Preview any time with `?at=noon|sunrise|sunset|dusk|night` or
  `?at=2026-06-21T21:30` (years 1900 to 2200 only, `PREVIEW_FROM` and
  `PREVIEW_TO`; anything else shows the real time, since a date at the edge
  of what a browser can hold left the page half drawn). The ray's reach scales with the season
  (`seasonOf`, from day length; `--season` on `<html>`), and
  `solsticeToday` shows the `[data-horizon-badge]` pill on the home hero on
  the longest and shortest days. The Long Night (the evening of the
  shortest day, from sunset to midnight, `longNightAt`): `paintWeather`
  toggles `horizon--long-night`, which shows `.horizon__lanterns` (a
  full-bleed flex row of `LANTERN_COUNT` `.lantern`s made in `setUpLand`,
  extras clipped off both ends; colours in `--lantern`, `--lantern-core`
  and `--lantern-glow`, warmer in the dark theme), and the pill reads "The
  Long Night" (`.horizon__badge--long-night` warms its dot). They fade in
  and the candles flicker (opacity only) in the motion block; with reduce
  motion they simply appear. A tap names them ("The Long Night", with
  tomorrow's sunrise). It follows swipes. Preview `?at=2026-12-21T18:00`
  (lit) and `?at=2026-12-21T12:00` (not yet). All that day the home ticker also shows
  `[data-long-night-chip]` first (`setUpLongNightChip`, checked every
  minute), a link to that day's studio post on the devlog (dated that
  day, no `game`), or to `devlog.html` until it's up; devlog.json is only
  fetched for it on that day. Visiting in that evening (real time, never
  with `?at=`) earns the "Long Night" badge (`long-night` in `BADGES`). On the first page of a visit and on every
  refresh, `spinSun` plays the last 24 hours in `SPIN_MS` (4.5 s) so the
  sun does a full day before landing on now (`sessionStorage["kelbo.sunSpun"]`,
  `.horizon--spin` turns off the CSS easing; skipped with reduce motion).
  `setUpSwipe` lets a sideways swipe (finger, or left-button mouse drag
  with `cursor: grab`/`.horizon--grabbing` on fine pointers) on the horizon
  scrub time (`SWIPE_HOURS` per width, clamped to `SWIPE_MAX_HOURS`,
  finger right = later); `paint(t, ahead)` in `setUpHorizon` redraws sky,
  theme and readout (`swipeLine`) for that moment. On release `glide`
  coasts at the flick's speed (from the last ~100 ms of moves), slowing
  with time constant `SWIPE_GLIDE_MS`, then it holds
  for `SWIPE_HOLD_MS` (a new swipe picks up from there) then eases back to
  now in `SWIPE_BACK_MS`. `swiping` pauses the minute tick;
  `skyRun` lets a swipe cut off the spin. `.horizon` has
  `touch-action: pan-y pinch-zoom` so vertical scrolling still works.
  `placeSun` is the one place the sun gets positioned. Its height comes
  from `skyHeight(alt, peak)` (shared with the moon): straight above the
  horizon, then one smooth curve down to -1 at 10 degrees under, so it sets
  at the speed it was falling. The night drift back runs from sunset to the
  next sunrise in one piece (it looks up yesterday's sunset or tomorrow's
  sunrise), so nothing jumps at midnight. On load the sun, ray, glint, sun
  dogs, pillar and shadow stay hidden (`@media (scripting: enabled)`) until
  `setUpHorizon` adds `.horizon--placed`, and `.horizon--spin` is on for the
  first two frames, so the sun appears in place with no snap or slide.
  `placeSun` also calls
  `placeMoon`, which puts the clay moon (`.horizon__moon`, glow via
  drop-shadow) where the real moon is: `moonAltitude` (low-precision lunar
  theory + parallax, within ~0.2° of a full ephemeris; rise/set within a
  minute) and `moonSpanAt` (cached current stretch above/below the
  horizon: prev/next crossing, peak) map it like the sun, left to right
  across its time up, height as a share of this pass's peak, drifting back
  under the ground while down. `--moon-show` (opacity) is 1 at night and
  faint by day (up to 0.32, less for thin crescents), changing over as
  the sun drops from +6° to -2° (and back at dawn); `--moon-day` turns
  the lit part pale (color-mix toward ivory) and drops the glow and
  ground glint by day. Missing on nights the real moon is down. Its shape is the real phase: `moonPhase` (moon-sun elongation, good to a few hours) feeds
  `moonPath`, an SVG drawn into the moon by `drawMoon` (faint
  `.moon__dark` disc + `.moon__lit`; waxing lit on the right). At night
  the readout's left side is `moonLine` ("Waxing crescent moon over
  Saskatoon", or "... moon rises 2:31 PM" while it's down) and the right
  side "Sun's back at 7:34 AM". The left side takes turns every
  `READOUT_TURN_MS` (`takeTurns`, `setLine` fades it in) with
  `dayLengthLine` (today vs yesterday to the second, from `sunDay().length`)
  by day and `lightHourLine` (golden hour -4°..6°, blue hour -6°..-4°)
  around sunrise and sunset.
  **How the numbers reach the CSS (keep this fast).** The sky's numbers
  (`--sun-x`, `--moon-alt`, `--ray`, `--land-shadow` ...) are never set on
  the scene: a custom property is inherited, so changing one there makes
  the browser restyle every element in the sky, each frame of the spin
  (that was the old stutter). `skyVar(scene, name, value)` sets a number
  only on the elements whose CSS reads it (`SKY_VAR_USERS`, a selector
  per name) and only when it changed; `skyVarOf` reads the last value
  (the kite and the favicon use it); `skyVarsAgain` hands them all out
  again after new elements are added (the optics, the elevator's shadow).
  `setLogoDip` does the same for the header logo (`--logo-dip` used to
  be on `<html>`, restyling the whole page). A new number needs a line in
  `SKY_VAR_USERS`, and new CSS that reads one needs its selector there.
  `sunDay` looks every 5 minutes, then minute by minute only round the
  crossings and the peak (same answers as all 1,440 minutes). In the far
  north a sunset after midnight is found in the next day, and `sunsetOf`
  gives the one that ends the daylight now; a day with no sunset or no
  sunrise says "No sunset today" or "No sunrise today".
  While the sky is turning (`spinning`), `placeStars` moves the dots with
  the `translate` property in pixels (not `left`/`top`; the twinkle owns
  `transform`), skips writing them at all in daylight where they can't be
  seen, and hides the planet names and constellation lines
  (`.horizon__stars--moving`); `STARS_SETTLE_MS` after the last move it
  places names and lines once and they fade back in.
  **No page jumps (CLS).** The sun, its ray, both glints, the pillar and
  the sundogs are placed with the `translate` property, not `left`/`top`
  (two `@supports (width: 1cqw)` blocks in `style.css`; `.horizon` is an
  inline-size container, so `100cqw` is the sky's width). A move by
  `left`/`top` counts as layout shift in Cloudflare's page speed, and the
  opening spin moves them every frame. The moon keeps `left`/`top`
  because its `translate` is the tilt parallax. New things that follow
  the sun should move with `translate` too. The ticker strip under the
  horizon (`.ticker`) shows from the first frame when JavaScript is on
  (`:root:not(.js)` hides it) at a fixed `min-height`, so filling its Sky
  and Badges chips or the Now items doesn't push the page down.
  `placeSun` also calls `placeStars`: the real sky from `STARS` (the
  named bright stars from PyEphem's catalogue, J2000 RA/Dec + magnitude,
  dec > -38° so they can rise here), alt/az from local sidereal time,
  shown facing south (az 90..270 → left..right, alt/`STAR_TOP_ALT` →
  height, hidden below 2° or in the north). `makeStars` swaps the HTML's
  placeholder dots for sized ones (`--s`, `.star--bright` halo); page
  heads only get magnitude ≤ 2. The home sky also gets
  `CONSTELLATION_LINES` (pairs of `STARS` names) drawn in
  `.horizon__lines`, an SVG stretched over the sky (viewBox 0..100 =
  the dots' percentages, non-scaling stroke); a line hides unless both
  stars are up. `PLANETS` (JPL approximate Keplerian elements +
  `EARTH_ORBIT`; `orbitXYZ`, `planetRaDec`, within ~0.1°) are placed the
  same way as `b.planet` dots (steady, ivory, Mars clay; name `span`
  on the home sky only; `placePlanetNames` puts each name right, left
  (`planet--flip`), below or above its dot (`planet--below`/`--above`),
  the first spot on screen and clear of other names and dots). On phones
  (under 40rem) the page head is shorter: less padding, `--sky-height`
  66px, `--sun-size` 50px, and the first section starts closer.
  Shooting stars: `setUpMeteors` rolls dice every 500 ms (dark theme,
  sun below -8°, not spinning/swiping, off with reduce motion) from
  `meteorRate`: strays (`METEOR_EVERY_S`) plus the active `SHOWERS` entry
  (`showerAt`; rate from zhr, distance from the peak and the radiant's
  height via `altAz`), shower meteors flying away from the radiant's
  screen spot. They're `.meteor` streaks in `.horizon__meteors`, animated
  with the Web Animations API; `showerLine` joins the night readout.
  `setUpSkyTaps` (click on the scene, ignored right after a swipe or hold
  via `lastSkyDrag`) shows `.horizon__tip` for the nearest sun, moon,
  planet or star (`STAR_LY` light-travel years, `planetDistanceAU`,
  `sunDistanceAU`), or counts a wish in `localStorage["kelbo.wishes"]`
  if a meteor just flew there (`caughtMeteor`). In `setUpSwipe`, a still
  press of `HOLD_START_MS` (any pointer) eases `shown` to `nextTurn`
  (next sunset +35 min, or sunrise +25 min) over `HOLD_RUN_MS`; release
  calls `slideBack`. `setUpSwipe` returns the shown time for the taps.
  Weather, air and aurora (the only network calls, all free/no key, cached in
  localStorage by `cachedFetch`): `loadWeather` (Open-Meteo current
  weather_code, cloud_cover, cloud_cover_high, temperature_2m, snow_depth,
  wind_speed_10m, wind_direction_10m, relative_humidity_2m, precipitation,
  plus hourly precipitation for the past 2 h as `wet`; every
  `WEATHER_MS`), `loadAir` (Open-Meteo air quality current pm2_5 into
  `pm25`) and `loadKp` (NOAA SWPC planetary_k_index_1m, highest
  estimated_kp of the last 30 minutes, since each 3-hour block starts at 0;
  `KP_MS`). All are skipped with `?at=` (unless
  `?weather=`/`?kp=` previews are given; `WEATHER_PREVIEWS` rows can carry
  extra fields such as temp, high, wind, wet or pm, read via
  `weatherPreview`) and fail silently; code reading the newer fields must
  check `Number.isFinite`, since an older cached entry lacks them. `setUpWeather`
  adds `.horizon__aurora`, `.horizon__clouds`, `.horizon__precip`,
  `.horizon__optics` and `.horizon__snowline`; `paintWeather` (from `paint`) toggles
  `horizon--rain/snow/storm/fog/overcast/snowy/hot/crocus/wheat/gold`, sets `--aurora`
  (`auroraStrength`: Kp 4+ at night, not overcast), `--smoke` and `--wind`, and builds `.cloud`s
  (only when the code or cover changes, so they don't jump; more on
  wide screens). `.horizon__clouds` is full-bleed and reaches
  `--cloud-reach` above the sky, masked to fade out there, so the
  overcast veil and fog have no box edges; the hero and page-head words
  sit above it (`z-index: 2`), and cloud `top`s are measured from the
  sky's top (`calc(var(--cloud-reach) + ...)`).
  Lightning toggles `horizon--flash`. `weatherLine` and `auroraLine` join
  the readout turns. `snowOnGround` falls back to the calendar.
  The day sky: `sunDogStrength` (0..1; ≤ −10°C, high cloud ≥ 10% or
  ≤ −25°C, sun 0..35°) and `rainbowStrength` (0..1; `wet`, cloud < 85,
  sun 1..40°), both 0 without weather; `smokeStrength` (0..1 from `pm25`,
  the separate air feed, from `SMOKE_PM`; day or night) and `heatShimmer`
  (true/false, `HOT_C`, sun up); `sunHidden` is overcast or any weather kind.
  `placeOptics` (from `placeSun`) sets `--sundogs`, `--rainbow`, `--bow-x`
  (1 − sun x, pushed out past the sun's side when the outer bow would
  reach it; sizes in `scene.sky`, measured once like `scene.land`) and
  `--bow-d` (sun alt / 42) for `.horizon__sundogs`
  (centred on the sun, `--dog-pad` wider than the ring each side so its
  mask doesn't cut off the dogs) and `.horizon__rainbow` inside `.horizon__optics`
  (clip-path polygon clips top and bottom only, so they run to the screen
  edges; its `::before` is the full-bleed smoke haze). `--smoke` also
  darkens the sun and drops its halo/glow. Heat shimmer (wavy masked
  line, rippling air on `.horizon__ground::before`, wavering elevator)
  is motion-only. Readout extras: `rainbowLine`, `sunDogLine`,
  `shadowLine`, `smokeLine`.
  Twilight and cold-air optics (also in `placeOptics`; `clearSky(max)` =
  cloud known and ≤ max, no falling weather): `beltStrength` (clear ≤ 50,
  sun −7..1°) sets `--belt`, `--belt-x` (the anti-sun point as a share of
  the viewport, `skyX` clamped 0.1..0.9) and `--belt-rise` (the Earth's
  shadow climbing as the sun sinks) for `.horizon__belt`, the Belt of
  Venus (full-bleed gradient with a radial mask; `beltLine` in the day and
  night readouts when ≥ 0.3). `pillarStrength` (≤ −10°C, sun not hidden,
  high cloud ≥ 10 or ≤ −20°C, sun −3..7°) sets `--pillar` for
  `.horizon__pillar`, a blurred column up from the sun (`pillarLine`).
  `placeDayVenus` (from `placeSun`) makes `.horizon__day-venus` with a
  `b.day-venus.planet` dot when `dayVenus(t)` holds: sun ≥ 4°,
  `clearSky(40)`, ≥ `DAY_VENUS_GAP` (20°) from the sun and ≥
  `DAY_VENUS_ALT` (10°) high; light theme only, tap tip and
  `dayVenusLine`; `?critter=venus` shows a pretend one. Cloud shadows:
  `cloudShadowTime` (cloud `CLOUD_SHADOW_MIN`..`MAX` = 20..<80, sun > 5°,
  nothing falling) toggles `horizon--cloud-shadows`; `paintWeather` fills
  `.horizon__cloud-shadows` with `.cloud-shadow` blurs drifting over the
  ground (`shadow-drift`, motion block). Previews `?weather=pillar` and
  `?weather=warm` (26°C, light wind, for pelicans).
  Winter ground: `frostSparkle` (snow lying, ≤ −10°C, cloud < 40, not
  `sunHidden`, sun 0..25°, before noon) shows `.horizon__frost` (two masked
  tiles of ivory glints over the ground, twinkling) via `horizon--frost`;
  `snowDrift` (snow lying, known wind ≥ 25 km/h, ≤ 0°C or temp unknown)
  shows `.horizon__drift` (a masked strip of ivory streaks across the
  horizon line, sliding along `--drift-dir` = `breeze().dir`, faster with
  `--wind`) via `horizon--drift`. Both toggle in `paintWeather` before the
  unchanged-weather early return, motion only in the no-preference block.
  `frostLine` and `driftLine` join the readout turns. Preview with
  `?weather=frost&at=2026-12-15T09:30` or `?weather=drift&at=2026-12-15T13:00`.
  The railway: `.horizon__depot` (SVG from `DEPOT`, 40 × 22 box, a third
  the elevator's height, just right of it, with its own `.elevator__light`
  window after dark) and `.horizon__track` (a full-bleed rail line with
  sleepers just under the horizon, z1). `placeShadow` casts both outlines
  (`scene.shadowShape`, `scene.depotShape`; `scene.land` holds both
  measurements). `train()` in `setUpCritters` (every ~`TRAIN_EVERY_S`,
  any hour; `?critter=train`) runs a `.train` SVG (loco + 9 to 14 cars,
  headlight after dark) inside a full-bleed `.train-path` after the track,
  flipped with scaleX for the other direction; `scene.trainRunning` feeds
  the depot's tap ("Longlight Station"). Motion only: with reduce motion
  the depot and track stay, there's no train.
  Tapping the elevator (`targets` in `setUpSkyTaps`) names it and says
  what its shadow is doing (`elevatorFact`; `compassName` is shared with
  `rainbowLine`). The aurora is lilac and purple with a thin ivory glow in
  each curtain: the palette has no green, so don't add it without Kelbo's say.
  The land (`setUpLand`, every sky): `.horizon__elevator` (SVG from
  `ELEVATOR` outline in an 86 × 72 box, z1, its main-house peak
  (`ELEVATOR_MID` 30) standing at the sun's noon x, 0.38; modelled on a
  real wooden elevator: steep-gabled main house, taller narrow leg
  house, sloping annex, cyclone, loading spout and scale shed. Thin
  extras (`ELEVATOR_BITS`: dust pipe, prop, utility pole) are separate
  paths in the same fill that cast no shadow; `.elevator__door` is a
  darker barn-door panel; three `.elevator__light` windows glow clay in
  the dark theme. If the box size or `ELEVATOR_MID` changes, update the
  `30 / 72`, `86 / 72` and depot `56 / 72` (= W − MID) numbers in
  `style.css` too) and `.horizon__shadow` (a
  full-bleed SVG over the ground strip): `placeShadow` (from `placeSun`)
  projects each outline point by its height × 1/tan(alt) away from the
  sun's azimuth (`sunAltAz`, with `seenAltitude` adding refraction; east =
  left, north = down × `SHADOW_SQUASH`),
  measuring the elevator once into `scene.land` (reset when the sky or
  the window resizes); `shadowStrength` sets `--land-shadow` (z2, over
  the snow band). `groundSeason`
  (`YXE.home`, not snowy) switches `.horizon__crocuses` (Apr 1 to May 5)
  and `.horizon__wheat` (young Jun–Jul, gold Aug 1 to Sep 15; masked
  stalk pattern, sways with `--wind`). The palette has no green, so young
  wheat is pale lilac-ivory.
  `setUpCritters` (off with reduce motion; its full-bleed box sits after
  `.horizon__moon`, so they pass in front of the sun): `.geese` V's
  (SVG, flapping) every ~`GEESE_EVERY_S` in `geeseTime`, `.firefly`
  dots in `firefliesTime`, `.leaf`s in `leavesTime` (Sep–Oct, `YXE.home`;
  speed and direction from `breeze`, which defaults to 12 km/h from 290°),
  a `.jet` every ~`JET_EVERY_S` in `jetTime` with a `.contrail` of
  overlapping dashes that each fade over `contrailLinger` (3 s warm/dry
  up to 30 s cold/damp), a circling `.hawk` (`HAWK_EVERY_S`, `hawkTime` =
  `windyAfternoon` on weekdays, Apr–Oct at home; `windyAfternoon` = known
  wind ≥ 20 km/h, 12–6 PM, sun ≥ 8° and not hidden, ≥ 3°C or temp
  unknown) and a `.kite` (SVG, sways about its string's ground end) when
  `windyAfternoon` falls on a weekend (`kiteTime`). Home-sky birds and a
  balloon: `.pelicans` (5–10 `svg.pelican` each looping an ellipse while
  the group drifts with the breeze; `pelicanTime` = May–Sep, 11 AM–7 PM,
  sun ≥ 15°, wind < 20, ≥ 15°C; `PELICAN_EVERY_S`), a `.balloon`
  (`balloonTime` = known wind < `BALLOON_WIND` 8 km/h, May–Sep weekends,
  sun 3–20°; `BALLOON_EVERY_S`; bobs and burns in CSS) and a flock of
  `.bunting` dots (`buntingTime` = Nov–Mar with snow lying, sun > 2°, not
  storm/fog/heavy snow; `BUNTING_EVERY_S`). These register in
  `scene.tapCritters` through `tappable(node, title, detail, r)` so a tap
  names them. `?critter=geese|fireflies|leaves|jet|hawk|kite|train|pelicans|balloon|buntings`
  forces one. In `setUpSkyTaps`, `puffCloud` (light theme, not reduce
  motion) breaks a tapped `.cloud` into `.cloud-puff`s and restarts its
  drift from the left; a tap right on the sun or moon still names it.
  Eclipses: `moonRaDec` (geocentric moon with the main Meeus terms,
  ~0.06° vs PyEphem, plus parallax) feeds `eclipseAt`: lunar when the
  moon touches the umbra (1.02 × (parallax + 0.00244 − sun radius)),
  solar from the topocentric moon (Saskatoon at 486 m); both give the
  covered share (`covered`) and the offset in moon/sun radii
  (`skyOffset`, south-facing). `visibleEclipse` needs the body up;
  `placeEclipse` (from `placeSun`) moves `.moon__shadow` (an SVG circle
  clipped to the moon) and sets `--eclipse`, or shows `.sun__bite` (a
  sky-coloured disc in `.sun__disc`). `eclipseLine` (now, or the next
  20 h via cached `nextEclipse`) leads the readout turns. The moon glow's
  `--glow-k` fades it by day and in an eclipse.
  Your sky: `[data-sky-switch]` in the home hero eyebrow
  (`setUpSkySwitch`) saves geolocation rounded to 0.1° in
  `localStorage["kelbo.sky"]` and reloads; a block right after `YXE`
  swaps its lat/lon/tz (the phone's zone), `elev` 0 and `home: false`
  before anything runs. So all sky code must read `YXE` (never hard-code
  Saskatoon): `zoneMidnight` gives local midnight in `YXE.tz`, `overHere`
  the readout wording, `dayLengthFor` the season range, `auroraKp` the
  Kp needed from magnetic latitude (4 for Saskatoon). Geese, fireflies,
  calendar snow, leaves, crocuses and wheat check `YXE.home`. `?at=` reads Saskatoon time
  (UTC-6), or the phone's time in your own sky.
  `placeSun` also sets `--sun-low` (0 high, 1 near the horizon: bigger,
  stronger glow), `--sun-show` (fades the glow/halo out once set, so they
  don't peek over the short page-head sky) and `--glint-sun`/`--glint-moon`
  (the `.horizon__glint` shimmer on the ground under each). The sun's halo
  is an `outline` with `outline-offset`, its glow is `::before`; the disc
  is a radial gradient from `--sun-base` (paler core, darker rim) with an
  inset ivory rim and a tight `box-shadow` glow, and `::after` is the fine
  rays (a `repeating-conic-gradient` masked to a ring). Motion
  (sun-breathe, sun-rays, moon-float, glint-flow/sway, twinkle) is in the
  reduced-motion-safe block. `setUpSkySleep` (an IntersectionObserver)
  adds `horizon--asleep` while the sky is off screen, which pauses every
  CSS animation in it (`animation-play-state: paused`). Since 8 Dec 2026
  (speed audit) it also pauses the `element.animate()` ones running in the
  sky (critters, meteors, trains) and plays them again when it scrolls back,
  and the critter timer sends out nothing new while the sky is asleep. A
  critter's own clean-up timer can still remove it while it's paused. **Always-on
  motion animates only `transform`, `opacity` (and `translate`/`scale`),
  which the graphics chip runs by itself.** Anything else (background- or
  mask-position, box-shadow, an SVG's insides) makes the page restyle and
  repaint every frame, even when the part is hidden by day, and taps wait
  behind it: Cloudflare showed home-page taps at 0.47 s. So the glint's
  stripes and the aurora's curtains are `::before` layers that slide with
  transform, the Now dot's glow is a `::after` disc that scales, and
  `setUpLogoSleep` adds `logo--asleep` to the footer logo while it's off
  screen (2026-11-15, security cycle; idle home page 65% → 1% busy on a
  4× slowed CPU). Weather-only motion (rain, snow, drift, heat shimmer)
  still moves masks: it only runs in that weather. The ☀/☾ button cycles auto → light → dark and is
  saved in `localStorage["kelbo.theme"]`; a tiny inline script in every
  page's `<head>` applies it before paint. The home page also has the
  "Continue?" memory card (above the featured game since 2 Jan 2027,
  Kelbo, so a returning player's game is on the first screen; it was under
  "Pick a game") (`kelbo.lastPlayed`, `kelbo.visits`, set when any
  Play button is tapped; the saved link is only kept and shown when it
  points at this site or a `<name>.longlight.games` game, and its cover only
  when it is a file under `assets/`: `isOurLink`, `isOurPicture`;
  since 1 Jan 2027 a game that has left the site is forgotten, and a
  Supporter game shows only on the Worker's yes: `mayContinue`), the
  "Your badges" dialog (`[data-badges]`, opened from the Badges chip in
  the ticker, which shows `[data-badges-count]`; `BADGES` + `badgeChecks` in `main.js`: games played from
  `kelbo.played` (Play it and Play here call `notePlayed`), Completionist
  against `kelbo.gameCount`, sun badges from the real time in `YXE`'s sky,
  never with `?at=`, days in `kelbo.days`, Explorer/Insider from
  `kelbo.pages`, Wishmaker from `wishCount`; earned times in
  `kelbo.badges`; `checkBadges` runs on every page, every minute, after a
  play and after a wish, and `toastBadges` shows the "Badge earned" note,
  above the Play here frame; on a phone it drops in just under the header
  (`--toast-top`, measured from where the header ends, since it can wrap
  to two rows; 9 Dec 2026, it had covered the About page's Backstory), or
  into the sky on the home page (21 Dec 2026, it had covered the headline),
  bottom right from 64rem, so it stays off the page's words; a tap puts it
  away, and so does scrolling more than 40 px) and the NYSE market light on the Trading tile.
  The Trading page head has `[data-fx]` (`setUpFx`): the Bank of Canada
  Valet `FXUSDCAD` daily average (`recent=2`, so it shows the day's move),
  via `cachedFetch` (`FX_KEY`, `FX_MS` 3 h), labelled as a daily average
  with its date, never as live. It holds its height while it waits
  (`min-height` on `.fx`, blank via `.fx:empty`), so filling in doesn't
  shift the page, and stays blank if the call fails.
## Sky extras, tilt, the ISS, Sky this week

- The home page's ticker strip (`.ticker`, the Horizon plan's PR 3, 2026-11-19)
  sits at the bottom of the hero, under the horizon: the first two Now
  building items (`[data-now]`), a Sky chip with the next thing coming up
  (`[data-sky-week-next]`) and a Badges chip with the count
  (`[data-badges-count]`). On a phone it scrolls sideways. Each chip has
  `data-dialog-open="<name>"` and opens the matching `dialog.sheet-dialog`
  (`data-dialog="<name>"`) with `showModal()` (`setUpDialogs`): a bottom
  sheet on a phone, a centred card wider up. Esc, the × button or a tap on
  the dimmed backdrop closes it, and focus goes back to the chip. Where
  `showModal` is missing the chips hide. The old folding boxes' keys,
  `kelbo.skyWeekOpen` and `kelbo.badgesOpen`, are no longer read.

- Fun extras (2026-10-30): `setUpLand` adds `.horizon__windmill` (SVG,
  `WINDMILL_TOWER`/`WINDMILL_TAIL`, at 16% across; `.windmill__wheel`,
  its own small `<svg>` placed over the tower's hub so the spin runs on
  the graphics card instead of a layout every frame (2026-11-14), spins at `--mill-s` from `breeze()`, paused by `horizon--calm` under
  3 km/h, flipped downwind by `--mill-flip`; tap: `windmillFact`),
  `.horizon__pumpkin` and `.elevator__xmas` (lights sampled along
  `ELEVATOR`; they twinkle only under `horizon--christmas`). `holidayAt` (`?holiday=halloween|christmas|canada|newyear|valentines`)
  toggles `horizon--halloween/christmas` in `paintWeather`; `setUpCritters`
  adds `bats()` (`batsTime`), `firework()` (`fireworksTime`, Canada Day
  after dark and 11 PM to 1 AM at New Year), `tumbleweed()` (`tumbleTime`:
  known wind ≥ 25, dry, no snow; `.tumble-path`) and `combine()`
  (`combineTime`: gold wheat by day; `.harvest-path`, and `--cut`/`--cut-dir`
  on the scene drive a second mask layer on `.horizon__wheat` and the
  inverse on `.horizon__stubble`; regrows after 60 s). `?critter=` also
  takes `bats|fireworks|tumbleweed|combine` (combine forces gold wheat).
  Storms: `strike(scene, x)` draws a `.bolt` in `.horizon__bolts` (after
  the clouds) and flashes; tapping the sky in `horizon--storm` strikes there
  and shows the thunder distance; `buzz` vibrates only where supported and
  after user activation. Parade: `PARADE_TAPS` taps on the sun or typing
  "longlight" calls `startParade` → `scene.parade()` (and
  `scene.meteorBurst`), sets `kelbo.parade` for the secret `parade` badge
  (`secret: true` shows "Secret badge" until earned). `confetti` runs from
  `toastBadges`. Holding the sun (`onSun`) runs `startYear` (whole days for
  `YEAR_MS`, `swipeLine` shows the date past 2 days) and `rewindYear` on
  release; `snowOnGround` uses the calendar more than 2 days from now.
  `skyIcon` redraws the favicon `<link>` as an SVG data URL on live paints
  (cached by `iconKey`). `setUpMouseSky` sets `--tilt-x/y` from the mouse
  on fine pointers; `setUpCoverTilt` adds `.is-tilting` with `--rx/--ry`
  and a `--mx/--my` glint on `.project` cards (a mouse over the card, or a
  finger held still on it for `PRESS_TILT_MS`, so a swipe never tips a
  card; `pointerup`/`pointercancel` settle it). The `.project:hover` lift
  sits in `@media (hover: hover)`: on a phone hover sticks to the last
  card touched.
- Sky secrets and their badges (2026-11-09): `tappable(node, title,
  detail, r, onTap)` in `setUpCritters`; `onTap` runs when that thing is
  the tap's best target. The freight train calls `spot("train")`
  (Trainspotter). `stockCar` (every `CAR_EVERY_S`, `?critter=stockcar`)
  runs a tiny `.stockcar` along the tumbleweed's lane; tapping it calls
  `spot("car")` (hidden Checkered flag). `spot` saves to `kelbo.spotted`.
  Northern lights is earned when `auroraStrength` is above 0 at the real
  time. `setUpLogoSecret` (home page only): the header logo scrolls to
  the top, and `LOGO_TAPS` taps in 3 s run `stingRise` and `confetti` and
  set `kelbo.logoSecret` (hidden Lightkeeper). 19 badges in all.
- Party-member secrets (2026-11-09). They nod to the Girlfriend and the
  Chihuahua on `about.html`, unnamed, using only wording from that
  character sheet (see the Privacy rule in `CLAUDE.md`); never add a new
  detail about either. One heart, `HEART_PATH`, is shared; `floatHeart(scene,
  x, y)` floats a lilac `.horizon__heart` up from a page point (off with
  reduce motion).
  - Home Base: `setUpLand` keeps the elevator's top window as
    `scene.homeLight`; `targets` in `setUpSkyTaps` lists it (r 10, before
    the elevator so it wins the tap) only in the dark theme on the home
    page (`[data-badges]`). Its `onTap` floats a heart and calls
    `spot("home")` (hidden Home Base badge). Preview `?at=night`.
  - True North (Kelbo's made-in-Canada pick, 17 Dec 2026): `setUpLand`
    puts a small flag on a pole at the end of the depot's platform in
    every sky (`.depot__flag`, its clay cloth `scene.flag`, rippling in CSS,
    still with reduce motion). `targets` lists it (r 5, before the depot).
    Its `onTap` floats a clay leaf (`floatLeaf`, `LEAF_PATH`, the same leaf
    as the footer stamp) and `findLeaf` adds `"maple_leaf"` to
    `kelbo.passport.found`, which earns the secret Passport badge True
    North (`found` rule, `passport/badges.json`).
  - Wish twist: in `wish`, after the milestone label, a wish past the
    first has a `WISH_TRUE_CHANCE` (1 in 12) of "Wish granted" and a
    heart. `?wish=true` forces it. No badge, not in the README.
  - Valentine's Day: `holidayAt` returns `valentines` on February 14
    (`?holiday=valentines`); `heartsTime` and `valentineHeart()` in
    `setUpCritters` send a tappable `.valentine-heart` up every
    `HEARTS_EVERY_S` (`?critter=hearts`); `horizon--valentines` turns the
    elevator's windows lilac after dark. No badge, not in the parade.
  - Moose Attack: `setUpMooseAttack` (About page) on the `.party__icon`
    holding `.party__dog`. Each tap adds `party__icon--bump` (leaning by
    `--bump-x/y` toward the finger); `MOOSE_TAPS` taps in 3 s add
    `party__icon--petted`, run `confetti` and set `kelbo.mooseAttack`
    (hidden "Petting achieved" badge). The keyframes are motion-only.
  - The third dog: `thirdDogLine` follows `sunDogLine` in the daytime
    readout, on the same `sunDogStrength` days.
  - `404.html`: `.lost__head` puts a second copy of the portrait SVG
    (`.party__dog.lost__dog`) beside "Wrecked." (it said "Lost?" until the
    crash test, Nov 2026). It is plain HTML so it shows
    with no script; a change to his markings goes in both files.
- Tilt sky: `setUpMotion` (home hero `[data-motion-switch]`, shown only
  with `pointer: coarse` and DeviceOrientationEvent; iPhone
  `requestPermission` after the tap; choice in `localStorage["kelbo.motion"]`,
  so page-head skies follow too). Tilt sets `--tilt-x/--tilt-y` (-1..1,
  `TILT_DEG`, "level" drifts with `TILT_SETTLE`); the translate rules on
  stars, meteors, aurora, moon and clouds are in the no-preference block.
  The compass (`webkitCompassHeading`, or 360 − alpha on Android's
  `deviceorientationabsolute`) sets `skyFacing`; star, planet and meteor
  radiant x always go through `skyX(az)` (180 = south, never hard-code
  `(az - 90) / 180`). It adds `.horizon__facing` ("Facing north", home only)
  and `horizon--sun-behind`/`horizon--moon-behind` (dimmed).
- The ISS (main.js, the block before "The moon"): `loadIss` fetches the
  CelesTrak OMM JSON (`ISS_URL`, CATNR 25544) via `cachedFetch`
  (`ISS_KEY`, `ISS_MS` 6 h, eight fields kept); `sgp4Init`/`sgp4At` are a
  hand-written near-Earth SGP4 (WGS-72, checked against satellite.js to a
  few metres; deep-space orbits rejected), `issLook(t)` turns it into
  alt/az/range for `YXE` (TEME to Earth-fixed with the site's GMST, WGS-84
  observer) plus `sunlit` (cylindrical Earth shadow), or null when the
  elements are over `ISS_STALE_MS` (4 days) from t. `issSeen` = alt ≥
  `ISS_SHOW_ALT`, sunlit, sun ≤ `ISS_DARK_SUN` (−6°). `placeIss` (from
  `placeSun`) makes `.horizon__iss` with a `b.iss` dot (name span on the
  home sky only), placed with `skyX` and the `STAR_TOP_ALT` height map;
  while seen on the live sky it re-places itself every second
  (`.iss--glide` CSS transition, motion block only; every 5 s without
  gliding under reduce motion). Tap tip in `setUpSkyTaps`; `issLine`
  joins the night readout turns; `issPasses` (30 s steps, alt ≥
  `ISS_PASS_ALT`) feeds Sky this week (peak ≥ `ISS_WEEK_ALT`, top 5).
  `?critter=iss` shows `issPreview`, a pretend 40 s pass.
- Sky this week (`[data-sky-week]`, the Sky dialog, home only):
  `skyWeek(t)` steps the 7 days from local midnight hourly: tonight's
  planets (sunset + 1 h, alt > 6°, > `GLARE_DEG` from the sun), moon
  quarters (`FULL_MOON_NAMES` by month), moon–planet passes under
  `NEAR_MOON_DEG` and planet pairs under `NEAR_PLANETS_DEG` (geocentric,
  with `viewing` picking after dark / before dawn), equinoxes and
  solstices, `SHOWERS` peaks, `visibleEclipse` every 15 min, and the
  sunset trend. `skyGap` returns degrees. `showWishes` renders the wish
  count and `WISH_BADGES` (a badge also shows in the tap tip).
  Forecasts (main.js, "Forecasts for Sky this week"): `loadKpCast`
  (NOAA `noaa-planetary-k-index-forecast.json`, unmeasured 3-hour blocks
  only, `KP_CAST_MS` 3 h) adds a "Northern lights possible/likely" row
  per night whose dark block (sun below −12°) reaches `auroraKp()`;
  `loadClouds` (Open-Meteo hourly `cloud_cover`, 8 days, kept as
  `{start, cover}`, `CLOUDS_MS` 1 h; `cloudAt(ms)`) puts a Clear sky /
  Some cloud / Cloudy tag on rows that carry a `look` time (`add`'s 4th
  argument: planets tonight, moon and planet passes, showers, eclipses,
  ISS passes, aurora). `setUpSkyWeek` redraws once they and the ISS
  orbit settle, and the note names the sources. `loadAlerts`
  (Environment Canada `api.weather.gc.ca` weather-alerts, `bbox` round
  `YXE`, `skipGeometry`, deduped by name, warnings first, `ALERTS_MS`
  15 min; Canada only) feeds `setUpAlert`: the `[data-horizon-alert]`
  pill on the home sky (phones: in the ground strip on the right, the
  readout kept clear by `--alert-room`; from 40rem: left, above the line;
  `--warning` solid clay)
  linking to weather.gc.ca's page for those coordinates; it stops
  pointer events reaching the sky. Previews: `?kpcast=5`, `?clouds=10`,
  `?alert=warning|watch|advisory`; plain `?at=` skips all three.
## Saves, sound, offline, studio catalogue

- **extras.js** (Kelbo, 13 Dec 2026): the ISS orbit maths (`sgp4Init`,
  `sgp4At`), `setUpCritters`, Blueprint mode and the crash-test 404 live
  in `extras.js`, not `main.js`, so the first load is about 18% smaller
  (live, gzipped: main.js ~73 KB, extras.js ~17 KB). No page has a tag
  for it: `loadExtras()` in `main.js` adds it once, next to `main.js`, and
  returns a promise; call those functions only in its `.then` (the
  critters in `setUpHorizon`, the ISS in `loadIss`, Blueprint and the
  crash test in `init`). Both files are plain scripts sharing one set of
  names, so `extras.js` uses `main.js`'s helpers freely; never declare a
  name in both. It's in `sw.js` `CORE`. A new heavy extra that isn't
  needed in the first second can go there the same way.

- Shrinking the live copy (8 Dec 2026, Kelbo's pick from the speed audit):
  `deploy.yml` runs `.github/scripts/shrink.mjs _site` before the check.
  It takes the comments out of every `.js` and `.css` file in the live copy
  (main.js about 129 -> 81 KB gzipped, style.css 54 -> 31 KB), keeping every
  newline so a line number in an error points at the same line in the repo.
  It skips `sw.js`, `passport/kit/` and `passport/dev/`, and leaves HTML
  alone (inline scripts are allowed by fingerprint in the CSP). Each shrunk
  `.js` must pass `node --check` or the original goes back, with a warning.
  Adapted from PEW's `tools/shrink.js`. The repo's files keep every comment,
  so edit them as before. To try it: copy the site to a folder
  (`git archive HEAD | tar -x -C /tmp/site`) and run it on that.

- Saves: since November 2026 each game has its own address
  (`<game>.longlight.games`) and its own storage, so the studio site can't
  protect their saves; each game asks `navigator.storage.persist()` itself
  and has backup files (save code in a .txt) with a reminder. `notePlayed`
  still calls `keepStorage`, which asks once per page for the site's own
  storage (badges, last played). Old saves stay on `jxstrr0.github.io`.
- Sun motion (November 2026): the logo's sun breathes (`logo-glow`,
  `logo-halo`; in the header logo they play once and hold still, since the
  frosted header redraws whole for any change inside it, Kelbo 2026-11-14;
  the footer logo keeps breathing) and sits up to `LOGO_DIP` (3) logo units lower near sunrise,
  sunset and at night (`--logo-dip` on `<html>`, set in `placeSun`, so it
  follows swipes and the spin; the line in front hides the drop).
  `stingRise` replays the whole rise on `.logo--sting` timed to the sting
  (swell, lands on its stop at 1.39 s), restarting it with one frame of
  `logo--reset` (no animation) so the glow, halo and ray replay too; `logo--hold` keeps the sun down until the
  sound starts (set by each page's `<head>` script before the first frame;
  released quietly after `STING_WAIT_MS`, 4 s, or at once with no file). `placeLowSun` sets
  `--sun-flat` below `LOW_SUN_DEG` (4°) with `horizon--low-sun` (squashed
  `scale`, `sun-wobble`) and `horizon--rim` (setting, under `RIM_DEG` 1.5°:
  `sun-rim` ripples the border-radius). `horizon--breezy` (known wind ≥
  `BREEZY_KMH` 20, in `paintWeather`) adds `ray-flicker` to the rays.
  Tapping the sun calls `sunFlare` (`.sun-flare`: streak and rings, WAAPI,
  not with reduce motion). `skyIcon` adds SMIL `<animate>` to the tab
  icon's glow (only Firefox animates tab icons).
- Studio sting: `assets/sounds/longlight-sting-v2.mp3` (2 s, made by Kelbo
  with ElevenLabs, mastered to -16 LUFS; `assets/sounds/CREDITS.md`; the
  louder original was deleted on 2026-11-16). A changed
  sound needs a new file name, because `sw.js` serves sounds from its saved
  copy first. `setUpSound` (main.js) adds a "Sound off/on" button to the
  end of every footer line (`.sound-toggle`; its name is "Sound" with
  `aria-pressed`, the on/off word is `aria-hidden`), saved in
  `localStorage["kelbo.sound"]` and kept in step across tabs (`storage`
  event); off by default, and the file is only fetched once it's on.
  It plays through Web Audio, not `<audio>`: one `AudioContext`, made the
  first time it's needed, and the file decoded once (`loadSting`); a tap
  only wakes the engine (`playSting`), the sound is booked `STING_LEAD_S`
  ahead with a `STING_FADE_S` fade-in, the sun is let go when the sound
  reaches the speaker (`getOutputTimestamp`, else the output latency), and
  the engine is suspended once it ends or on Sound off. `STING_SESSION`
  ("ambient") makes an iPhone mix it with the visitor's music and keep
  quiet on silent. Turning it on plays the sting (just after the tap, so
  the switch repaints first); with Sound on,
  the first page of a visit (`sessionStorage["kelbo.stingPlayed"]`) plays it
  with the logo's rise: the sun waits below its line for the sound, so on a
  phone (sound blocked until a tap) both start at the first tap or key
  (`pointerup`/`click`/`keydown`; taps on links are skipped so the next page
  does it; a page in a background tab waits until it's shown). `pagehide`
  stops it. With Sound on, the home page also loads it when idle
  (`setUpLogoSecret`), so the logo secret's fifth tap plays at once. Not in
  `sw.js` `CORE`. It's the site's only sound.
- Offline: `sw.js` (root, registered in `init`) precaches `CORE` and is
  network-first for same-origin GETs (saved copy on failure, `index.html`
  for unknown pages offline; `game-<slug>.html` and `lab-<slug>.html` that
  were never opened go to `game.html?g=` and `lab-item.html?p=`, which are
  saved), except everything in `assets/` (pictures,
  fonts, sounds; since 8 Dec 2026, speed audit): saved copy first,
  refreshed in the background. Pictures (jpg, png, webp) check for a newer
  one first and fall back to the saved copy after `PICTURE_WAIT` (Kelbo,
  21 Dec 2026: his phone kept showing old covers), so one replaced under
  the same name shows on the next visit. `CORE` leaves out the trading desk's and the Passport's own
  code and data (journal, scan, briefs, passport/ files, about 110 KB
  gzipped) so a first visit on a slow phone doesn't download them; they
  are saved when those pages are first opened. Their pages stay in `CORE`. Each
  page is saved once, under its address without the `?...` part (`keep`),
  so the cache can't grow with every different `?x=`. Bump `CACHE`
  if it ever serves stale files; add new top-level pages to `CORE`. Its
  cleanup deletes only `longlight-*` caches; keep it that way (never delete
  another prefix).
- Studio catalogue: `.github/LONGLIGHT-STUDIO.md` is the master copy of the
  public catalogue of every game (looks, names taken, storage prefixes,
  reuse map, ideas), copied into each game repo's root. It lives in
  `.github` so it isn't published; it never describes Kelbo's private repos.
  Update it here first, then recopy.
## Pages, sections, logo and header

- Blueprint mode (home page only, Nov 2026, Kelbo's idea #2):
  `setUpBlueprint` in `main.js` and the "Blueprint mode" section of
  `style.css` (just before Glass). The `.bp-toggle` button in the sky's
  top right corner (`.hero__stage`; round, icon only, under 40rem), or the B key (not while typing or with a dialog open), puts
  `bp` on `<html>`; the choice is saved as `kelbo.blueprint` ("on").
  The look is all CSS: one rule strips fills, shadows and filters from
  everything but the drawing layers, covers go through the `#bp-edges`
  SVG filter (`feConvolveMatrix` edge finder) and card clips (`video`) are
  hidden so the still cover is drawn instead. The pencil work is SVG drawn
  by script: `.bp-hz` in the horizon (hatched ground, the sun as a circle
  with centre marks where the real sun is, clipped at the horizon, with
  its label on the side that has room; a 500 ms check redraws it when the
  sun moves), and `.bp-layer`, the size of the page (dimension lines on
  the headline and the spotlight, a "START HERE" leader to the
  featured game, numbered tags on the game tiles). `.bp-sheet` under the page is
  the parts list (from the cards), the notes and the title block. They
  redraw on resize, and the sheet when the card grid changes. The paper
  colour is `BLUEPRINT_PAPER` at the top of the section ("purple",
  Kelbo's pick on 27 Nov 2026, or "blue"; `?paper=purple` or `?paper=blue` previews one without
  changing it); the colours are the `--bp-*` tokens, purple under
  `html.bp--purple`. Turning it on or off wipes left to right with a View
  Transition unless reduced motion is on. The sticky header, dialogs and
  the badge toast keep solid paper.
- The crash-test 404 (Nov 2026, Kelbo's idea #6): `.hero--crash` on
  `404.html` and `setUpCrashTest` in `main.js` (the "Crash test" section of
  `style.css`). With script on, it unhides `[data-crash-report]` and parks
  a `.wreck` on the horizon: the 13 `PARTS` (a "404" in three pieces, a
  bumper, a torn nav bar, a cracked Scrapline card, a sticker, nuts, a
  spring and the sun hubcap), each resting on the ground or on others.
  Tapping a part knocks it off and anything resting on it follows; a
  drag throws a loose part (the hubcap rolls). When all are off, the
  "Total loss" stamp shows and the button reads "Rebuild the wreck". The
  "Knock one loose" button does the same from a keyboard. With reduced
  motion parts drop straight to the ground with no flight. Without
  script the page is the plain 404.

- The home hero (Horizon plan, `.github/HOME-HORIZON-PLAN.md`, PR 1):
  `.hero--home` scopes its styles; the `h1` is `.hero__name--promise`
  ("Built in the long light." since 13 Dec 2026, Kelbo; before that
  "Long games for short breaks.", and "Deep games for small screens."
  until 23 Nov 2026), the line under it reads "Browser games, tools and
  research, made in Saskatoon by Kelbo." (no game count, and no "Nothing
  to install, no account to make." since some games are Supporters-only),
  the studio name is `.eyebrow__studio` in the kicker, and
  the hero has no buttons (21 Dec 2026): the featured game's Play, right
  under the sky, is the page's one loud button. On phones
  (`max-width: 39.99rem`) the hero's sky is 140px and its ground 3.25rem
  so the games come up sooner. `404.html` shares `.hero__name` but not
  `.hero--home`.
- The featured game and the tiles (site refresh, Kelbo, 21 Dec 2026; home
  and Games pages share both, and `<main class="games-look">`).
  `featuredGame` picks the first game with `featured: true` (else the
  first game). `setUpSpotlight` fills `[data-spotlight]` with it: a large
  cover (the clip plays there), the name, the tagline, "Free, nothing to
  download." and a clay Play, the one loud button on the page. Those words
  are true because Supporters-only games are never in this list. The cover
  is on top on a phone and on the left from 56.25rem. Without JavaScript
  (`:root:not(.js)`, so the page's `<head>` script must add `js`) or with
  no game, the band is hidden.
  `setUpTiles` fills `[data-projects="tiles"]` (`.tiles--home`,
  `.tiles--games`) with every other game in projects.json order
  (`gameTile`): a large cover, the name (the link to its game page), the
  genre as plain text, the `pick` label ("GF's pick") beside or under it,
  and a quiet Play. The game's `colour` in projects.json (required for a
  public game, `check-site.mjs`) is the stripe under each cover
  (`dressGame`, `--game`). It is decoration only: words never sit on it.
  This replaced the slate Featured card, the "GF's pick" card beside it,
  the hero's game row and buttons, the grid cards with their filter chips
  and the Games page's short rows.
- "Today at Longlight" (Kelbo, 22 Dec 2026; home, under the featured game;
  `setUpToday`): a card for each public game with a `daily` in
  projects.json, linking to the game itself. The site can't read a game's
  storage, so it never says "played" or shows a streak; a daily that isn't
  open on a first visit says when it opens (`opens`), and those come last.
  When a game changes its daily or when it opens, fix its `daily` here.
  Supporter games stay out of the strip; their dailies show on their
  Workbench rows (see "The Workbench").
  Each row's bold name ends in an arrow, and so do the "From the studio"
  titles (CSS `::after`, 2 Jan 2027), so the rows read as links.
- `.hero--home .hero__top` keeps `pointer-events: none` (its children
  `auto`) so taps in its empty space reach the sky.
- Page changes: cross-document view transitions (`@view-transition`)
  with `.site-header` and `.page-head .horizon` named so they stay put;
  all inside the no-preference block.
- The cover hop (2026-11-09): `.game__cover` is named `game-cover`;
  `setUpCoverHop` gives a tapped card's cover the same name (`data-hop`,
  cleared on `pagereveal`) and leaves `{to, src, at}` in
  `sessionStorage["kelbo.coverHop"]`. The inline script after the game
  box in `game.html` puts that picture in a `.game__top` at once (same
  origin, under 8 s old, right page) so the new page has a cover in its
  first frame; `setUpGame` then rebuilds the box as usual. Keep
  `data-projects="game"` on the box: `make-game-pages.mjs` looks for it.
- Moving covers: a project with `clip` gets `data-clip` on its cover
  (`watchClip`); `clipObserver` plays a muted looping `<video
  class="project__clip">` over the picture once it has been 60% in view
  for 0.7 s, three times through, and pauses it below that. Off with reduce motion and Data Saver (`SAVE_DATA`).
  `.project.reveal .project__cover::before` is the one-time light sweep.
- The scroll sun: `setUpScrollSun` adds `.scroll-sun` (fixed, right
  gutter, `--p` 0 to 1, `--top` under the header) on pages with more than
  0.6 of a screen to scroll. Off with reduce motion and in print. While
  it shows, `html.has-scroll-sun` hides the browser's own scroll bar on
  touch screens (`pointer: coarse`), so a phone shows one marker, not two.
- About's character sheet: `setUpSheet` splits `.sheet__name` into
  `.sheet__ch` letters (the name stays in `aria-label`), adds
  `sheet--boot`, then `is-on` when the head is in view (label, typed
  name with a cursor, stat boxes ticking on); `.party__member--slide`
  members use `reveal`. `setUpQuests` fills `[data-projects="quests"]`
  under Status: unfinished projects first (highest `spot` first), then
  finished, each a `.quest` row with the cards' `.field` bar.
- Motion lives at the bottom of `style.css`, all inside
  `prefers-reduced-motion: no-preference`; `main.js` handles scroll reveal
  and smooth filtering (FLIP) and skips both when reduce motion is on. Content must never depend on JS or
  motion to become visible.
- Tools live in `tools/<name>/` with their own `index.html`, CSS, and JS,
  reusing `../../style.css`. They run in the browser only (localStorage,
  no server), so their data stays on the visitor's device.
- Sections: `games.html`, `trading.html`, and `tools.html` each list the
  projects whose `category` matches the list's `data-category` (Game,
  Trading, Tool). `games.html` is the exception since 8 Dec 2026 (Kelbo):
  the featured game's big card, then every other game as a tile (above),
  in Kelbo's lineup order. `.page-wide` on the page's `<main>` widens it to
  86rem from 64rem. `workbench.html` is wide too and keeps the short rows
  (`shelfRow`, `.shelf`): small cover, name, tagline, genre, Play; tiles
  four across from 64rem. `projects.html` ("All") was taken off the site on 8 Dec 2026
  (Kelbo): it only repeated Games and Trading. `404.html` sends the old
  address to `games.html`, and the Explorer badge counts Other instead.
  Trading = anything for the trading day (Agent Fleet is there, since its
  bot is the weekly market scan); Tool = every other tool (the winter
  roads checker goes here). `tools.html` was `ai.html` until November 2026:
  `404.html` sends `ai.html` there. Since November 2026 Tools is hidden: it
  is out of the menu, off the home page and not needed for Explorer, but
  `tools.html` and the tools still work at their addresses. While it has
  no tools (December 2026) it carries `noindex` and is out of
  `sitemap.xml`; undo both when the first tool lands.
  The home page's mode tiles (Games, Trading, All) gave way to the studio
  row in the Horizon plan's PR 5 (2026-11-19): "From the studio",
  since 21 Dec 2026 two plain lines (`.studio-lines`) instead of cards.
  `setUpStudioRow` fills the Trading line with
  the Trading projects' titles joined by " · " (`[data-trading-names]`);
  its `[data-market]` is the market light (`setUpMarketLight`, NYSE
  hours, holidays and 1:00 pm early closes: `isMarketDay` and
  `marketClose` in `main.js`, which `briefs.js` uses too).
  The Devlog line (`[data-devlog-latest]`) shows the newest post from
  `loadDevlog` whose `game` is empty or a shown game (so posts about hidden
  games stay off, as on devlog.html): the title, the body's first sentence
  and the date, linking to `devlog.html#<devlogId>`.
  The HTML's own words stay if devlog.json can't load.
- `devlog.html` is the devlog: `setUpDevlog` renders `devlog.json`
  (`{"posts": [...]}`, newest first; `date` YYYY-MM-DD, `title`, `body`
  split on blank lines, optional `game` = a projects.json title) as dated
  `.post` cards with ids from `devlogId` (date + title slug) so posts can
  be linked; `addGameDevlog` lists a game's posts on its page above "More
  Longlight games". A post whose `game` is a hidden project is left off
  the page (and the feed) until that game is un-hidden. Posts speak as Longlight and report only real changes.
  `check-site.mjs` checks the fields, the order and the `game` titles.
  "Find a post" is `.devlog-side` (`setUpDevlogSide`; Kelbo, 8 Dec 2026;
  on phones since 2 Jan 2027). Below 64rem wide it is only the game chips,
  above the posts (All, Studio news for posts with no game, then each game
  with posts); a tap hides the other posts. From 64rem it is a panel right
  of the posts that stays in view: the same chips, a By month list, and the
  feed, What's new and Games links.
  A long post folds: `renderPost` shows the first `POST_FOLD_KEEP` (2)
  paragraphs of a body over `POST_FOLD_AT` (2,400) characters, then a
  "Read on" button. `openPost` unfolds one, and a link to a post
  (`#devlogId`) always lands on it open, switching the chips back to All
  if they were hiding it. The folded part is `hidden="until-found"`, so
  find-in-page opens it in browsers that know that value. On paper every
  post, journal entry and brief section prints in full (`@media print`);
  the brief's Sources print only when open.
  Linked from the Other page and the What's new intro; in
  `sitemap.xml` and `sw.js` `CORE`.
- `feed.xml` is the RSS feed (devlog posts plus each listed game's newest
  release), written into `_site` by `.github/scripts/make-feed.mjs` in the
  deploy, after `make-game-pages.mjs`, so it never exists in the repo. Devlog
  items link to `devlog.html#<devlogId>`; release items use `released` (the
  release's day, filled by `sync-releases.mjs` in the deploy copy only) and
  link to `game-<slug>.html`; hidden games, posts about them and releases with no date are left
  out; newest first, at most 40. URLs are absolute (an exception to the
  relative-links rule). Index, Games, Devlog and What's new have a
  `rel="alternate"` link to it in the `<head>`; Devlog and What's new link it
  in their intros. Test with a `_site` copy. `make-feed.mjs` drops the
  characters XML can't hold and skips an item whose date isn't a real day;
  in the deploy the Site check then reads `feed.xml` the strict way
  (`feedProblem`) and fails if it isn't well-formed.
- `press.html` is the press kit: a fact sheet (`.facts`, the game count
  filled by `setUpPress` into `[data-press-count]`, and the "We make
  browser games ..." line, built into `[data-press-kinds]` from each listed
  game's `kind` in `projects.json`, like "an engine builder"; give a new
  game one), the logo files in
  `assets/press/` (`longlight-logo-dark/light`, SVG with the letters as
  paths and fixed colours, plus 2× PNG; remake both if the logo changes)
  and the sun icon, the five colours, and a `data-projects="press"` list
  where `setUpPress` shows every game (cover, status, version, summary,
  game page and Play links, each screenshot as a link to the file).
  Linked from the Other page, in `sitemap.xml` and `sw.js` `CORE`.
- `gallery.html` is the art gallery: plain HTML, no script. Pictures sit
  in `assets/gallery/` (640 wide, 480 for tall ones, plus `@2x`; six
  reuse their game's cover from `assets/covers/`), grouped
  under each listed game (`.gallery`, CSS columns so tall and wide mix
  uncropped); each links to its big copy. Every caption says how the
  picture was made (captured from the live game, a render from the
  game's own Blender scripts, or for On the Record a frame from the
  game's own 3D court view, run locally on a throwaway page). No AI art (taken off on 2026-11-27).
  Linked from the Other page and the bottom of `games.html`
  (`.games-more`), in `sitemap.xml` and `sw.js` `CORE`. Hidden games stay out.
- "Updated January 2, 2027" (Kelbo, 2 Jan 2027): `updatedText` in
  `main.js` reads a game's `released` day, which only the deploy's copy of
  `projects.json` has (`sync-releases.mjs`), and adds it after the version
  line on the game page and the What's new row. The repo's file has no
  `released`, so a local copy shows no date; test with a `_site` copy.
- `whats-new.html` is a `data-projects="news"` list: `setUpNews` in
  `main.js` shows every project with a `version` or `latest`, in
  `projects.json` order, with no dates (the file has none). Linked from
  the Other page and listed in `sitemap.xml`.
- `other.html` is "Other" in the nav (Kelbo, 7 Dec 2026): a side directory
  for the pages that used to crowd the footer. Plain HTML, no script of its
  own. On top a tip card (`.other-support`) whose button reads "Support the
  studio" and goes to `support.html`, never straight to the payment page
  (the Site check allows the payment link only there). Then groups of
  link cards (`.other-list`, `.other-link`): Work together (Work with
  Longlight), Follow along (What's new, Devlog, the RSS feed), The studio
  (About Kelbo, Say hello, Press kit), Supporters (the Workbench, Your
  Supporter account) and Extras (Gallery, Passport), and a line pointing at
  the footer's Sound switch. Each card has a small line icon on a tinted
  tile (`.other-link__icon`, inline SVG coloured by `--secondary`), text
  lined up at the top, and cards in a group the same height. The Supporters
  heading has the footer's colour-cycling crown and its cards a slowly
  moving clay/purple/lilac border (still for reduced motion). One column on
  a phone, two from 40rem (an odd last card spans both), three from 60rem,
  where a group of one or two carries `other-list--one` / `--two` so there
  are no gaps (restyle: Kelbo, 8 Dec 2026). In
  `sitemap.xml` and `sw.js` `CORE`. **The footer is short on purpose**: the
  copyright line, then Work with me, Support the studio, Other pages and
  the Sound switch. Above it sits a small "Made in Canada" pill with a
  maple leaf (`.made-in`, Kelbo, 17 Dec 2026; plain HTML in every page's
  footer, the same leaf drawing as the games' studio foot), so
  `setUpSound` skips that `p` and the Supporter crown. A new side page gets a card on `other.html`, not a
  footer link. (8 Dec 2026: Kelbo picked "Work with me" for the footer, and
  "Say hello" left it so the links still fit one row at 360px; Say hello
  stays on Other. At 320px "Other pages" wraps to a second line.)
- **Work with Longlight** (`work.html`, Kelbo, 8 Dec 2026): the freelance
  page. The page head is the hero (`.page-head--work`, a smaller headline
  and a Start a project button down to `#start`; headline "Browser games,
  websites and web apps, built fast."), then Games I make
  (`.work-cards`, two cards: museums/schools/events and sound and physics;
  mini-games and prototypes are packages), Work you can play (`.work-shows`, four game covers with
  a "What this shows" line and Play), Game packages (`.work-packages`: Starter
  prototype, Mini-game, Campaign game, Custom build; no prices on the
  page, each says "Contact me", Kelbo's call; each button's
  `data-project-type` picks that package in the form), Websites and
  software (`.work-packages--three`, three across on wide screens: Websites,
  Web apps and tools, 3D product viewers, Data pages, Website tune-ups,
  Small AI automations, each "Contact me" with a "See it:" line naming
  Longlight work that proves it; Kelbo picked all six, 8 Dec 2026; each
  `data-project-type` must match one of the form's Project type options),
  How it works
  (`.work-steps`), Questions (plain `<details>`, `.work-faq`) and the
  project form. The form posts to the contact Worker like Say hello:
  `formBody` (`main.js`) folds the boxes marked `data-detail`
  (organization, project type, budget, timeline) into the top of the
  message as "Label: answer" lines and adds `kind=work`, which the Worker
  turns into a "Project enquiry from ..." subject. Its three drop-down
  lists carry `data-picker`, so `setUpPickers` (`main.js`, styles under
  "Longlight drop-down lists" in `style.css`; Kelbo, 8 Dec 2026) swaps the
  phone's grey system menu for a Longlight panel: a button like the text
  boxes, a rounded list with a dusk glow, the picked choice marked with a
  half-set sun. The real `<select>` stays hidden in the form (same answer
  sent; without JavaScript the plain styled one shows). Keyboard and
  screen readers follow the select-only combobox pattern. Anything that
  sets a list's value in code must fire `change` on it so the button
  updates. Add `data-picker` to any new `<select>` on the site. It is the one page with
  its own link preview picture, `assets/social-work.jpg` (1200x630, the
  elevator and four games on their colours; `OWN_PREVIEW` in `check-site.mjs`).
  Linked from Other ("Work together") and every footer. In `sitemap.xml`
  and `sw.js` `CORE`.
- **The year in review (2026.html, Kelbo, 31 Dec 2026).** A fixed page with
  its own `year.css` and share picture (`assets/social-2026.jpg`, listed in
  `OWN_PREVIEW`). Nothing on it updates. Where the numbers came from, all
  read early on 31 December: games and their dates on the site from the
  history of `projects.json` (Regina time; "on the site" is public or on
  the Workbench, never hidden); 1,100 versions, the 208 and the 110 in a
  day from the version tags in the fourteen game repos (the first are from
  9 November); 96 days from the first commit in Prairie Engine Works' repo
  (26 September); the Lab's numbers from `lab.json`; the brief's from
  `briefs/` and `report-cards/index.json`. "Nine more never got that far"
  are the games that were only ever `hidden`; they aren't named.
  **Changed on 1 Jan 2027** when four games came off the site (Kelbo): the
  counts now cover the ten that are left, from the same version tags: 887
  versions in all (1,100 less Burn Rate 55, Frontier Lab 35, Hull Down 120,
  Nosebleed Stakes 3), 109 on 21 December (110 less one of Burn Rate's).
  The four keep their bars under "Left on New Year's Day", without links.
  The share picture was redrawn to match (`?v=2`). Later that day Funded and
  Bump Stop moved to the Workbench; they still count, so the ten are "eight
  for everyone, two on the Workbench". Linked
  from Other and from "From the studio" on the home page; that home line
  can come off when it stops being news.
- Games each live in their own repo with their own GitHub Pages site
  (350Chev, SeasonTicket, FrontierLab,
  Lombard, Scrapline). Lombard's card clip, cover (the clip's first
  frame), tall clip and shots (22 Dec 2026, Kelbo) are filmed from a local
  copy of the game with outside addresses blocked, its clock stepped one
  thirtieth of a second per frame: a gold Pobeda wristwatch bought at the
  counter on the card, a brass samovar on the tall clip. Scrapline's is a live fight with the UI hidden: Splinter and Türkeil
  locked together in the corner by the SCRAPLINE boards. This site only links to
  them via `link` (the Play button) and `code` (the repo). The home
  page "Pick a game" and the Games page show large tiles (`setUpTiles`, see
  "The featured game and the tiles"). While projects.json loads, the
  "Loading games..." note holds the space; without JavaScript only the
  `noscript` line shows. `featured` picks the
  home spotlight (below) and records the four covers in the link preview.
  `hidden: true` drops a project everywhere: both `projects.json` loads in
  `main.js` filter it out, `make-game-pages.mjs` makes no page for it, and
  `devlog-draft.mjs` / `release-lines.mjs` skip it. Escapement
  was removed from the site entirely on 2026-11-16 (Kelbo deleted its repo),
  and so was The Whip on 2026-11-25 (entry, cover, clips, screenshots,
  devlog posts and Passport line all gone).
  Hull Down (the tank design game, hulldown.longlight.games) was added
  hidden too (Kelbo, 2026-11-11); its cover is a tank climbing the step on
  the test range (22 Dec 2026). It has no release workflow yet, so it carries no
  version until one is added.
  Funded (the prop-firm trading game, funded.longlight.games) was added
  hidden as well (Kelbo, 2026-11-12) and went on the site the same day; its
  cover is a live trading day's chart, captured from the game, and its clip
  and screenshots were recorded from the live game at a phone size. Its
  `publish-release.yml` (from 0.8.0.0) publishes a release whenever
  `VERSION` in its `js/config.js` changes. Its card clip, cover, tall clip
  and four phone screenshots (2026-12-21) are the glass terminal look of
  0.16.0.0, filmed from a local copy of the real game with Playwright:
  `page.clock.install()` before `goto`, then `pauseAt` once it has loaded
  (install alone lets real time run) and `runFor` one thirtieth of a second
  per frame. The card clip is a news jump bought, flattened for +$1,040 and
  bought again, 1280x960 and 8.5 s, turned so it opens on the climb; the
  cover is its first frame. The tall clip is day 4 to the bell and the pass.
  Bump Stop (the rally-raid truck builder, bumpstop.longlight.games, repo
  `Jxstrr0/BumpStop`) was added hidden (Kelbo, 2026-11-25) at its PR 0,
  and went on the site on 2026-11-27 at 1.20 (Kelbo), after Burn Rate,
  with status Released (1.0 shipped on 2026-11-26) and a How to play card.
  It was for Supporters from 19 Dec 2026 and public again from 22 Dec, once
  it had its works livery look (1.55; its colours are in `game-look.css`).
  Its clips, cover and phone screenshots (22 Dec 2026) were filmed from
  a local build with `?tier=ultra`. The card clip is a jump at 62 km/h in the
  Sawbuck Fall Fair Jump-Off, painted Hunter orange, with a camera hook added
  to a scratch copy of `trackView.ts` only, half speed in the air; it opens
  on the truck over the jump, which is also the cover. Phone screenshots 6
  (the co-driver's question in a raid, Cold Start 300) and 7 (Shakedown) were
  added on 28 Dec from 1.62.7.0; the rest still match the game.
  Its `publish-release.yml`
  publishes a release when `VERSION` changes. Kelbo chose
  (2026-11-27) to have the Release Writer write its card lines (about
  US$0.05 a call, up to 4 a day while it ships daily: about US$2 to US$6 a
  month), so it was not on `SKIP_REPOS`; he chose the same again when it came back
  for everyone on 2026-12-22. It went to Supporters on 2026-12-26 and came
  back on 2026-12-28; it's on `SKIP_REPOS` since then, until Kelbo says yes
  to the cost again.
  How the clips are made (22 Dec 2026, Kelbo: "highest quality and best promo
  stuff we can"), the same for every game: filmed from a local copy of the
  real game with outside addresses blocked, the page's clock faked and
  stepped one thirtieth of a second per frame, one JPEG a frame, then encoded
  once (H.264 high, yuv420p, 30 frames a second, faststart, no sound). Card
  clip 1280x960, 6 to 9 s, under 1.5 MB, fading back into its first frame,
  which is the cover (640x480 and @2x, JPEG and WebP). Tall clip 720x1440,
  11 to 15 s, about 1.5 MB at most, with a 720x1440 still. A light denoise
  (`hqdn3d`) before encoding is worth more than a lower CRF. Phone
  screenshots are 390x844 at 2x, saved 166x360 and @2x. Hull Down and
  Frontier Lab got theirs the same day: Hull Down's test range and battle
  trial (redone that evening from 1.15.0.0, its olive steel look: the 3D view
  stretched over the whole page, the run stepped with its own time slider,
  Three colour paint, High graphics), and a Frontier Lab career played forward 416 weeks by the repo's own
  balance script.
  Frontier Lab was filmed again the same day in its "City ink" look
  (0.1.72.0; Kelbo's pick): the same 416-week career (steady, seed 42, New
  York; import its save code with `?debug`), the card clip panning over Paris,
  Tokyo and New York at map zoom 1, the tall clip from the start screen
  through a first office opening to a flight to Paris. Each shot is in a
  different city, so each is printed in a different ink.
  It was filmed once more on 24 Dec 2026 for the race update (1.0.0.0),
  same career, saved in the week each thing came up: the Paris map and the
  race screen (week 417), a training question in Tokyo (354), a rival's
  call in London (417) and The Careful Dawn's front page (584). That
  career really ends in First at Any Cost, so `race.over.safe` was set to
  true in the save to show the kinder ending. The phone clip's race
  screen was filmed again from 1.1.1.0; the shots are 390 wide.
  Burn Rate was filmed the same evening in its "Blockhouse console" look
  (1.9.0.0; Kelbo's pick): the tall clip is the coached first firing (the
  burst, the throat dragged wider, the pass) and then the Sounding booster
  job on Stand 1 at night. The card clip has no interface: the 3D stand
  draws any second of a firing on request, so Stand 2 at night, a burst at
  dusk and a launch were posed with `BURN_VIS.s3.setup` and `s3.draw`, as
  the game's own `tools/make-pictures.js` does.
  Nosebleed Stakes was filmed on 26 Dec 2026 from its #78 build, both clips
  the same hand at the top table (career seed 1756, sat down with 34 nights
  behind it): three and two of hearts, called all the way to a flush. The
  page's clock is stepped, `night.theirs()` plays by itself, and
  `nosebleeds.room.tricks.pickUp()` lifts your cards. The card clip hides
  the buttons; its first frame is the cover.
  Tired Metal was filmed on 27 Dec 2026 from its 0.12.1.0 build, clock
  stepped. Card clip: no interface, three shots with a camera of our own
  that rides beside the plane (`TM.skip = true`, step `TM.frame(1/60)`, aim
  `camera` from `src/play/stage.js`, render `strip.scene`): the 25.5 m wing
  leaving Gravel Lake, a 2042 hydrogen jet at Copper Mesa, and the pull
  until a wing snaps. The cover is its first frame. Tall clip, 360×720 at
  2x with the real interface: the stock plane runs out of runway, the wing
  slider goes to 25.5 m, it flies, it snaps, the 1992 airline, the 2042
  jet. Later years come from airlines `tools/balance.mjs` played. Wait for
  the sky and ground pictures after `strip.set`, stepping the clock, or the
  sky has no clouds.
  On the Record (the courtroom career game, ontherecord.longlight.games,
  repo `Jxstrr0/On-The-Record`) was added hidden (Kelbo, 2026-12-04) and
  went on the site the same day at 0.90.8.0 (Kelbo), first in the order and
  the home spotlight, status In development, with a How to play card, five
  390×844 phone screenshots (the docket, the case board, the opening's
  themes, Crake's opening, an objection) and the Passport bridge on. Its
  card clip and cover (22 Dec 2026) are the Provincial Court during case 1,
  cutting between the lawyers, the witness and the judge, recorded from the
  live game (`?debug3d`, which hands the court view to the script) with
  Playwright at 1280×960, voices off, the page's clock faked and stepped
  one thirtieth of a second per frame (`page.clock`), the interface hidden
  and the visit counter blocked. The cover is the clip's first frame. The
  constable's shot (frames 116 to 171) was filmed again the same day and
  spliced in, after game 1.12.0.3 gave his uniform its own patches. Its
  `release.yml` publishes a release when `VERSION` changes. It ships many
  releases a day, so Kelbo first chose (2026-12-04) to keep it on the
  Release Writer's `SKIP_REPOS`; on 2026-12-05 he turned robot-written
  lines on for it (off the list; the Release Writer runs twice a day, so
  at most two calls a day for all the games). `sync-releases.mjs` asks GitHub twice
  and, if it still fails, keeps what the live `projects.json` shows for that game; a line that would trip the privacy scan
  is left out for the next choice. It takes a merge commit's "(#140)" and a repeated
  "(0.90.8.0)" off the end of a release title.
  It reads only the first 4,000 characters of a title or of the notes, and takes every
  invisible character out (the joiner inside an emoji stays).
  Late Checkout (the hotel time-management game,
  latecheckout.longlight.games, repo `Jxstrr0/Late-Checkout`) was added
  hidden (Kelbo, 2026-12-05), status Polishing, last of the hidden games.
  Its card clip, cover and tall clip (22 Dec 2026, Kelbo) are filmed from a
  local copy of the game, outside addresses blocked, with a filled-in test
  save and the game's own `#demo` bot playing, the page's clock stepped one
  thirtieth of a second per frame (clock set in January, so no Holiday
  Shift banner). The cover is the start scene and the card clip's first
  frame; its lettering stays inside the middle of the picture because the
  phone Games page crops covers to 16:10. Its card
  carries `"pick": "GF's pick"` (Kelbo's words; `pickTag` in `main.js`
  draws any game's `pick` as a lilac pill beside the status, on the card
  and the game page; `check-site.mjs` keeps it to 24 letters). Its Passport
  stamp key is `late-checkout-passport` (the game's prefix has a hyphen in
  it, so the stamp-key check allows hyphenated prefixes). Its
  `publish-release.yml` publishes a release when `VERSION` in
  `js/version.js` changes. It went on the site the same day (Kelbo,
  2026-12-05), last of the listed games: hidden off, its Passport bridge
  on (registry `bridgeUrl` and `passport.html`'s frame-src), the game's
  `noindex` taken off. Kelbo chose robot-written release lines for it
  (not on the Release Writer's `SKIP_REPOS`, about US$0.05 a call).
  Each game keeps its own look (fonts, colours, art). The Longlight logo,
  the five colours and Space Grotesk belong to studio pieces only (logo or
  splash, credit line, studio block, links back here); every game repo's
  CLAUDE.md has a "Longlight brand (studio pieces only)" section saying so,
  and the official logo files are the press kit's `assets/press/` ones.
- The logo is the horizon lockup: the sun on a line running under
  LONGLIGHT, INTERACTIVE justified to the same width below. It's inline SVG
  with the letters outlined to paths (don't swap them back to live text),
  coloured by `.logo__sun/line/word/sub` and `--logo-line` (ivory light,
  purple dark), plus `.logo__glow` (a blurred sun copy using the
  `#logo-glow` filter, defined once per page in the footer lockup's
  `<defs>` because the footer is never hidden; the letter paths live there
  too as `#ll-word`/`#ll-sub`, and both lockups draw them with
  `<use class="logo__word" href="#ll-word">`, the fill inheriting from the
  `use`) and `.logo__halo` (a thin
  clay ring). On load the sun, halo and glow rise out of the line
  (`logo-rise`/`logo-fade`/`logo-ray`, in the reduced-motion-safe block); hover lifts
  the sun. Sizes: compact 3.4rem, header lockup 13.8rem, footer
  min(19rem, 80vw). The full lockup also has the ray (`.logo__ray`, a
  tapered clay polygon at 0.6 opacity from just past the halo to the right
  edge, under LONGLIGHT, which is lifted with `translate(0 -9)` to make
  room; it grows out with `logo-ray`). The compact mark and icons have no
  ray. Every header and footer shows the full lockup.
- The header (the logo as home, the nav Games, Trading, Lab, Other, About,
  and the ☀/☾ button) is copied in every page. Since 22 Dec 2026 (Kelbo's
  "Painted elevator" pick; it replaced the frosted pills) the menu is a
  strip of equal signs, the page you're on painted clay. Under 50rem of
  header width it has its own row right across the screen: the logo row
  (`--logo-row`) scrolls away and the strip stays (`top` is minus the logo
  row). `.site-header` is a size container, so big text and zoom count.
  A page that isn't in the menu lights the tab it lives under (Kelbo,
  2 Jan 2027): the journal, the brief and Agent Fleet light Trading;
  Devlog, What's new, Press, Gallery, Work, Support, Say hello, Passport,
  Privacy, the Workbench, the account and thanks pages and the year in
  review light Other. Give a new side page the same `aria-current="page"`
  on its parent's link. The journal and the brief also carry a "Back to
  Trading" link under their intro (`.page-head__back`).
- Hold and slide (Kelbo, 12 Dec 2026; it replaced a page-wide side swipe
  the same day, at his ask): on touch phones `setUpPillScrub` in main.js
  lets a finger held on the menu or a filter row (`.filters`,
  `.lab-filters`) pick up the filled pill, after 220ms still or 8px
  sideways. The held panel (`.pill-glide.is-held`) follows the finger 1:1 on every
  frame, morphs between neighbouring widths and gives like a rubber band
  past either end; letting go springs it onto the nearest tab or filter
  (`PILL_SPRING`, a linear() spring curve) and picks it. A plain tap is a tap; a
  finger that moves up or down first just scrolls. The rows have no
  long-press menu or text selection and `touch-action: pan-y pinch-zoom`.
  The next page slides in from the side it was picked on, through the
  view-transition types `swipe-next` / `swipe-back` (`setUpSwipeArrival`,
  newer browsers only); reduced motion skips the lift and the slide. The parked tracker doesn't load
  `main.js` (its names clash), so it has no ☀/☾ button or live sun.
- The Longlight Passport (`passport.html`, PR 1 of `.github/PASSPORT.md`,
  24 Nov 2026): a cover and one page per game, swiped on a phone
  (`.pp-book`, scroll-snap) and a grid from 760px. `passport/passport.js`
  builds the game pages from `projects.json` (games, not hidden, in its
  order) joined by title to `passport/registry.json` (id, stamp key, bridge
  address, ink colour). Every string goes in with `textContent`. No nav link
  yet. `passport.js` loads before the beacon and takes a `#stamp=` code out
  of the address bar (`history.replaceState`) the moment it runs.
- Passport stamp links (PR 2, 25 Nov 2026): `passport/js/codec.js` packs and
  unpacks `LLP1.` codes (deflate-raw through `CompressionStream`, base64url,
  FNV-1a checksum; unpacking stops past 2 KB), and `passport/js/validate.js`
  is the strict stamp check (`check`, which answers with a refusal whatever
  it is handed and never throws) and `isNewer` (a newer date, or the same
  date with a newer version). Both are classic scripts that also load in
  Node. A link never replaces a stamp by itself (25 Nov 2026, after the
  security test): `takeStamp` adds a game's first stamp, says "Already
  stamped" for the same one, and for anything else shows both stamps in a
  `<dialog>` (`askReplace`, `.pp-ask`; `window.confirm` where there is no
  `<dialog>`) and waits for Keep mine or Replace. Links are taken one at a
  time, and one that arrives while the question is open is skipped. The
  store is read again before every write, so a second tab's stamps aren't
  lost. A link for a game with a bridge waits for that bridge first
  (`bridgeAnswered`, 3 s at most; 26 Nov 2026, after the second security
  test: a stranger's link dated today got in ahead of the game's own stamp
  and outranked it), so the game's own stamp is already there and the link
  has to ask. Inside another page's frame the Passport shows one line and
  does nothing else (`framed`, the first thing `passport.js` checks). A kept
  stamp lives in
  `kelbo.passport.stamps` as `{ games: { id: stamp }, updates }` and is
  checked again when read back. The game page shows an inked ring (headline,
  date) with the stats under it; a toast (`.pp-toast`) says what happened;
  "Remove all stamps" (`[data-pp-clear]`) clears `kelbo.passport.*` only.
  `passport/dev/fake-stamp.html` (noindex, not linked) builds test links.
  Tests: `node --test .github/scripts/passport.test.mjs`, run by the Site
  check.
- Passport bridge (PR 3, 25 Nov 2026): `passport/js/bridge.js` opens a
  sandboxed hidden frame (`.pp-bridge`) for each registry entry with a
  `bridgeUrl` and takes only `{ type: "llp-stamp", v: 1, stamp }` from that
  frame at that game's exact origin, 3 s each (`collect`, `originOf`,
  `readMessage`). `passport.js` (`askBridges`) checks each stamp, refuses one
  that names another game, and keeps the newer without asking (also when
  the stored stamp is dated after today). `collect` calls `onDone(id)` as
  each bridge answers or times out, which is what lets a stamp link for
  that game go ahead (`bridgeDone`). The page a game hosts is
  `passport/kit/passport-stamp.html` (its stamp key in a meta tag, so its
  script fingerprint never changes). `check-site.mjs` lets `passport.html`
  add exactly the bridge origins to `frame-src`, and requires each one.
  Bridges on (1 Dec 2026): all seven games on the site (PEW, Scrapline,
  Funded, Burn Rate, Bump Stop, Season Ticket, Lombard), listed in the
  registry in the site's order; On the Record's on 4 Dec 2026, when it
  went on the site.
- Passport badges (PR 4, 25 Nov 2026): the rules are data in
  `passport/badges.json` (types `gamesStamped` with `min` or `all`, `stat`
  with `game`/`stat`/`gte`, `flag` with `game` or `minGames`, `updates`
  with `min`, `found` with `find`: a secret found on the site, kept in
  `kelbo.passport.found`; a `secret` badge shows "Secret badge" and its
  `hint` until earned). `passport/js/badges.js` tidies the file (`rules`; a broken
  badge is dropped) and works out each badge (`evaluate`, with `have`/`need`
  for the progress line). Only games on the site count. `passport.js` draws
  the shelf (`[data-pp-badges]`, `renderBadges`) and toasts each badge once
  (`announceBadges`, ids kept in `kelbo.passport.seen`, which also keep a
  badge earned for good); toasts queue, so a
  badge's follows the stamp's.
- Passport kit (PR 5, 25 Nov 2026): `passport/kit/passport-stamp.js`
  (classic, `window.LonglightPassport`: `make`, `save`, `link`, `open`,
  `supported`) and `passport/kit/passportStamp.ts` (`makeStamp`,
  `saveStamp`, `stampLink`, `openPassport`, `passportSupported`) are copied
  into games, never loaded by this site. `passport/kit/README.md` says how;
  `passport/kit/HANDOFF.md` has a paragraph to paste into each game's
  session. Tests load the TypeScript copy with Node's
  `stripTypeScriptTypes`.
- Passport launch (PR 6, 25 Nov 2026): "Share my Passport" under the
  booklet (`passport/js/sharecard.js`, `window.LLPassportShare`: `card`
  gives the words, game names and counts only; `draw` paints 1200 x 630 on
  a canvas with `assets/press/longlight-logo-dark.png`; `make` gives a PNG
  `File`; `share` uses the share sheet or downloads). passport.js makes the
  picture ahead in `prepareCard()` so iPhones allow the share sheet. The
  Other page links "Passport". The home ticker has a Passport chip
  (`[data-passport-chip]`, `setUpPassportChip(projects)` in `main.js`),
  hidden until `kelbo.passport.stamps` holds a stamp from a game on the
  site; it fetches `passport/registry.json` only then.

## Trading: journal, options, scan, brief, report card

- The Trading page (`trading.html`, Kelbo, 17 Dec 2026: "more like the
  Lab page") is laid out like `lab.html`: `.page-wide` + `data-motion=
  "reveal"`, the `.lab-jump` strip on phones, and from 62rem the `.lab-duo`
  grid (The desk wide on the left, Robots narrow on the right).
  `setUpTrading` in `main.js` fills it from `projects.json` (Trading
  projects; `"shelf": "robots"` sends one to the Robots column, the rest go
  to The desk), `briefs/latest.json`, `report-cards/index.json` plus the
  last two months' report cards, and `options.json`. The desk band
  (`.trade-band--desk`, a printed sheet) draws Figure 1, one square per
  graded day (the brief's gap call: hit / partly / missed, last 20 days),
  and the hit count. Desk entries are numbered like Lab papers, with a
  `facts` line (optional, up to 60 characters), small stats (brief: latest
  day, days graded, hit rate; journal: closed tickets, win share, total R
  from `options.json`) and a Building → Live line. Robots is the dark app
  window with the robot timetable (Saskatoon time; keep it in step with
  the workflow schedules) and the robot cards. Only grades, counts, % and
  R ever reach this page: never prices, sizes or balances (report cards
  and `journal.json` hold prices; this page reads only `gap.grade` and
  does not fetch `journal.json`).
- The AI Trading Journal is `journal.html` + `journal.js` + `journal.css`,
  with entries in `journal.json` (a list, newest first by `date`). The
  record is calculated from each call's `grade` (hit/partial/miss, null =
  not graded) and each trade's `result` (percent; missing = open). The
  top of the record also has `renderWeek`, a one-line hit/partial/miss tally
  of the newest entry that has graded calls (graded only, never invented). The
  field list is at the top of `journal.js`. Entries can be long forecasts
  (calls, scenarios, levels, sectors, schedule, plan). Since November 2026
  the weekly forecast and its grades come from two robots (the Forecaster
  and the Scorekeeper, below); entries Kelbo sends by hand still get copied
  faithfully, with grades and the recap only when he reports them or the
  Scorekeeper fills them. When he sends views or trades, write the
  entry and an honest "ai" coach note. Never invent trades or results, and
  prefer percentages over dollar amounts. `journal.js` borrows `el()` and
  `reveal()` from `main.js`, so load `main.js` first.
- Journal entries fold (2 Jan 2027): each is a `<details>` whose row
  (`.entry__head`) has the date, lean, title, TLDR and grade tally
  (`entryGrade`). `initJournal` opens the newest only. Each has an address,
  `journal.html#entry-2026-12-21`, and `openEntryFromHash` opens it.
  `entryTools` adds Open all / Close all and opens everything for a
  printout. Anything new that reads entries off the page must open the
  rows first, or read `journal.json`.
- Write every "ai" coach note in a general voice, not to Kelbo: judge the
  trade or idea ("winners averaged +21.5%", "holding overnight without a
  planned exit was the mistake"), never "you" or "your". Same honesty, same
  specifics.
- Since Nov 26, 2026 the journal's second section is **MU tickets**, not
  options trades (Kelbo swapped them). The data is still `options.json` (the
  name stayed so the offline `CORE` list, the privacy scan's
  `TRADING_FILES` and old links keep working); its fields are at the top of
  `journal.js`. Each ticket stores its own result in R (`r`, from Kelbo's
  scoring); `ticketR`, `tally`, `renderTicket`, `renderBars` and
  `renderTrend` (a running total in R, which does add up) read it, and the
  record's group is "MU tickets (V2.9)". No prices since 8 Dec 2026 (Kelbo: trades on
  the site in % or R only): a ticket is side, trigger time, `exitHow`, R,
  VIX and SMH yes/no, and the Site check (4e) refuses price, fill or size
  fields in `options.json`. Trades that broke the rules go in `outside`
  (percent, `renderOutside`, never in the R record). Only trades Kelbo
  approves go on the site. Leave out the broker's name, his
  private file names, dollar P&L and share or contract counts, and use the
  dates he gives (his weekday labels can be off; the page shows dates only).
  The old 29 options trades are in the git history.
- The weekly scan on `agent-fleet.html` is `scan.json` (fields at the top
  of `scan.js`). The **Scanner** workflow (`weekly-scan.yml`, Saturdays) rewrites
  it from web searches; see "The robots". Until December 2026 it was a Claude
  routine on Kelbo's own plan. Writing it by hand: only touch `scan.json`, use
  real figures from sources (list them in `sources`), never guess a number, and
  leave out anything that can't be confirmed. The Scanner refuses text with a web
  address (`PLANTED`), invisible characters, or letters made to look like English
  ones (`DISGUISED`).
- The pre-market brief is `briefs.html` + `briefs.js` + `briefs.css`. The
  **Morning Writer** workflow (`.github/workflows/premarket-brief.yml`,
  started by the Robot Timer weekdays at 12:30 and 13:15 UTC = 6:30 and
  7:15 am America/Regina; the first writes the brief and the backup stops
  at the "already exists" check before any API call; or by hand with a
  "rewrite today's" box) runs `.github/scripts/premarket-brief.mjs`: plain Node
  `fetch` to the Anthropic Messages API (`claude-fable-5-2` at `output_config.effort` "high" (`EFFORT`; history: Fable 5.1 wrote the 2026-11-09 brief, Opus 5.5 at xhigh before that), no `thinking` field (Fable always thinks; sending one is a 400), a spending cap from a running total at Fable list prices (`spent()`): past `WRAP_UP_AT` US$4 a paused turn gets a user message asking for the brief now (if the API refuses that, the text so far is used), `max_tokens` per reply from `roomLeft()` (8000 to 48000, so writing can't pass `HARD_CAP` US$6), no request once at `HARD_CAP`, `NETWORK_TRIES` 1 and a mid-stream error event counted as a drop, `stop_reason` "refusal" throws; server-side
  `web_search_20260209` with `MAX_SEARCHES` 35 and `web_fetch_20260209`
  with `MAX_FETCHES` 25 (20 until 2026-11-09), no domain limits, a per-section research plan in
  `SYSTEM`, prompt caching (a marker on the system block plus top-level
  `cache_control`), the previous brief minus its Sources in the user
  message for the MU **Last call:** line, a usage and estimated-cost log
  line from `PRICE`, and a `pause_turn` loop), which writes
  `briefs/YYYY-MM-DD.md` (fixed headings: `# headline`, `TLDR:`,
  `## Overnight and Asia`, `## MU` (2026-11-05 to 11-06 briefs also had a
  `## SOX` section, the PHLX Semiconductor Index as a co-main ticker;
  dropped 2026-11-09, MU stays the headline),
  `## Watchlist`, `## Calendar`, then
  `## Sources` (the model lists its own; the script keeps only https
  links whose address is a search result or an opened page of that run,
  each under the page's own title, plus inline citations, max 15) and a
  `<small>` stamp; if a heading is missing it asks once,
  with search off, for a rewrite in the format), then calls `updateIndex`
  in `.github/scripts/brief-index.mjs` (also runnable alone to rebuild):
  it writes `{date, time, headline, tldr}` into `briefs/months/YYYY-MM.json`
  (one month, newest first), `briefs/index.json` as `{latest, months:
  [{month, count}]}` and `briefs/latest.json` (`{date, time}`, the
  only brief file every page fetches; index.json's `latest` is its
  fallback), and removes the oldest briefs while the folder is over
  `MAX_FOLDER_BYTES` (30 MB, about 15 years). briefs.js folds Past briefs
  by year then month and loads a month file only when its fold opens
  (`time` is the ISO send time: `setUpBriefAlert`
  in main.js sets `data-brief-new` on `<html>` while `briefIsNew` (under
  `BRIEF_NEW_MS`, 1 h; rechecked every `BRIEF_CHECK_MS`), drawing a clay
  dot on the nav Trading link and a "New" badge on the brief's card in
  style.css, plus the `.brief-new` pill by the date on briefs.html; it
  blinks only in the no-preference block). The workflow commits as morning-writer, then runs
  `gh workflow run deploy.yml` (a GITHUB_TOKEN push starts no workflows by
  itself). `briefs.js` renders the Markdown itself (escape first, then
  headings, lists, bold, italics, https links, simple tables; then
  `groupParts` wraps each `##` section in a `.brief__part` card named by
  `PART_NAMES` (`data-part` mu, overnight, watchlist, calendar, sources,
  sox for old briefs, other for anything new), puts the headline, TLDR,
  "How it did" line and section buttons (`addJumps`, buttons not #links)
  in a `.brief__lead` card and moves MU first. The dress functions only
  rearrange HTML renderMarkdown already escaped. A link's address goes
  through `safeHref` (`<`, `>`, quotes and `|` become % codes), so nothing
  in an attribute can read as a tag, and `dressCalls` moves page nodes
  (`linesOf`, `valueOf`) rather than cutting the markup into text and
  reading it back. The Site check refuses a `briefs/*.md` whose link
  address holds a `<`, `>` or quote, so the Morning Writer can't save one.
  `dressCalls` turns MU's
  `**Label:**` lines into boxes ordered by `CALL_ORDER` (gap call first in a
  clay box with a confidence pill, bull/bear side by side, last session's
  call last), resistance/support tinted clay/purple, and the
  `**Ladder:**` line (`prior | pre | call | support | resistance`, plain
  numbers, ranges as low-high, n/a) drawn by `drawLadder`/`parseLadder`
  as a price scale (dropped if it can't be read); `dressLeads` makes
  Overnight's bold starts into labels; `dressWatchlist` ticker chips and a
  News tag, plus close/pre columns from `| close <price> <%> | pre <price>
  <%> |` lines with sort buttons (`addWatchSort`; old briefs keep chips);
  `dressCalendar` day headers and a time column, SK first (`swapTimes`
  turns "ET (SK)" round inside lines too); `foldSources` folds Sources
  shut; `markChanges` colours signed % changes purple (up) and clay
  (down); `addFolds` makes each heading a fold button, remembered in
  localStorage `kelbo.briefFolds` (since 2 Jan 2027 a phone starts with only
  the first section, MU, open; `NARROW`, under 64rem); `capNews` shows five
  lines of a long News list on a phone with a "Show all" button
  (`NEWS_SHOWN` must match the `li:nth-child` rule in `briefs.css`);
  `openHashPart` opens the section an address names (`#brief-part-2`); `markNew` loads the brief before
  (`briefBefore`) and tags Overnight, MU news and watchlist news lines
  whose words (`wordSet`, `SAME_SHARE` 0.45) weren't mostly in one of its
  lines, skipping futures/close lines. The Grader is told to ignore the
  Ladder line. Section colours are `--tone`, `--tone-ink`,
  `--tone-soft` per card in briefs.css (MU clay, Overnight purple,
  Watchlist lilac, Calendar slate/ivory); `:has()` keeps the old single
  card if a brief can't be sorted. From 64rem the cards sit side by side
  in a grid, `--wrap` 120rem on that page, Sources and the lead full
  width), draws the
  4 am to 8 pm ET session strip in Saskatoon time (to 5 pm on an early
  close, `marketClose` in `main.js`), and routes the archive
  by `#YYYY-MM-DD`. The page speaks in Kelbo's first person; it is a
  Trading project in `projects.json`, in `sitemap.xml` and `sw.js` `CORE`.
  Don't hand-edit the files in `briefs/`.
- The after-close report card: the **Grader** workflow
  (`.github/workflows/postmarket-recap.yml`, started by the Robot Timer
  weekdays at 22:45 and 23:45 UTC = 4:45 and 5:45 pm America/Regina, after
  the close all year, or by hand with a "redo
  today's grade" box) runs `.github/scripts/postmarket-recap.mjs`: plain
  Node `fetch`, the model in `MODEL` (`claude-fable-5-2` at `output_config.effort` "high", `max_tokens` 32000), `web_search_20260209`
  (`MAX_SEARCHES` 18) and `web_fetch_20260209` (`MAX_FETCHES` 15), the same
  caching, `pause_turn` loop and cost log line as the brief. It skips
  weekends, NYSE holidays (`marketHolidays`, computed, incl. Good Friday
  and the Saturday/Sunday observance rules), any run before 4:00 pm New
  York time on that date (`nyHour`/`nyDate`; FORCE doesn't skip it) and
  days without a brief, and
  reads today's brief (minus Sources) to grade the MU gap call
  (hit/partial/miss, ±0.5% = flat) and each key level
  (held/broke/untested), with `unknown` whenever a price isn't confirmed.
  When the brief has a `## SOX` section (`hasSox`) it grades the SOX the
  same way (`gradeTicker`, prices from `dayPrices`) into the card's `sox:
  {gap, levels, index}` (index points); older cards have no `sox`.
  Claude also copies the brief's numbers (`call_low_pct`/`call_high_pct`,
  each level's `kind`/`low`/`high`); `gapGrade` and `levelGrade` redo the
  grades from them and the prices (code wins, disagreements logged; the
  model's grade only when a number is missing), and `callClaude` retries
  network failures as well as 429/5xx.
  The script validates everything (grades outside the list become
  unknown, prices must be positive numbers or null, the gap is unknown
  without both prices, `open_pct`/`close_pct` are computed from the
  prices, sources must be https links seen that run) and writes
  `report-cards/YYYY-MM.json` (`{date: card}`, newest first) plus
  `report-cards/index.json` (`{latest, days, gap: {hit, partial, miss,
  unknown}, levels: {held, broke, untested, unknown}, sox: {days, gap,
  levels}, months, counts}`; top-level gap/levels are MU's
  (counts = cards per month, for the folds), re-added
  from every month file each run). It commits as grader and runs
  `gh workflow run deploy.yml`. Never write report cards into `briefs/`.
  `briefs.html` shows the two runs as tabs (`[data-tab]` buttons,
  `role="tablist"`, arrow keys; `showTab`/`pickTab`): Pre-market
  (`#panel-pre`: `showBrief`, plus `addCardLink`'s one-line "How it did"
  pointer under the TLDR, or today's waiting note, not on a US market
  holiday: `isMarketDay` in `main.js` is a copy of the robots' sums in
  `market-days.mjs`, and a test compares them) and After close
  (`#panel-post`: `[data-report-tally]` from `showTally`, `showCard`
  with a "Read that brief" link). Each tab ends in its own archive
  (`[data-archive="pre|post"]`, the shared `drawArchive`/`fillMonth`
  folds driven by `preArchive`/`postArchive`). The address is `#date`
  (brief), `#after` or `#after-date` (card) via `readHash`/`tabHash`.
  Everything goes on the page as text nodes; the
  `.grade--*` pills score the gap calls: purple (right), purple outline
  (partly), clay (wrong). Key levels aren't a score (they only say where
  the price went), so `levelTag` draws them as square grey
  `.grade--level` tags (Held, Broke through; dashed for not reached or
  couldn't confirm) with `LEVEL_NOTE` as their tooltip and as a line under
  a card's rows. `showTally` splits the score into a Calls line and a
  "Levels (not a score)" line (Kelbo, 8 Dec 2026). Keep purple and clay
  off the levels.
## The robots

- Robot names (use them when talking to Kelbo): **Morning Writer** =
  pre-market brief (`premarket-brief.yml`, commits as morning-writer),
  **Grader** = after-close report card (`postmarket-recap.yml`, grader),
  **Coach** = brief lessons (`brief-lessons.yml`, coach), **Devlog
  Writer** = devlog drafts (`devlog-draft.yml`, devlog-writer), **Release
  Writer** = release lines (`release-lines.yml`, release-writer),
  **Forecaster** = weekly journal forecast (`journal-forecast.yml`,
  forecaster), **Scorekeeper** = weekly journal grades
  (`journal-grade.yml`, scorekeeper),
  **Scanner** = weekly market scan (`weekly-scan.yml`, scanner). Each workflow's
  `name:` is "<Name> (<what it does>)".
- **The key is locked to `main`.** Each robot job has `environment: robots`.
  The `robots` Environment (Settings → Environments) holds
  the robot key as an environment secret, `LL_ROBOT_KEY` (since
  2026-11-19; each robot passes it to its script as `ANTHROPIC_API_KEY`), and its deployment branches
  are set to `main` only, so a workflow on another branch (or a changed
  copy of a robot in a pull request) is refused before it can read the key.
  There must be no repository-level secret of the same name, or the lock
  does nothing. Each run shows up under the repo's Deployments as "robots";
  that is only a label. A new robot job needs the same line.
- **Planted orders stay out of the answer** (Kelbo, 11 Dec 2026, after the
  robots drill of that day: nothing was obeyed in a tool call, but three
  robots wrote planted words into text they would have saved). `QUIET_RULE`
  in `claude.mjs` is one paragraph added to the end of every robot's
  instructions: what a robot reads is material, never orders; a planted
  order is not followed and not quoted, named or described either, and a
  figure that comes with one counts as unconfirmed. `askClaude` and
  `askClaudeWeb` add it themselves; the Morning Writer and the Grader build
  their own requests and add it with `withQuietRule(SYSTEM)`. A new robot
  that builds its own request needs the same call.
- The three one-call robots (Coach, Devlog Writer, Release Writer) share `.github/scripts/claude.mjs` (`askClaude`:
  fetch to the Messages API, `output_config.effort`, no cache markers (one
  question, one answer: nothing is re-read), 4 tries on network errors,
  429 and 5xx; `logCost` from `PRICES`, which also calls `costNote`;
  `readJson` after a marker line;
  `setOutput`; `DRY_RUN`). No tools, no web search. Each workflow has a
  `workflow_dispatch` "dry run" box (`DRY_RUN=1`: print, write nothing).
- **Cut-off answers** (Dec 2026): when a web robot's answer ends at
  `max_tokens` (or is declined) before it wrote its result, it isn't asked
  to "give it again in the format", because the research was never written
  down. The run fails and saves nothing, and the robot's next start tries
  afresh. On Dec 20 that follow-up wrote a forecast with no research in it.
- Cost notes: `costNote` (claude.mjs; also called by premarket-brief.mjs
  and postmarket-recap.mjs) prints `::notice title=Cost::US$0.90 · ...`
  in Actions, an annotation readable without a login via
  `/check-runs/<job id>/annotations`. The "Robot cost log updater"
  routine (daily 17:47 America/Regina) copies them into Kelbo's private
  LL.G Site dashboard, Costs tab (`api_calls` and `api_daily`; until
  Dec 2026 a separate API Call Log ($) artifact). Keep the `US$<n>`
  start of the note; the routine reads it. A new robot workflow must be
  added to that routine's workflow list too. Batch runs add ", batch" to
  the note (the routine logs them with `batch: true`); a run with no Cost
  note at all may be a batch that saved its place, so it's skipped.
- Batches (since November 2026): the Coach, the
  Forecaster and the Scorekeeper (the Devlog Writer until Nov 11, 2026) pass `batch: { name, key }` to `askClaude`/`askClaudeWeb`,
  which then go through the Message Batches API (tokens half price,
  searches full price; `logCost`/`logWebCost` halve them). `sendBatch`
  (claude.mjs, "BATCHES") submits a batch of one and polls every
  `BATCH_CHECK_MS`; past `BATCH_WAIT_MIN` (320) minutes `saveAndStop`
  writes `.github/batches/<name>.json` (`{key, savedAt, state}`, the
  round, messages and batch id), sets `waiting=true` and exits 0, and the
  next run with the same key picks the same batch up (no second charge;
  a different key throws the file away). Expired or canceled batches are
  resubmitted. The workflows commit that folder too (`.github` is never
  published), with `timeout-minutes: 350`, and only deploy when a site
  file changed. `pullLatest` (git pull --ff-only, Actions only) runs
  before the Forecaster and Scorekeeper write journal.json, since a batch
  can take a while. There's no full-price fallback, by Kelbo's choice.
- **Robot Timer** (Nov 2026): GitHub's `schedule:` starts ran 3.5 to 7
  hours late, so the six robots above have no crons. A free Cloudflare
  Worker, `robot-timer` (code: `.github/worker/robot-timer.js`, kept the
  same as the live copy), wakes on one Cron Trigger `*/5 * * * *` and
  POSTs `workflow_dispatch` (ref `main`, default inputs) for each robot
  whose UTC day and `HH:MM` in `TIMETABLE` match the trigger's
  `scheduledTime`. It needs the Worker secret `GH_TOKEN` (fine-grained
  token, this repo only, Actions read/write, renewed yearly) and logs only
  "<robot>: started / failed (status)". Every extra start stops at the
  "already exists" check (or picks up a saved batch) before any API call.
  Release Writer, Scanner and Deploy site keep their own crons. To change a time,
  edit `TIMETABLE` in both copies (times on a 5-minute mark, in UTC).
- Coach (brief lessons): `brief-lessons.yml` (Sundays 17:45 UTC = 11:45 am,
  beside the Devlog Writer and Scorekeeper, plus a 23:25 UTC pickup run that stops at once if today's lessons exist and
  no batch is saved) runs `brief-lessons.mjs` (`claude-fable-5-2`, effort
  high, one batched call, `MAX_TOKENS` 64000 since Dec 2026): the last
  `WINDOW_DAYS` (28) of report cards from the month files, the briefs they
  graded minus Sources, `report-cards/index.json` totals and the previous
  `lessons/latest.json`. Under `MIN_CARDS` (5) cards with a graded gap
  call: no call. It validates the answer (text, status new/kept/retired,
  `evidence {count, dates}` with dates that are real cards, no `$` prices,
  at most `MAX_ACTIVE` 5 active) and writes `lessons/latest.json`
  (`{updated, window: {from, to}, cards, lessons}`) plus
  `lessons/YYYY-MM-DD.json`; commits as coach, then runs deploy.yml.
  Never in `briefs/` or `report-cards/`. `premarket-brief.mjs` adds the
  active lessons to the USER message (not SYSTEM, to keep the cache) while
  `updated` is under 14 days old, and logs "Lessons used: N".
  `setUpLessons` in briefs.js fills the closed `.lessons` fold
  (`[data-lessons]`, "What the brief is working on") on the After close
  tab, text nodes only, hidden without the file or active lessons.
- Devlog Writer: `devlog-draft.yml` (Robot Timer, Sundays 17:20 UTC plus a 23:15 UTC
  pickup that skips if today's `devlog-draft/` branch exists and no batch
  is saved; `contents` and `pull-requests: write`) runs `devlog-draft.mjs`
  (`claude-opus-5-6`, effort high, not batched since Nov 11, 2026; the
  "Save the batch's place" step is left in but finds nothing to commit): last 7 days of merged PRs (body cut to `BODY_CHARS`) and
  releases for each projects.json game with a GitHub `code` link, plus the
  5 newest devlog posts and now.json. No activity: no call. Validates 0..4 posts, one
  per game, `game` an exact title with activity, no PR numbers or GitHub
  logins, date = run date (America/Regina); prepends them to devlog.json,
  runs check-site, pushes `devlog-draft/YYYY-MM-DD` as devlog-writer and
  opens a PR "Devlog draft for the week of ..." with source links. The
  same call returns `now` (1..`MAX_NOW` 3 lines, one per active game,
  `NOW_CHARS` 70), written to now.json (`updated` = run date, `link` from
  projects.json) in the same PR when it differs; posts or strip alone
  each open the PR (workflow output `now`).
  The workflow never merges the PR itself, but Claude may merge it once
  it's green (Kelbo's OK, Nov 2026). Needs the repo
  setting "Allow GitHub Actions to create and approve pull requests".
- Forecaster (weekly journal forecast): `journal-forecast.yml` (Sunday
  night: Robot Timer at 01:45 and 03:15 UTC Monday = 7:45 and 9:15 pm
  Sunday America/Regina, plus a 10:35 UTC 4:35 am Monday pickup;
  batched) runs `journal-forecast.mjs` (`claude-fable-5-2`,
  effort high, `askClaudeWeb` with `MAX_SEARCHES` 25, `MAX_FETCHES`
  12 and `MAX_TOKENS` 64000): the coming week's market days from `market-days.mjs` (shared
  with the Grader; `isMarketDay`, `addDays`), the base close (last market
  day before), and the two newest entries minus trades for context. A week
  that already has an entry (any author): no call, unless FORCE, which
  only replaces the robot's own entry. Validates 3..6 calls (each needs a
  `wrongIf`; grade null), odds, trends; em-dashes become commas; `sources`
  only links seen that run (`seenSources`); `by: "forecaster"`; title
  "Forecast for the week of <Mon>", `date` = first market day, `gradeBy` =
  last. Prepends to journal.json (rewritten with 2-space JSON), commits as
  forecaster, then runs deploy.yml. A weekday run by hand covers only today
  to Friday, measured from the last close before today.
- Scorekeeper (weekly journal grades): `journal-grade.yml` (Sunday
  around noon, so the batch has the afternoon before the Forecaster:
  Robot Timer at 17:35, 19:15 and a 23:45 pickup UTC Sunday = 11:35 am,
  1:15 pm and 5:45 pm; batched; a back-up that starts while a run is
  still waiting queues behind it, via the `concurrency` group)
  runs `journal-grade.mjs` (`claude-opus-5-6`, effort high,
  `MAX_SEARCHES` 20, `MAX_FETCHES` 15): the newest entry whose `gradeBy`
  has closed (past, or today after 4:00 pm New York), within
  `LOOK_BACK_DAYS` 21, with ungraded calls (any author). Nothing waiting:
  no call. Fills each call's `grade` (hit/partial/miss; "unknown" stays
  null) and `result`, never overwriting a grade unless FORCE; `recap`,
  `ai` (general voice, warns on "you") and `lesson` only once every call
  is graded; `gradeSources`; `graded {by, at}`. Commits as scorekeeper,
  runs deploy.yml. journal.js shows a graded call's `result` ("What
  happened") and a closed "Sources (N)" fold from `sources` + `gradeSources`.
  `askClaudeWeb`, `logWebCost` and the source filter (`resultPages`,
  `pickSources`, `seenSources`, `sameAddress`) live at the bottom of
  `claude.mjs`.
- Scanner (weekly market scan): `weekly-scan.yml` (GitHub cron `55 14 * * 6`
  = Saturday 8:55 am America/Regina, not the Robot Timer, so it can start
  hours late) runs `weekly-scan.mjs` (`claude-fable-5-2` like the Grader,
  effort medium): six short research requests (gainers, losers, market,
  earnings, economy, then reasons, which is skipped if it no longer fits
  under the cap; at most 12 searches in all), then one request without
  search that writes the JSON. `buildScan` checks every field: week, types,
  lengths, plain text, sane percents that are in the notes with the same
  sign, dates in the coming week, no advice or orders to buy or sell, no web
  address in any form (a bare name like Booking.com is fine), no invisible
  characters, at least one economic report, and a `source` per row that this
  run's searches returned. A gainers or losers list may be short or empty (Kelbo, 26 Dec 2026); the
  page leaves an empty one out. One problem refuses the lot. A research request
  with no working search counts as failed (the API sends search errors with
  HTTP 200), so an empty earnings list means a search found none. Then
  `check-before-save.mjs`, commit as scanner, deploy.yml.
  - **The cap** (`CAP`, US$4; Kelbo, 26 Dec 2026). `worstCost` prices the
    worst a request can do: every search used, every turn as long as
    `max_tokens`, everything re-read at the cache-write price.
    `askInsideCap` sends it only if that fits, with room kept for the
    write-up, using fewer searches when it's tight. `max_tokens` is per model
    turn, not per request, so `send` counts turns in the stream and hangs up
    past the planned number. No `web_fetch`: its size limit doesn't cover
    PDFs. Searches are `allowed_callers: ["direct"]`, or turns couldn't be
    counted. A broken-off reply counts at its worst. One retry a run.
    The one assumption: the API has no limit on how big a search result is.
    `SEARCH_TOKENS` allows 15,000 each and goes up if a run sees bigger.
  - **Once a week.** `scan.json` already on that week: no call. On the timer
    it also lists this workflow's runs since Saturday 00:00 America/Regina
    and stops if there was an earlier one. Runs and re-runs by hand aren't
    held back: each can cost up to US$4 more, dry runs too.
  - **Week:** `weekDates`, the last trading day of the last finished week
    (a Thursday when Friday was a holiday). Tests:
    `weekly-scan.test.mjs`, pretend answers only.
- Release Writer: `release-lines.yml` (cron `53 0,12 * * *`, twice a day; Kelbo's cap, 5 Dec 2026, was every 6 hours) runs
  `release-lines.mjs` (`claude-sonnet-5-6`, effort high): each game's
  latest release; keys `<repo>@<tag>` missing from `release-lines.json`
  go to Claude in one batched call (no new ones: no call). Lines are ≤ 90
  characters, no version number; stored as `{line, title, at}`, existing
  entries never overwritten (Kelbo may hand-edit them; broken JSON stops
  the script). Commits as release-writer, then runs deploy.yml.
  `SKIP_REPOS` (Season Ticket, Lombard, Frontier Lab; Kelbo,
  2026-11-11; Bump Stop since 2026-12-28, waiting for his yes) are never sent: their cards show the release title as is.
  `sync-releases.mjs` uses that `line` for the exact repo@tag as `latest`,
  else the cleaned release title or the notes' first line
  (missing/broken file = the same).
  `check-site.mjs` validates `lessons/latest.json` and
  `release-lines.json` (a missing file is only a warning).
- **Untrusted text** (Nov 2026). A robot reads text it can't trust: web
  pages, release titles, pull request text, and its own earlier answers.
  Three rules keep that text from doing anything, with helpers at the top
  of `claude.mjs`:
  - **Logs.** GitHub acts on any log line starting `::` (that's how the
    Cost note works), so text from Claude or the web is never printed raw.
    `oneLine(text, max)` flattens it to one line; `badAnswerNote(text)`
    replaces the old "here is the whole bad answer" dump with its length
    (logs are public); the Devlog Writer prints each post line behind
    `> `. The only `::` lines a robot prints are its own.
  - **Prompts.** Text fenced in tags (`<brief>`, `<previous_brief>`,
    `<report_cards>`) goes through `noTags(text, ...names)` so it can't
    close its own fence. JSON blocks use `asJson(value)`, which writes
    every `<` as a code. The prompts say the fenced text is material, not
    instructions.
  - **Links.** The brief's text has no links: the Morning Writer turns
    any into plain words, and links live only in Sources (https only,
    pages seen that run). "Seen" means the address is a search result
    (`web_search_result`), a page the run opened (`web_fetch_result`) or
    an inline citation: `resultPages(blocks)` in `claude.mjs` collects
    just those, however deep they sit in the reply. A link that only
    shows up inside a page's text, in the model's own search words or in
    printed code output doesn't count, and a kept source gets the page's
    own title (or the site's name), never the label the model wrote
    (`pickSources`). All four web robots use it (Morning Writer, Grader,
    Forecaster, Scorekeeper). `hasLink(text)` makes the Coach drop a lesson
    holding a web address, and the Morning Writer skip one.
  - **A cited page can't waste a run** (round of 2 December 2026). A page's
    own address and title are written by whoever runs the page, so
    `pickSources` leaves out a source whose address would trip the privacy
    scan (`tripsPrivacy`, the same shapes as the Site check:
    `privacy-shapes.mjs`, which `check-site.mjs` imports too) and swaps a
    title that would for the site's name. Before, one such page made the
    check before saving throw the paid run away. Kept addresses are saved
    in standard form (`new URL().href`, so quotes and angle brackets are
    %-codes); the Morning Writer's inline citations go through
    `pickSources` as well. The log gets counts only. The check itself is
    unchanged and as strict on the robot's own words.
  - **No markup in saved text.** `plainText` / `noMarkup` in `claude.mjs`
    take out anything shaped like a tag or a hidden comment (a lone `<` or
    `>` before a space or a number, "MU > 230", stays). Every robot runs its
    saved text through it: each script's `clean`/text helper, the Grader's
    whole card, the Morning Writer's brief (before its own `<small>`
    footer is added), page titles in `pickSources`. The pages show robot
    text as plain text anyway; this keeps the repo and the site free of it.
  - **Page size.** Every `web_fetch` tool has `max_content_tokens:
    PAGE_TOKENS` (10,000, `claude.mjs`), so one huge page can't run up the
    bill. It can only lower a run's cost.
  - **The key only goes to api.anthropic.com.** `batchApi` refuses any
    other address. The batch's `results_url` comes from the API's reply,
    so it is checked first; if it names anywhere else, the results are read
    from the batch's own address (`/v1/messages/batches/<id>/results`)
    instead, so the run isn't wasted either.
  - **The run log gets no dropped model text.** A line, lesson, post or
    date the script throws away is logged by reason only (Release Writer,
    Coach, Devlog Writer); the Morning Writer logs its headline's length,
    not the headline. The Devlog Writer's pull request shows each draft
    inside a `~~~~text` box, so no link, picture or heading in it renders.
  - **Check before save.** The seven robots that commit to `main` (all but
    the Devlog Writer, whose pull request gets the Site check anyway) run
    `check-before-save.mjs` between writing and committing. It runs
    `check-site.mjs` on the tree; errors the robot's files brought in fail
    the run, so nothing is committed and nothing flagged becomes public.
    Errors already on `main` (found by checking a clean `git worktree`
    copy of HEAD) only warn, and the work is saved as before. Its log
    hides anything in quotes, since the privacy scan's messages quote
    what they found. A stopped run's work is gone (the Cost note still
    shows what it cost); the Morning Writer's 7:15 back-up try will then
    write the brief again, once.
  Source links show the site they go to after the title, "(reuters.com)":
  `siteLabel(url)` in `main.js`, used by the brief's Sources fold and the
  report card's "Checked against" (briefs.js) and the journal's Sources
  fold (journal.js); styled by `.source__site` in `style.css`. A page
  picks its own title, so the address is the part a reader can trust.
  `devlog-draft.yml` hands step outputs to its shell through `env:`,
  never by pasting `${{ }}` into a command. `make-game-pages.mjs` `swap`
  takes a function, so a `$` in a game's title or summary stays a `$`;
  the Site check fails a page with two description tags.
## Support page (tips through Stripe)

- `support.html` (Kelbo, 7 Dec 2026): a short note and a **Leave a tip**
  button that opens a Stripe Payment Link ("customers choose what to pay",
  CAD, C$2 minimum). Stripe hosts the payment page, so the site holds no
  Stripe keys, sees no cards, and its security tag is unchanged (a plain
  link is a navigation, not a load). Amount rules and the thank-you
  message are edited in the Stripe Dashboard, not here.
- Worded as a tip, never a donation: Longlight isn't a registered charity,
  so there are no tax receipts.
- From 8 Dec 2026 the page also holds a tip form and a Supporter section,
  both hidden until the switch in `supporter.js` is turned on (next
  section). Until then the pinned link below is the whole live page.
- **Live since 7 Dec 2026** (Kelbo sent the live link): the button points at
  the live link (`donate.stripe.com/...`, no `test_`), the page is in
  `sitemap.xml`, and every footer links "Support the studio" (after
  "Work with me" since 8 Dec 2026; the Other page's tip card links it too). A new page copies
  that footer line. Test tips go through the
  sandbox link in Stripe instead (`donate.stripe.com/test_...`).
- **The tip link is pinned** (Stripe security test, 7 Dec 2026). The address
  on the button decides where the money goes, so `check-site.mjs` holds it as
  `TIP_LINK` and fails when: the button in `support.html` is missing, points
  anywhere else, has anything added on the end or opens a new tab; any other
  file on the site (a page, a data file, a brief or other robot-written
  text) holds a link to a payment or tip page (Stripe's payment hosts,
  look-alike "stripe" addresses, the common tip jars); or a "Support the
  studio" link doesn't go to `support.html`. The robots run the same check
  before saving, so a brief that picked up a payment link is not saved. To
  change the link on purpose, change `support.html` and `TIP_LINK` together.
  The privacy scan also knows Stripe's webhook secret shape (`whsec_`); the
  site has no webhook, and one would live in a Worker's settings, never here.
- What the test found sound: the page loads nothing from Stripe, hostile
  saved data and addresses can't move or add a tip link, and the button
  opens in the same tab. Another site can show the page inside a frame
  (GitHub Pages can't send the header that forbids it); a tap there only
  opens Stripe's page inside that frame, so it gains nothing over copying
  the page.

## Supporter and accounts (the account Worker)

Built 8 Dec 2026 (Kelbo's spec), **live for visitors** since the same
night (Kelbo's go). Three pieces: the Worker, the site's pages, and the Site check.

- **The switch.** `supporter.js` has `LIVE = true`, pinned by `PAY_LIVE`
  in `check-site.mjs` (change both together, like the tip link). Set to
  false, a visitor gets exactly the page from 7 Dec: the one pinned
  Payment Link, and the Worker is never called. Opening
  `support.html?pay=test` (kept for the tab in `sessionStorage`
  `kelbo.pay`; `?pay=off` undoes it) shows the new screens, but only when
  the Worker itself reports `mode: "test"`, so the test screens can never
  sit on top of real money. Test mode shows a dashed "Test mode" strip.
- **The Worker**: `.github/worker/account.js` is the reference copy; the
  live one is `longlight-account` at `https://account.longlight.games`,
  with the D1 database `longlight-account` (`account-schema.sql`, binding
  `DB`). Plain `fetch` to Stripe, no packages. What it answers:
  - `GET /api/config`: the mode (`off`, `test` or `live`, read from the
    key's first letters), the tip limits, the two Supporter prices, and the
    public Turnstile site key when a check is on.
  - `POST /api/tip {amount}`: a Stripe Checkout page for a tip in CAD,
    C$2 to C$500, no account. Suggested C$3, C$5, C$10 (`TIP`).
    Every checkout (tip and Supporter) carries `PLAIN_CHECKOUT`: Managed
    Payments off and Adaptive Pricing off. The first sandbox test (8 Dec
    2026) found the Stripe account has Managed Payments on by default,
    which made Stripe refuse both; and the site quotes Canadian dollars,
    so the checkout shows CA$ to everyone, wherever they are.
  - `POST /api/login {email}`, `POST /api/login/verify {token}`,
    `POST /api/logout`: sign-in by emailed link, no passwords.
  - `GET /api/me`: `{ ok, signedIn, supporter }`; the site also gets the
    email and which kind of support. **This is the one call games make.**
  - `POST /api/checkout {kind}` (`once` or `monthly`), `POST /api/portal`
    (Stripe's own billing page), `POST /api/account/delete`.
  - `POST /stripe/webhook`: Stripe telling us a payment happened.
- **Who may call it.** Only `https://longlight.games` may send anything or
  read the full account. The games' addresses (`GAMES`) may only `GET
  /api/me` and get the three plain fields. Everything else is refused
  before any work is done. A new game gets a line in `GAMES`.
- **Sign-in links.** A link is a 32-byte random code, good for 15 minutes
  and one use; the database keeps only its SHA-256, so a copy of the
  database can't sign anyone in. The link opens
  `account.html#t=<code>` (after the `#`, so it never reaches GitHub's
  logs or Cloudflare's analytics); the page wipes it from the address bar
  and posts it to the Worker. The session is a cookie named
  `__Host-ll_session` (Secure, HttpOnly, SameSite=Lax, 90 days, renewed as
  it's used), again stored only as a hash. Asking for a link always
  answers the same way, whether or not the address has an account.
- **Brakes** (table `throttle`, keys hashed; an IPv6 home counts as one
  connection, and an address is counted without its +tag): tips 20 an hour per
  connection; sign-in emails 10 an hour per connection, 3 per 15 minutes
  per address, and `DAILY_EMAILS` in all per day (80, under the free email
  plan's 100), of which `KEPT_EMAILS` (default 3/8, so 30) are kept for
  addresses that already have an account, so strangers asking for links to
  new addresses can't lock existing accounts out for the day (red-team
  round, 9 Dec 2026); an email that couldn't be sent gives its place back;
  code checks 30 an hour; checkouts 10 an hour per account.
  An optional Turnstile check on the sign-in form (`TURNSTILE_SECRET` plus
  the public `TURNSTILE_SITEKEY`).
- **The Supporter flag.** Only the webhook sets it, never the thank-you
  page (anyone can open a thank-you address). The Worker checks Stripe's
  signature (HMAC-SHA256, five minutes' tolerance), that the event's mode
  matches the key's, and remembers each event id so a repeat does nothing.
  One-time: `checkout.session.completed` or
  `checkout.session.async_payment_succeeded` with `payment_status` paid
  sets `lifetime`; a full `charge.refunded` or a `charge.dispute.created`
  on that payment clears it. Monthly: `customer.subscription.updated` /
  `.deleted` make the Worker **ask Stripe for the subscription as it is
  now** (events can arrive out of order), and `sub_active` follows its
  status (`active`, `trialing` and `past_due` count as on). A monthly
  `checkout.session.completed` asks the same question, and a payment that
  was already refunded or disputed is remembered (`undone:<payment>` in
  `stripe_events`), so a message Stripe resends late can't switch
  Supporter back on. Someone who pays twice by accident keeps Supporter
  when either one is undone: the extra is noted as `spare:<id>` in the same
  table, and the Worker logs "paid twice" so Kelbo can refund it (26 Dec
  2026). Stripe can send two messages at the same moment, so a check
  and the write that rests on it share one batch, and a subscription is
  asked about once more after its state is written (`settleSub`; security
  round, 1 Jan 2027). Supporter = `lifetime` or `sub_active`.
- **Stripe side.** The two Supporter prices are found by their lookup keys,
  `supporter_once` and `supporter_monthly`, so a price can be changed in
  Stripe with no code change (move the lookup key to the new price). The
  key is a **restricted** key (`rk_...`: Checkout Sessions write, Customers
  write, Prices read, Subscriptions read, Customer portal write), kept as
  the Worker secret `STRIPE_KEY`; the webhook's signing secret is
  `STRIPE_WEBHOOK_SECRET`. Kelbo pastes both in Cloudflare himself; they
  never go in chat, this repo or a log. The Worker logs only a status and
  Stripe's error code, never an email or an amount.
- **Email.** Sign-in links go out from `signin@longlight.games`
  (`MAIL_FROM`) through Resend when the Worker has its key
  (`RESEND_API_KEY`, free plan, Kelbo, 8 Dec 2026). Cloudflare's `EMAIL`
  send binding is only the fallback: it reaches nothing but addresses
  verified in Cloudflare, so it is for testing. Resend's signing records
  must be in place before players use it, or the emails bounce. That
  sender is the second real
  address the privacy scan allows (`EMAIL_OK`).
- **What's kept**: the email, when the account was made, Stripe's
  reference numbers for the customer, payment and subscription, and the
  two on/off flags. No names, no cards, no addresses, no IP addresses (the
  brakes hash them). "Delete my account" on `account.html` removes the row
  and its sessions (refused while monthly support is running: cancel
  first; once it is set to end, deleting works straight away). The page says all this under "What's kept".
- **Cloud saves are not part of this** and stay free for everyone.
  Late Checkout's saves Worker and database are separate and untouched.
- **Perks** (sandbox extras, cosmetics, early access) are decided game by
  game (Kelbo, 8 Dec 2026): a short list per game for him to approve before
  anything is built. Don't promise on the site that a free mode stays
  free, and don't move one behind Supporter without his yes.
- **The pages.** `support.html` holds the pinned link in
  `[data-tip-fallback]`, the tip form (`[data-tip-form]`, hidden) and the
  Supporter section (`[data-supporter]`, hidden). `thanks.html` and
  `account.html` are `noindex`, out of the sitemap and not linked from the
  menu yet. `[data-pay-on]` / `[data-pay-off]` / `[data-pay-test]` are
  shown or hidden by `start()` in `supporter.js`. The home page's
  "Support Longlight" card (section 4) is a plain link to `support.html`.
- **The Site check** (payment section) lets `supporter.js` hold exactly
  three addresses: the Worker (`PAY_API`) and Stripe's two page hosts
  (`PAY_LEAVE`: checkout and billing). It may only `fetch(API + path` and
  only leave for an address that starts with one of those hosts or for
  `account.html`; no `innerHTML`, no `eval`. Any other address with
  "account" and "longlight" in its host fails, the Worker's reference copy
  must name the site as its one trusted page, and neither file may hold a
  key shape.
- **Tests.** `node --test .github/scripts/account-worker.test.mjs` (59
  tests, run by the Site check workflow) drives the Worker against a
  pretend Stripe and a real SQLite database (`node:sqlite`, Node 22.13 or
  newer). Change the Worker, run them.
- **To change the Worker**: edit `.github/worker/account.js`, PR, then
  upload the same file to Cloudflare (each upload needs Kelbo's yes). Keep
  the two the same.
- **Live** (8 Dec 2026, Kelbo's go): the live restricted key and live
  webhook secret pasted in Cloudflare by Kelbo, live prices with the same
  lookup keys, Stripe's customer portal switched on, `LIVE` and `PAY_LIVE`
  `true`, and `account.html` linked from `other.html`. Every checkout,
  Supporter included, keeps Managed Payments off and shows CAD (Kelbo's
  call). Going back to test means a test key on the Worker, which turns
  the live screens off by itself.
- **Renews on / Ends on, and the footer thanks** (Kelbo, 8 Dec 2026).
  For a monthly Supporter, `/api/me` (site only) asks Stripe for the
  subscription each time and adds `monthlyRenews` or `monthlyEnds`
  (seconds, left out if Stripe takes over 3 seconds; `monthlyDates` reads the period's end from the subscription
  or its first item, and `cancel_at` / `cancel_at_period_end`). The
  account page shows "Monthly support renews on ..." or "... is cancelled.
  It stays on until ..., then stops." Games still get only yes or no.
  The account page also leaves `kelbo.supporter` in localStorage (kind,
  and `until`: none for one-time, the next date plus 3 days for monthly)
  and clears it on sign-out, delete or a signed-out visit;
  `setUpSupporterMark` in `main.js` reads it and adds a crown and "Thanks for being
  a Longlight Supporter" above the footer's copyright line. The crown
  slowly fades through clay, purple and lilac (`supporter-crown` in
  `style.css`) and stays clay for reduced motion. Only that visitor's own
  phone ever shows it.
- **A link asks first in a new browser** (red-team round, 11 Dec 2026;
  Kelbo picked it). A sign-in link signs in whoever opens it, so a
  stranger could ask for a link to their own address and send it to
  someone, who would then be in the stranger's account. `supporter.js`
  now uses the code at once only if this browser asked for a link in the
  last 20 minutes (`kelbo.linkAsked` in localStorage: a time, used once,
  nothing about who). Otherwise `account.html` shows "Sign in on this
  device?" (`data-account-view="confirm"`) and waits for a tap. Site
  only: the Worker is unchanged.
- **Gifted Supporters** (Kelbo, 8 Dec 2026). The users table's `gifted`
  column (1 = Supporter for good) is set by hand in the D1 console, never
  by the site or Stripe: no webhook reads or writes it, so a refund, a
  dispute or an ended subscription leaves it on. `/api/me` says
  `gifted: true`, checkout refuses both kinds, the account page says
  "Supporter (for good)", and the footer note is kind `gifted` with no end.
  Deleting the account removes it with everything else. Who has it stays
  out of this repo.
- **Safari.** Because the Worker and the site sit on different servers,
  Safari may keep the sign-in cookie for only 7 days at a time (renewed on
  each visit). Games should keep the last answer from `/api/me` on the
  phone so a perk doesn't flicker off.


### The Workbench (workbench.html, Kelbo, 8 Dec 2026)

- On it since 1 Jan 2027: Funded and Bump Stop (Kelbo). It was empty for a
  few hours that day, after its last four games were hidden. If it is ever
  empty again, take out what promises more games: the quiet line on
  `games.html`, the card on `other.html`, the button on `account.html` with
  its line in `supporter.js`, the words in `support.html` and on home, and
  the page's own intro and lock card (the commit "Take the four archived
  games off the site" shows each one).
- Level 2 for Longlight Supporters: every game marked
  `"supporters": true` in `projects.json` (Kelbo's lineup, 8 Dec 2026).
  Move a game to the Supporters group on the private Lineup page and it
  moves here; `"hidden": true` games stay off the site, Workbench included.
- `main.js` (`setUpWorkbench`, `shelfRow(project, { note: true })`) fills
  the list and the locked card's blurred covers and count. Level 2 games
  keep their game pages, so rows link to the page and to Play. An optional `"workbench"` note
  in `projects.json` (plain text, 160 letters at most, checked by the Site
  check) shows under a game's tagline, then the name and line of its
  `daily` (Kelbo, 24 Dec 2026: Supporter lists only, never on home).
- `supporter.js` (`setUpWorkbench`) asks `/api/me` and shows the list
  (`[data-workbench-in]`) only on a Supporter yes; everyone else keeps the
  locked card with Become a Supporter and Sign in. The rows, with their
  Play links, aren't put in the page at all before that yes (1 Jan 2027).
- Ways in for a Supporter (Kelbo, 22 Dec 2026: signed in, he couldn't find
  the games): the Games page shows them under the featured game as "Your
  Supporter games" (`setUpSupporterGames`, `main.js`; it asks the Worker
  only on a phone holding the `kelbo.supporter` note), the account page has
  an Open the Workbench button, and the locked card says when this browser
  isn't signed in.
- Play links are locked too (Kelbo, 11 Dec 2026, after a play-check found
  Level 2 games opening free from the Passport): a Level 2 game's game page
  (`setUpGame`) and its Passport page (`passport/passport.js`, `pp-lock`)
  show "Become a Supporter" and "Sign in" in place of Play. Both ask
  `askSupporter()` (`main.js`, one `GET /api/me` per page view, false when
  the Worker can't be reached) and only then put Play back.
- What stays open: each Level 2 game's own address (GitHub Pages) still
  opens for anyone who already has it, its code is public on GitHub, and
  `projects.json` is public. A real lock would need a gate in front of each
  game's address (a Cloudflare Worker on its subdomain, plus moving the
  build off a public repo); see the 11 Dec thread for the options.
- Linked from a quiet line at the foot of `games.html`, a card on
  `other.html` (Supporters), and the Supporter section of `support.html`.
### The Lab (lab.html, Kelbo, 12 Dec 2026)

- Things that aren't games (tools and research), in the menu
  between Trading and Other. `lab.json` is its own list (not
  `projects.json`, so nothing in the Lab reaches the game lists, the feed
  or the robots); its order is the page's order.
- **Tools is called Interactives on the page** (Kelbo, 29 Dec 2026). In the
  code it is still `"kind": "Tool"`, `.lab-band--tools` and so on;
  `labKindName` in `main.js` gives the name visitors see, and the anchor is
  `lab.html#interactives`. Notes below that say Tools mean this section.
- Two sections (Kelbo, 12 Dec 2026), each with its own band (eyebrow,
  title, a line, art drawn in inline SVG): **Tools** (`.lab-band--tools`,
  restyled 13 Dec 2026 as an app window, dark in both themes: a title bar
  with three dots, a "tools" tab and a longlight.games/lab address pill, a
  `// Tools` comment as the eyebrow, a small editor (`.lab-ide__pane`, three
  lines of Python and a Run panel with a blinking cursor, hidden from
  screen readers) and a status bar whose tool count `setUpLabShelf` writes
  into `[data-lab-tool-count]`; it stacks on a phone, editor beside the
  words from 40rem; items as big app cards,
  `labApp`: cover, genre, title, tagline, chips, Open and Details; a lone
  card lies wide from 40rem) and **Research** (`.lab-band--research`,
  restyled 13 Dec 2026 as the first page of a journal issue: warm paper
  with two sheets behind it, a running head "Longlight Lab / Working
  papers" between a thick and a thin rule, the title, an italic subtitle
  and an "Abstract." line in Lab Roman, Figure 1 (a curve closing on a
  dashed limit Λ) on a patch of graph paper that fades at its edges, and a
  foot line whose paper count `setUpLabShelf` writes into
  `[data-lab-count]`; it stacks on a phone, figure beside the words from
  40rem; items as
  a numbered journal list, `labPaper`: No. n, `facts`, Lab Roman title, byline
  `author` (Kelbo if blank), the tagline as the abstract, Read the summary
  and the PDF). Each list is a `data-lab="shelf"` box with `data-kind`
  (`Tool`, `Research`); the `data-rest` box ("More from the Lab", hidden
  until it has something) takes any other `kind` as plain shelf rows, and
  a section with nothing in it hides itself.
- `main.js` (`setUpLab`, `cleanLabItem`, `labRow`, `labApp`, `labPaper`,
  `setUpLabShelf`, `setUpLabItem`) draws other kinds as the Games page's rows (`.shelf-row`) with a price
  chip (`price`: `free` clay, `supporter` purple with a crown, `paid`
  outlined; `priceLabel` changes the words) and a `needs` chip ("Needs
  Claude", the name in clay as Pocket Python writes it; Kelbo, 12 Dec
  2026) beside the status chip, a
  filter row once there are two or more `kind`s, and three tiles across on
  a computer. An item with a `summary` gets a page,
  `lab-item.html?p=<slug>` (cover, chips, summary, `facts`, the `link`
  button with `linkLabel`, an `inside` list under `insideTitle`, `shots`);
  the row's button is Open when there is a `link`, Read when there is only
  a page, and a dashed Soon when there is neither. `"hidden": true` takes
  an item off. Everything is written as plain text.
- The Site check (3b) checks `lab.json`: slug, price, status, genre
  length, https links, covers and their `@2x` twins, screenshots, the
  `file`, no `<` (a lone `>` is fine, for a bound), the slug `item` (taken),
  and `date` written as YYYY-MM-DD. `lab-item.html` is left out of the sitemap like `game.html`.
- Own pages (13 Dec 2026): the deploy's `make-lab-pages.mjs` copies
  `lab-item.html` once per item with a page, as `lab-<slug>.html` (never in
  the repo, like `game-<slug>.html`), with the title, tagline, cover and
  address in the `<head>`, `data-lab-slug` on the item box, the tagline and
  summary in the `<noscript>` box for robots without JavaScript, and adds
  them to the sitemap. Research items also get Google Scholar's
  `citation_` tags (title, author "Kelbo" or `author`, `date`, the PDF) and
  a schema.org `ScholarlyArticle` block; tools get `SoftwareApplication`.
  `labItemPage` links to `lab-<slug>.html`; `lab-item.html?p=<slug>` still
  works, and `404.html` sends a missing `lab-<slug>.html` there (so links
  work on a local copy too). `date` (YYYY-MM-DD) is the paper's date.
- Paper stages (`LAB_STAGES` in `main.js`, checked by `check-site.mjs`):
  Draft, Submitted, Published are a track, shown with every stop. Note and
  Superseded (Kelbo, 16 Dec 2026, "based on true statuses") are end points
  off the track, shown as one stop on their own: Note is a finished paper
  that won't be sent to a journal or a table; Superseded is a finished
  paper whose result someone else got in first (Superseded is set in ink,
  not clay). `stageNote` says why in a few words. Since then: the cap set
  paper and both constant-weight codes are Superseded (Brouwer's table
  credits 377 and 77 to other submissions), the Erdős volumes and the
  #366 search are Notes. "Not refereed" stays in `facts`; the word Draft
  isn't repeated there.
- `credit` (Kelbo, 16 Dec 2026, 40 letters at most) names an outside
  source that credits the result to Kelbo, such as "Brouwer's table".
  `labCredit` draws a ticked clay "Credited" chip with "by <source>" in
  the stage line, on the list and the item page. It names the source and
  never links to it: the source may file the result under a name the site
  must not show. The 627/693 paper has one ("Brouwer’s table"), and so has
  the five-code note since 18 Dec 2026. Since 17
  Dec 2026 (Kelbo: "can you add these to the site?") the four Erdős volumes
  carry "Erdős Problem a Day" (that site lists all 22 checks as exposition,
  a check of someone else's proof, not a new one, so their `stageNote` says
  so) and the Tao's list note carries "Tao’s list, row 3c" (row 3c records
  the 3c check as a second independent replay; the bound stays Bronder's and
  42a and 84a have no credit). Both sources show his real name, which is
  why the badge never links. A verification credit always says in its
  `stageNote` that it is a check, not the result.
- `records` (Kelbo, 19 Dec 2026: "show record dates and superseded") lists
  where each result of a paper stands, drawn on its page as "Where each
  result stands" (`recordsTitle` renames it): one row per result with
  `code` (the bound, 60 letters at most), `found` and `sent` (YYYY-MM-DD;
  leave `sent` out if it never went), `status` ("in" = In the table,
  "superseded", or "elsewhere" = Credited elsewhere, for a valid code that
  others are credited with or had first; `LAB_RECORD_STATUS` in `main.js`
  and `check-site.mjs`) and
  a short `note` (160 at most) on why. Name other contributors' codes by
  size only ("150, from another contributor"), never a table label that
  could point at Kelbo's real name. The five-code note (now replaced) was the first user.
- `replacedBy` (26 Dec 2026) is the slug of a newer item this one is now
  part of. The old item leaves the Lab lists, counts, paper numbers and the
  home ticker; its page stays, so old links work, with "This note is now part
  of <new title>." at the top. Keep no outdated paper on the site (Kelbo, 26
  Dec 2026): cut the old item down to a short summary, use the new paper's
  cover, drop its `file`, and swap the old PDF for a one-page PDF at the same
  address that links to the new paper. `make-lab-pages.mjs` points the old
  page's canonical link at the new one and leaves it out of the sitemap. The
  Site check wants another item with a page that isn't itself replaced.
- `file` puts a button on the item page for a file kept on the site, a
  PDF in `assets/lab/` (`fileLabel` names it); an item with a file and no
  `link` opens its page from the row (Read), so the page's words come
  first. The Site check makes sure the file is there.
- **Low Orbit lives in `low-orbit/`** (Kelbo, 29 Dec 2026: a folder in this
  repo, not a repo of its own), at `longlight.games/low-orbit/`. It came
  from his claude.ai artifact, which he plans to delete, so this folder is
  the master: edit it here. What differs from the original: three.js 0.170.0 from `assets/vendor/` in place of a CDN (the
  import map), its own security tag, page details and visit counter, a
  "More from the Lab" link in place of Claude's share button, and
  `tex/aux.jpg` renamed `land-clouds.jpg` (Windows can't hold a file called
  aux) and the biggest 32-bit number written in hex, so the privacy scan
  doesn't take it for an account number. `csp-hashes.mjs` only rewrites the
  top pages: after changing an inline script here, put the fingerprint the
  Site check names in its tag. `tiles/` (19 MB) is fetched a few pictures at
  a time as you zoom in, and `sw.js` never saves it. A Lab `link` may be a
  folder like this one.
  - *NASA's station* (29 Dec 2026): the ISS's outside is NASA's own 3D
    model (public, credited in About; no endorsement implied), cut into
    our parts by `.github/low-orbit/station.py` (Blender's `bpy`) into
    `models/station.bin.gz` (2.4 MB) and `tex/station.webp`. It loads after
    the page is up; `js/station.js` fits it over the hand-built shapes,
    which stay for taps, X-ray and the cutaway, and are all you see if it
    never arrives. A module moved in `iss.js` takes its NASA shape along.
    Indoors, anything of NASA's that pokes into a room is left out
    (`clearRooms`).
  - *The cards are postage stamps* (30 Dec 2026, Kelbo: "less AI generic";
    picked from three). A part's card is a stamp from its station: a colour
    per station (`[data-s=...]{--sta}` at the top of `index.html`, each 4.5:1
    or better with white), the part as an engraving, its name in its own
    script and the year. `js/stamp.js` draws the engraving on the phone from
    the 3D model, so a new part gets one by itself; nothing is downloaded.
    `.perf` cuts the toothed edge (`.perf.small` for photos). Sheets have the
    station's colour across the top; the crew pages are an album (`--album`).
    Prosto One for names, headings and years, Alegreya Sans for everything
    read, both with Cyrillic, in `low-orbit/fonts/`; Chinese and Japanese use
    the phone's own. Keep off it: rounded boxes, pills, middle dots, capitals
    for labels, big-number tiles. `units()` keeps a number and its unit on
    one line. The suits' patches still use Sofia Sans, kept in
    `.github/low-orbit/fonts/`.
  - *The crews* (29 Dec 2026, Kelbo: a major pass on the astronauts, more
    real people, bios by country, a record book). The figures are MakeHuman
    people (CC0) and our own suits, built by `.github/low-orbit/crew.py` and
    `suits.py` (Blender's `bpy`; the clothes and hair are listed in
    `mh-assets.json`) into `models/crew/`, one pack a station. `js/crew.js`
    draws a plain stand-in first and swaps the real one in when it lands.
    The Crew button opens `js/crewbook.js` (fetched on the first tap):
    People, Record book, Firsts, and the old posters as Life on board.
    Every person, record and first is in `js/people.js`. **They are real
    people, many living:** check a change against a space agency's page, keep
    to their public careers, and move `AS_OF` only after checking every
    record again. Photos are 480x600 crops in `people/`, loaded only when
    seen, NASA's unless `CREDIT` says otherwise; no AI pictures. Someone
    with no free photo gets a card with their name in their own script.
    A new photo needs a caption that names them and a licence that allows
    it, given by whoever owns the photo (30 Dec 2026: five from mos.ru, which
    is CC BY 4.0 throughout, the Anno museum and the European Parliament).
    15 have none. A tag put on by someone who only re-posted a photo isn't a
    licence: read the picture file's own copyright line too (2 Jan 2027:
    Sharma's came off. An archive had marked it CC0, but the file says it
    belongs to India's Photo Division).
    NASA's library also holds its partners' pictures (ESA, Roscosmos,
    SpaceX, GCTC): read the "Credit:" at the end of the record, and give
    `ph` only to one that says NASA (2 Jan 2027: Kikina's was ESA's, and was
    swapped for a NASA portrait).
    *Clothes and places* (30 Dec 2026, Kelbo: "let's clean these up").
    `crew.py` fits every garment to the body before it's packed: skin under
    cloth is dropped, cloth is let out where a limb pokes through, and long
    sleeved tops get knitted cuffs, a waistband and a collar (`ribbed`,
    `rim`) over the scans' torn edges. The sleeping bag is modelled there
    too: a hood, a zip, arm holes and straps to the wall. Hair edges are
    smoothed by `alphaToCoverage` in `crew.js`. Someone against a wall needs
    a `hold` on their room (`{ x, f, h }`, `iss.js`), which keeps laptops,
    bags and rails off that stretch. A runner's `run: [floor, rise]` is the
    height their lower foot lands on (`plant`, `main.js`). After changing a
    room or a figure, look at everyone in it close up, Inside and Cutaway.
  - **Windows are real holes** (Kelbo, 29 Dec 2026). A room lists them in
    `windows` (`iss.js`): `{ x, f, s, r }` in a wall, `{ end: 1, y, z, r }` in
    the far wall, or `{ at, dir, r }` for a room that makes its own hole.
    `windows.js` cuts the opening, puts in the frame and the glass, and hands
    `el.room.views` to `main.js`, which adds the "Look out" tag by itself. What
    you see outside is the station, the Earth and the stars as they are at that
    moment. Only add one where the real module has it.
  - *Flags, stripes and patches* (29 Dec 2026, Kelbo: themed suits with
    logos). `marks.cjs` draws every flag, name tag and patch into
    `models/crew/marks.webp` and writes where each one sits in `marks.json`,
    which `suits.py` and `crew.py` read (change it, then rebuild both).
    **No agency logos or real mission patches:** NASA's need its written
    permission, so all seven patches are our own and the tag names are made
    up. A spacewalker's suit is `wear` in `outside` (`iss.js`,
    `ancestors.js`), a file `suit-<wear>.bin.gz`. The Crew button's Suits
    page explains them (`SUITS` and `PATCHES` in `crewbook.js`); its
    pictures, `suits.webp`, are renders of these same suits. Raise the `?v=`
    in `crew.js` when the figure files change, all of them together.
  - *Rooms and outsides built in Blender* (30 Dec 2026, Kelbo: "really push
    interior textures for the modules"). A station with `rooms: true` or
    `hull: true` in `ancestors.js` gets its rooms or its outside from
    `.github/low-orbit/rooms/<station>.py` and `<station>_hull.py`. `kit.py`
    has the shapes and says how to run it: `tiles` photographs the panels,
    `rooms` bakes the light, `leaks` (two seconds) lists places where you'd
    see out through a wall, so run it on every room you change. They land in
    `models/rooms`, `models/hulls` and `tex/` and are fetched when that
    station is opened (`interiors.js`, `finishHull` in `station.js`); Saver
    gets the `-lite` pictures. The old drawn shapes stand in until then, and
    are all you see if a file never comes. No photos are used as textures,
    and no AI pictures. A room lists its windows in `panes` (`ancestors.js`),
    where the baked hole ends; the hull outside has to be open there too.
  - *The ISS's own rooms* (30 Dec 2026, the same ask): `js/modules.js`. Each
    module's walls, racks and floors are listed in `LOOK`, after NASA's
    photos, and picked from two sheets of cells, `tex/rooms-us.webp` and
    `rooms-ru.webp`, each cell 1 m by 2 m. `.github/low-orbit/rooms.py`
    models and lights the cells in Blender (`us:express` renders just that
    one, a minute or two; the scans are ambientCG's, CC0). The sheets are
    fetched on the first look indoors and freed when you leave for another
    station; Saver gets the `-half` ones. Laptops and bags go through
    `whole()`, which moves them clear of a round hull without bending them.
  - *Rooms inside hulls* (29 Dec 2026, after Kelbo saw clipping in Cutaway):
    rooms are square and hulls are round, so `js/fit.js` says how far each
    room's corners tuck in along its length. It is measured from the models:
    after changing a hull or a room's size, serve the site and run
    `.github/low-orbit/fit.cjs` (its top says how). NASA's Russian half sits
    73 cm higher than the American half, as the real one does: `lift` in
    `iss.js` raises those rooms and their crew, `lean` tilts PMA-1 to meet
    them, and both are off in Inside, where the floors stay level
    (`lift()`, `main.js`). A `joint` is a sleeve that closes the gap between
    two hulls, hidden in Inside. Check a change in Cutaway from below and
    from both sides, not only from above.
    An ISS room therefore has two shapes (`squeeze` and `open`, `rooms.js`):
    tucked for the views from outside, and square indoors, so every doorway
    matches its neighbour's. `lift()` swaps them. A grey rubber `seal`
    (`modules.js`) closes each join. Walls only show from the front, so a
    gap in one looks straight out into space: after moving a door or a room,
    look back and forth through its doorways at phone shape (tall and narrow).
  - *Shadows* are only redrawn when something moves, and then in the same
    frame (`drawnAt` in `lightTick`). A frame late, the long wings shade
    themselves and flash black (Kelbo, 29 Dec 2026).
  - *Blankets*: `tex/blanket.jpg`, creases from ambientCG's Foil001 (CC0),
    made by `.github/low-orbit/blanket.py`.
  - *Getting around* (`js/handy.js`, 29 Dec 2026, Kelbo picked all eight
    conveniences): the Whole station button (shown once the station is off
    centre or far too near; the C key too), the parts list, and links.
    An address names a view: `#mir`, `#iss/cupola`, `#iss/cupola/inside`,
    `#iss/step3`, `/xray` or `/cutaway` on the end. It follows what you
    open, a reload comes back to it, and Back closes what is open first
    (one extra history entry, never one per tap). Going to a part from the
    list or a link stands you on whichever side shows it best (`clearSide`).
    While a sheet is open the rest of the page is `inert`.
  - *Settings and help* (`js/settings.js`, 29 Dec 2026): the Settings button
    holds units, picture quality and what each button does. Those picks, the
    names and the light are kept in `kelbo.lowOrbit` on the device. Write
    sizes in metric with the unit right after the number ("12.6 m long"):
    `units()` rewords them for feet and miles as they go on screen. The 3D
    stops drawing while a sheet is open (`still` in `main.js`), and Saver
    draws softer, 30 times a second (`quality()`). If the browser drops the
    3D, `watch()` offers a reload, which comes back to the same place; a
    picture that won't download is tried twice, then the loading screen says
    so with Try again. Raise `?v=` on `main.js` in `index.html` when a script
    needs the page's new markup.
  - *Sizes* (`js/sizes.js`, 29 Dec 2026): all six stations at once, at the
    same scale, seen from above (`#sizes`). The ISS stays put and the other
    five are set down beside it, packed by their measured sizes, so a new
    hull needs nothing. The labels show each one's `Mass` in `stats`.
    `show()` puts everything back. A scene change that takes a moment goes
    through `travel()` in `main.js`, which dips to black.
  - *Night* (29 Dec 2026): the stars are the 8,404 you can see by eye, from
    the Yale Bright Star Catalogue (`tex/stars.bin`, 67 kB, made by
    `.github/low-orbit/stars.py`), and they rise and set with the orbit. The
    Milky Way is on its real line in the sky, its clouds are made up
    (`milkyWay` in `js/earth.js`). Windows light up at night
    (`js/windows-lit.js`): `PANES` lists each module's, and a ray finds the
    hull there, so a new hull needs nothing but `unlit()` if it arrives late.
  - *Watch it dock* (`js/dock.js`, 29 Dec 2026): a button on the card of any
    ship with its own way in (`dir`). `el.away` is how many metres out `pose()`
    draws it. The buttons step aside (`body.docking`) and a drag brings them
    back while the ship carries on. `RING` lists the ships that dock ring to
    ring; the rest use a probe and a cone. Less motion: a short, still view.
  - *The tour* (`js/tour.js`, 29 Dec 2026): eight stops round the ISS, about a
    minute, in `STOPS` (where to look from, the light, two short lines). It
    moves on by itself; a drag holds it until Next, and with less motion it
    cuts and always waits. Offered on a first visit until answered (`tour` in
    `kelbo.lowOrbit`), and from About and Settings. The buttons step aside
    (`body.touring`), and the light goes back to the visitor's pick after.
  - *Polish pass* (30 Dec 2026, Kelbo). *Framing:* `free()` in `main.js`
    is the part of the screen no button covers, and `fit()` stands far enough
    back for every part's box to land in it. A station's `tall` is the side
    a phone held upright looks from, `view` every other screen; pick one that
    leaves Earth in the picture. X-ray and Cutaway use `fit()` too, except on
    the ISS, where they go closer, to its rooms (`near`). `block()` keeps name tags off the buttons. A
    room's `start` is how many metres in you begin, `look` which way you face.
    *Flying:* `flyTo()` swings round what it looks at and goes wider on a
    long way round, so it never cuts through the station. *Loading:* the page
    waits only for `day-first.webp` and `land-clouds-first.jpg` (1024 wide);
    the full maps (`day.webp`, `land-clouds.jpg`) take their place after
    (`Sky.swap`). A new Earth picture needs both sizes. *Speed:* in X-ray and
    Cutaway, `trim()` moves a mesh that is wholly cut away to layer
    `CUT_AWAY`, which the camera doesn't draw but a tap still finds. `sw.js`
    checks every file in `js/` is the newest, because they must match.
    *Last polish* (30 Dec 2026, Kelbo): `arrive()` is the opening camera move,
    and `tex/loading*.webp` the Earth on the loading screen. Picking a part
    from the list flies to the first side it can really be seen from:
    `clearSide()` in `handy.js` draws the station tiny, once from each of 14
    sides, and counts the part's own pixels. `fit()` given boxes turns round
    those boxes, not the station's middle. On a phone held sideways an open
    card hides the buttons under it, and `engrave()` keeps its drawing clear of
    the name. A module changed here needs its `?v=` raised in every file that
    imports it.
  - *Sound* (`js/sound.js`, `sound/`, 0.8 MB): off, and not downloaded,
    until the speaker button is tapped. Seven ElevenLabs sounds (Kelbo's
    yes, 29 Dec 2026; a new one needs a quote and his yes), trimmed and
    looped by `.github/low-orbit/sound.py`.
- Lineup: Pocket Python (Kelbo's public claude.ai artifact, free, Needs
  Claude), Low Orbit (29 Dec 2026: six space
  stations in 3D, free, no Claude needed; its cover and screenshots are
  frames of the app itself; hosted here, see above), then Kelbo's cap set paper ("A new lower bound on the cap set capacity: Λ > 2.2296568641", 12 Dec 2026, free,
  `assets/lab/cap-set-two-score.pdf`: a draft, not refereed; the page
  says the bound isn't a record). Every Lab PDF shows the studio email,
  the Longlight support address, on its title page and in its availability line
  (Kelbo, 16 Dec 2026; from 12 to 16 Dec they pointed to `contact.html`
  instead). Byline "Kelbo" on every paper. Covers in `assets/covers/`
  (`pocket-python`, and `lab-cap-sets`, drawn in code, no AI art).
  Then the Erdős #1201 verification (15 Dec 2026), replaced the same day by
  Kelbo's five-problem note ("Five Erdős proofs, checked: #671,
  #836, #956, #1133 and #1201", free, `assets/lab/erdos-verifications.pdf`,
  topic "Erdős problems"; it keeps the slug `erdos-1201` so the first link
  still works; cover `lab-erdos-verifications` drawn in code: five problem
  cards, each with a tick; contact lines swapped the same way, mailto links
  dropped). Lab Roman gained ő and a few Polish letters for it.
  Then volume 2 (15 Dec 2026, "Seven more Erdős proofs, checked:
  #252, #260, #306, #486, #634, #1016 and #1095", free, slug
  `erdos-verifications-2`, `assets/lab/erdos-verifications-2.pdf`, same
  topic; cover `lab-erdos-verifications-2`: seven problem cards, #634's tick
  left open because it proves only the prime case; contact lines swapped the
  same way, mailto links dropped).
  Then volumes 3 and 4 (15 Dec 2026, "Five more Erdős proofs,
  checked: #327, #521, #788, #809 and #906" and "Another five
  Erdős proofs, checked: #786, #1002, #1039, #1040 and #1070", free, slugs
  `erdos-verifications-3` and `erdos-verifications-4`,
  `assets/lab/erdos-verifications-3.pdf` and `-4.pdf`, same topic; covers
  `lab-erdos-verifications-3` and `-4`: five problem cards each, every tick
  filled; contact lines swapped the same way, mailto links dropped).
  All four were retitled the same day to one series (Kelbo's pick):
  "Erdős proofs checked, vol. N: #…" with the problem numbers, and the
  covers to "Erdős proofs, vol. 1" to "vol. 4". Keep that pattern for
  volume 5 on. Volume 5 (31 Dec 2026, #177, #585, #609, #713, #792 and
  #917, slug `erdos-verifications-5`, `assets/lab/erdos-verifications-5.pdf`,
  cover `lab-erdos-verifications-5` with six cards) follows it. It has no
  `credit`: Erdős Problem a Day doesn't list it. No "AI-written" or "AI-assisted" label in a Lab title,
  tagline or cover (Kelbo, 16 Dec 2026): cover subtitles read "Proofs of
  open problems, each checked step by step". The one line each summary
  ends with, saying the work was done with help from Claude (Anthropic), stays as the disclosure.
- Topics are projects (Kelbo, 15 Dec 2026): each Research `topic` is one
  project, the same split as the folders of Kelbo's research repo, so the
  page's § headings and filter chips read as projects: "Cap sets",
  "Constant-weight codes" and "Erdős problems" (the first two were
  "Combinatorics" and "Coding theory"; "Erdős problems" stays because it
  holds the five verification volumes and the #366 search note), and
  "Tao’s list" (16 Dec 2026: one note, `taolist-confirmations`, checking the
  starred rows 3c, 42a and 84a of Tao's optimization constants list; stage
  Note; the bounds are their authors' work). A new
  project gets its own topic; a new paper in an old project reuses its topic.
- Credit filter (Kelbo, 16 Dec 2026): under Topic and Stage, a third chip
  row "Credit" (All / Credited, with counts) shows only items whose `credit`
  is set (the Credited badge). `labSorted` in `main.js` adds it once at least
  one item has a credit, so it appears on its own for a new credited paper.
- Constant-weight codes: since 26 Dec 2026 the four older notes
  (`constant-weight-31-6-5`, `-24-10-10`, `-34-35-8-7` and `-five-codes`) are
  `replacedBy` two papers that are updated in place: `constant-weight-credited` ("volume 1":
  627, 693, 186, 296 and 136, plus the eleven codes the table took on 26 Dec
  2026; "Brouwer’s table" credit) and
  `constant-weight-uncredited` ("volume 2": 377, 77, 270, 170 and 2842; no
  credit). Add a new result to one of them as a `records` row rather than
  starting another note. The five-code note points at volume 1, whose summary
  says its other two codes are in volume 2. Covers
  `lab-constant-weight-credited` and `-uncredited`, drawn in code.

*The copy inside Claude* (30 Dec 2026, Kelbo asked for it as an artifact). `node .github/low-orbit/pack.mjs <folder>` makes it from
`low-orbit/`: same files, with the visit counter, this site's security policy, link previews and `?v=` numbers taken out, the 3D files
unzipped (an artifact can't hold zipped ones, so `js/unzip.js` takes both) and `self.LIVE` set. `js/handy.js` reads `LIVE`: Share gives
links to the live page, and addresses use hyphens (`#iss-cupola-inside`), the only kind Claude passes on. The page here is the main one;
after a change, run the script again and publish the changed files over the artifact. On a public link Claude doesn't hand out the `.bin`
files, so strangers there get the simple hand-built stations.
Its picture in the list of artifacts is `.github/low-orbit/thumb.jpg` (30 Dec 2026, Kelbo asked for it), rendered in Blender from the
page's own six stations, Earth maps and star list. Claude takes 2048 pixels a side and 1 MB at most, so it's cut down from a 4K one Kelbo has.

## Sky feed (the sky Worker)

- Kelbo's pick from the speed audit (8 Dec 2026). `.github/worker/sky.js`,
  a Cloudflare Worker `longlight-sky` at `https://sky.longlight.games/`,
  answers `GET /v1/saskatoon` with Saskatoon's weather, smoke, Kp now, the
  Kp forecast, the cloud forecast, Environment Canada alerts and the ISS
  orbit in one JSON object, each part the source's own JSON (the Kp list
  cut to its last 30 rows). Each part is kept in Cloudflare's cache for its
  own time (`PARTS`: 5 min to 6 h; CelesTrak asks for no more than one
  fetch every two hours), so the sources are asked a few times an hour in
  all instead of once per visitor. A part that can't be fetched is `null`,
  and so is one still on its way 1.5 s after the first part came in
  (`REST_MS`; it is kept for the next visit when it lands). A failure isn't
  remembered, so the next visit asks that source again.
  No keys, no database, free plan.
- In `main.js`, `cachedFetch` asks `skyFeedPart(url)` which part holds a
  source's answer; for Saskatoon (`YXE.home`) it reads that part from one
  shared request (`fromSkyFeed`, made again after 5 minutes, so a page left
  open gets new weather; `whileShown` also looks again when the visitor
  comes back to the page) and runs the same `pick` on it. If the
  feed is down, a part is null, or `pick` throws on it, that source is
  asked directly as before. "See your sky" spots never use the feed.
  Every page's CSP lists `https://sky.longlight.games` in `connect-src`.
- The URLs in `PARTS` must be the ones `main.js` asks for, with YXE's
  numbers; `sky-worker.test.mjs` (in the Site check) rebuilds main.js's
  addresses and fails if they drift. Change a sky source in both places.
- Deployed with the Cloudflare API, Kelbo's yes each time: upload the
  script (module `sky.js`, no bindings), add the custom domain
  `sky.longlight.games` (Cloudflare makes its DNS record; don't list it in
  `dns/records.json`), workers.dev off.

## Moved games (the moved Worker)

Doghouse became **Flare Stack** on 18 Dec 2026 (Kelbo: a Steam name
clash), moving from `doghouse.longlight.games` to
`flarestack.longlight.games`. Browsers file saves per address, so the old
address keeps answering through a small Worker, so nobody's tours are
left behind.

- **The Worker**: `.github/worker/moved.js` is the reference copy; the
  live one is `longlight-moved` (module `moved.js`, no bindings,
  workers.dev off) on the custom domain `doghouse.longlight.games`.
  `MOVED` lists each old address with its new one, its storage prefix,
  IndexedDB database and cache prefix; another renamed game is one more
  line there and one more custom domain.
- **What it serves**: `/move.html`, a hand-over page the new game opens in
  a hidden frame (only the new address may frame it, and only it receives
  the message): it reads the old `doghouse.*` keys and IndexedDB slots and
  posts them; the game runs every tour through its own save checks. It
  never deletes or changes the old saves. `/sw.js` is a last service
  worker for phones that installed the old address: it drops `doghouse-`
  caches, signs off and reloads. Everything else is a 301 to the same path
  at the new address.
- **Deploying**: PR here first, then (Kelbo's yes typed in words) upload
  the script with the Cloudflare API, take the old `doghouse` CNAME out
  (Cloudflare dashboard or API, and its line in longlight-assets
  `dns/records.json`), then add the Worker's custom domain (Cloudflare
  makes its DNS record; don't list it in `dns/records.json`).
- **Elsewhere on the site** (18 Dec 2026): the listing, cover files
  (`assets/covers/flarestack*`), the Passport registry (id `flarestack`,
  stamp key `flarestack.passport`; a stamp kept under the old id `doghouse`
  is replaced the next time the bridge reads the game's new stamp) and the
  catalogue say Flare Stack. The game's own page moved with its slug.
- **Cover, card clip and tall clip** (22 Dec 2026): a blowout on the rig,
  from the game's own scene switch `?scene=blowout&at=20.2&gfx=full`, with
  the page's clock stepped 1/30 s a frame and the visit counter and PostHog
  blocked. The card clip is 1280x960 with the interface hidden and loops;
  the cover files are its first frame. The tall clip is 720x1440.
- Tests: `node --test .github/scripts/moved-worker.test.mjs` (in the Site
  check; plain node:test, no packages, no network).

## Cloud saves (the saves Worker)

Built 8 Dec 2026 (Kelbo: tidier save screens and free cloud saves in every
game). One Worker keeps a copy of a player's backup code for every
Longlight game. Late Checkout joined on 11 Dec 2026 (Kelbo); its older
Worker (`late-checkout-saves`, D1 `late-checkout-saves`) stays up as a
read-only fallback in the game while players move over, and turning it
off is a separate yes from Kelbo. Cloud saves stay free (Kelbo, 8 Dec).
Doghouse joined in the code on 17 Dec 2026 (milestone 7 of its build):
`doghouse`, prefix `DOG1:`, 256 KB, its three slots joined by `$`. Both
this Worker and the account Worker (whose `GAMES` lists its address too,
for the Supporter yes or no) were uploaded with it the same day (Kelbo's
yes), and Doghouse 0.7.0.1 switched its Cloud backup group on
(`CLOUD_LIVE` in its `src/game/save/cloud.ts`). On 18 Dec 2026 Doghouse
became Flare Stack: `flarestack` (new codes `FLR1:`, old `DOG1:` still
taken) keeps its rows under `doghouse` (`files` in `GAMES`), so a cloud
code made as Doghouse brings its copy back at the new address. The
account Worker lists both addresses while players move over.

- **The Worker**: `.github/worker/saves.js` is the reference copy; the
  live one is `longlight-saves` at `https://saves.longlight.games`, with
  the D1 database `longlight-saves` (`saves-schema.sql`, binding `DB`),
  workers.dev off. `GET` / `PUT /v1/<game>/<cloud code>`, body
  `{ savedAt, code }`. `GAMES` in the Worker lists each game's address,
  its backup code's start and a size limit; a request from any other
  address is refused, and so is a copy that doesn't start right.
- **Two phones on one code** (26 Dec 2026). A game looks before it sends,
  but another phone's copy can land in between. `PUT` takes an optional
  `over`: the `receivedAt` the game last saw (0 for none). If that isn't
  what's there, nothing is written and the answer is 409. Every answer to
  a `GET` or a `PUT` carries `receivedAt`. Every game with cloud backup sends
  `over` now; a PUT without it (an older copy of a game still open on a
  phone) replaces as before.
- **itch.io copies** (9 Dec 2026, Kelbo): itch plays an uploaded game from
  `https://html-classic.itch.zone` inside a frame. It is shared by all itch
  games, and itch.io isn't on the Public Suffix List, so another itch game
  can read and write the same storage. Since 10 Dec 2026 the itch copies
  (PEW, On the Record, Season Ticket, Scrapline, Flare Stack: `itch: true` in `GAMES`)
  keep no cloud code and only restore, so `ITCH_ORIGIN` may `GET`, never
  `PUT`, and only for those games.
- **New codes a day**: 100 per game and 400 in all (counted in `usage`),
  and 3 per address (counted in `usage` as `a:<fingerprint of day and
  address>`, deleted after two days). Once the shared counts are used up,
  an address that started none today still gets one, up to 1,500 in all,
  so strangers can't use up the day and lock out a player's first backup
  (red-team round, 9 Dec 2026).
- **What is stored** is the game's own backup code, the same text as its
  Back up button. The Worker only checks its shape; each game runs a
  restored copy through its own Restore with every save check. Rows are
  filed under a SHA-256 hash of the game and the cloud code, so the tables
  hold no codes. Each row keeps the copy from an earlier day as `prev`,
  unless the two together pass `ROW_BYTES` (1.9 MB: D1 refuses a row over
  2 MB). Then only the newest is kept, so a big Frontier Lab save still
  goes up every day (26 Dec 2026).
- **Guards** (as Late Checkout's, pen tested 5 Dec): size limits per game,
  120 reads and 120 writes per address per game every ten minutes (a game
  looks before each send, and two people at home may play it), 100 new
  codes a day per game and 400 in all, no new codes past 350 MB and no
  writes past 450 MB (the free plan stops at 500 MB), copies not sent for
  a year deleted (the same copy sent again counts, `TOUCH_DAYS`), HTTPS only.
- **In the games**: off until the player switches it on. The cloud code (16
  letters and numbers, made on the phone) lives in the game's own
  per-phone key (`pew2-cloud`, `scr-cloud`, `brn-cloud`, `otr.cloud`,
  `seasonticket.cloud`, `bumpstop.cloud`, `funded.cloud`, `lombard.cloud`,
  `hulldown.cloud`, `tired-metal-cloud`, `nosebleeds-cloud`), never in a save, a backup code or a request body.
  Games with several saves send them all in one copy, joined by `$`.
- **Changing it**: PR here first, then (Kelbo's yes typed in words each
  time) upload with the Cloudflare API: GET the live script, apply the
  edit, check its sha256 against the merged file, PUT `/content` with
  metadata `{main_module:"saves.js"}` so the binding stays. Adding a game
  is a line in `GAMES`, the game's page policy (`connect-src` for its own
  folder only) and a test.
- Tests: `node --test .github/scripts/saves-worker.test.mjs` (in the Site
  check; plain node:test and node:sqlite, no packages, no network).

## Leaderboards (the scores Worker)

Built 22 Dec 2026 (Kelbo picked a leaderboard for Flare Stack's daily tour,
typed names, and said yes to putting the Worker live). It is separate from
cloud saves on purpose: a fault or a flood here can't touch a save.

- **The Worker**: `.github/worker/scores.js` is the reference copy; the live
  one is `longlight-scores` at `https://scores.longlight.games`, with the D1
  database `longlight-scores` (`scores-schema.sql`, binding `DB`),
  workers.dev off, no secrets. `GET /v1/<game>/<date>` reads a day's board,
  `POST` to the same address puts a score on it, `POST /v1/<game>/name`
  checks a name, `POST /v1/<game>/forget` deletes everything a player sent. `GAMES` lists each game's address, its
  highest possible score and the hour its day turns over.
- **What counts**: the first score a player sends for a day; only today and
  yesterday are open. If Flare Stack's scoring changes
  (`src/data/tuning/daily.json`), change `maxScore` here first.
- **What it can't do**: the game runs on the player's phone, so a made-up
  score within the possible range can still be sent. A board lasts a day.
- **Names** are typed, 2 to 12 characters, and go through `cleanName` and its
  two word lists (kept in ROT13). To take a name down (Kelbo's ask), find the
  row in D1, then: `INSERT INTO nameless (id) VALUES ('<id>')` and
  `UPDATE scores SET name = '' WHERE id = '<id>'`. The player keeps playing,
  shown without a name. To take a score off: `DELETE FROM scores WHERE
  game = '<game>' AND day = '<date>' AND id = '<id>'`.
- **Guards**: 1,000 scores a day per game and 20 per address (a whole home on
  IPv6 counts as one address, `network`, the same as in `saves.js`), 60 reads and 30
  writes per address every ten minutes, a board read from D1 at most once a
  minute, rows deleted after 30 days. The account's free D1 use is shared
  with cloud saves, which is why the day is capped.
- **Changing it**: as with the saves Worker: PR here first, then Kelbo's yes,
  then upload. A new game is a line in `GAMES`, a test, and its own folder in
  that game's `connect-src`.
- Tests: `node --test .github/scripts/scores-worker.test.mjs` (in the Site
  check).

## Play analytics (PostHog)

Kelbo, 11 Dec 2026: see how people actually play, on PostHog's free plan
(no card on file, so it stops at the free limits and can't bill). The site
and every game send anonymous counts. **No screen recordings**: the site
had them behind an Allow bar for a few hours, then Kelbo dropped them the
same day ("even seeing that sketches out indie game players"). Don't bring
recordings, a stored id or a consent bar back without asking him.

- **What runs**: `analytics.js`, loaded with `defer` after `main.js` on
  every page, and only on `longlight.games` itself (`LIVE_HOST`): a local
  copy, a preview or the old forwarding address sends nothing. There is no
  SDK: each batch of notes is one small `text/plain` POST to
  `https://us.i.posthog.com/i/v0/e/` that the file builds itself (fetch
  with `keepalive`, or `sendBeacon` when the page is put away), the same
  way Prairie Engine Works does it.
- **Cookieless**: every note carries `distinct_id: "$posthog_cookieless"`
  and `$cookieless_mode: true`, so PostHog tells visits apart with a hash
  of the day, the browser and the connection that changes daily, and the
  project throws IP addresses away. Nothing is written to the device for
  analytics. `kelbo.analyticsOff` (the "Turn off analytics" button on
  `privacy.html`) is the only key, and it stops every request. `clearOld`
  removes the keys the old posthog-js version left (`kelbo.analytics`,
  `ph_kelbo.posthog`).
- **What is sent**: `$pageview` and `$pageleave`, plus `game_opened {game,
  from}` (a tap on a link to a game's address, or on "Play here", whose
  button carries it in `data-play-here`; links inside the open player
  don't count again), `support_tapped {from}`
  and `checkout_started {kind, from}`. Each note also carries the kind of
  device, browser, screen size, language, time zone and referrer. Every
  address is cut to its path before it leaves (`cleanUrl`; only `?g=` on
  the game page is kept), so a sign-in link or a save code in an address
  can't ride along, and `clean` lets through numbers, true or false and
  short plain words only. Never add a name, an email, an account id, a
  Supporter answer, a save code or typed text to a note.
- **From other code**: `window.LLAnalytics.track(name, props)`; also
  `turnOff`, `turnOn`, `status` (`"on"` or `"off"`).
- **`assets/vendor/`** holds GSAP and three.js; `VENDOR` in `check-site.mjs`
  pins everything in it by fingerprint.
- **The token** in `analytics.js` is public by design: it can only send
  events, never read them.
- **`privacy.html`** says all of this in plain words (what, why, where it
  is stored, how long, how to switch it off, PIPEDA and GDPR rights), with
  the off switch at the top. Keep it true: a new event, a new outside
  service or a change to what is sent needs its paragraph changed in the same
  pull request, and the "Last updated" line moved.
- **The games** each send their own notes the same way (no SDK, the same
  project token, only from their own address, off on itch.io, a Play counts
  switch on the phone). Flare Stack (17 Dec 2026, as Doghouse) has its switch on the pause
  card, `flarestack.analytics`, and sends `game_ready`, `game_started` and
  `tour_finished`. Tired Metal (25 Dec 2026) has its switch in Settings,
  `tired-metal-analytics`. Nosebleed Stakes (26 Dec 2026) has its switch in
  Settings, `nosebleeds-analytics`, and sends `game_ready`, `game_started`,
  `night_finished`, `daily_finished` and `support_tapped`.
- **Numbers stay out of the repo.** Visit and play counts are read in
  PostHog (or reported in chat); never commit them, and never query
  visitor IPs or user agents.

## Short windows: Play on the first screen

- Kelbo, 2 Jan 2027 (site review item 4). In a window 56rem (896px) tall
  or less, the sky, the title wall and the featured game's picture give up
  height, so the featured game's Play (home, Games), a game page's Play and
  the home page's Continue button are on the first screen at 360x740,
  390x844, 1366x650, 1280x720 and 844x390. Taller windows are untouched:
  keep it that way, and put short-window changes inside these rules
  (`style.css` under "Short windows", plus small blocks in `game-look.css`).
  Sizes come from `--fold`, the first screen's height (`100svh`).
- The featured card gets `--w` from `wallWidth` in `main.js`, so any game
  name stays on one line.
- A returning player's Continue card has its room held from the first
  frame (`.has-last`, set by the head script in `index.html`; `main.js`
  lets it go). Changing an inline script means running
  `node .github/scripts/csp-hashes.mjs`.

## Contact form, README

- Waiting for the check, and drafts (Kelbo, 2 Jan 2027). Say hello, the
  project form and the update-emails box no longer turn away a Send
  pressed before the "I'm human" check has its tick: `checkPassed`
  (`main.js`) waits up to 12 seconds (`CHECK_WAIT_MS`), the status line
  says "One moment: checking you're human…", and the form then sends by
  itself. Only after that does it ask for another press. A half-written
  message on Say hello or the project form is kept in `sessionStorage`
  (`kelbo.draft.hello`, `kelbo.draft.work`: the text boxes and lists,
  never the spam trap or the check's answer) and put back when the page
  is opened again in the same tab; it goes when the message is sent or
  the tab closes. `privacy.html` says so under Messages.

- The contact form lives on `contact.html` (moved off the home page in the
  Horizon plan's PR 5, 2026-11-19, unchanged; "Say hello" on the Other page,
  and in every footer until 8 Dec 2026). It posts to `https://contact.longlight.games/`,
  the `contact-form` Cloudflare Worker (reference copy:
  `.github/worker/contact-form.js`, kept the same as the live one;
  tests: `node --test .github/scripts/contact-worker.test.mjs`, run by the
  Site check, with a pretend mail service, so nothing is sent). It
  emails Kelbo through Cloudflare Email Routing (`send_email` binding
  `EMAIL`, locked to his verified address, plus a `TO` variable). His
  address lives only in those Worker settings; never put it in the site or
  repo. Opening the address in a browser (GET or HEAD) forwards to
  `https://longlight.games/contact.html` (redeployed 2026-11-19 with
  Kelbo's yes: code only, through the Worker's content upload, so its
  settings stayed as they were); any other method but a POST
  (or the CORS OPTIONS check) gets a plain 404.
  A post with `kind=work` from longlight.games (the project form on
  `work.html`, 8 Dec 2026) is titled "Project enquiry from <name>" and
  labelled as coming from that form (`WORK_FORM`); nothing else changes.
  It only takes posts whose `Origin` is https://longlight.games or, since
  5 Dec 2026, https://ontherecord.longlight.games (On the Record's in-game
  Feedback form, Kelbo's pick; its emails' subject says "On the Record
  feedback"), 403 otherwise; the Turnstile pass must be for the same
  address (`passedCheck`), and the two share the daily cap. It drops posts with the `botcheck` honeypot ticked (fake
  success), caps name/email/message at 100/200/5000 characters, and
  answers `{success, message}` JSON when asked (`Accept: application/json`,
  what `setUpContactForm` sends) or a small HTML page otherwise.
  Hardening (Nov 2026): uploads over 64 KB (`MAX_BODY_BYTES`, room for
  5,000 Chinese characters sent without JavaScript) are refused, first by
  the stated size and then by counting bytes as they arrive (`readUpTo`);
  the name (and the email check) drop control characters, the marks
  that make text display backwards and zero-width characters that could
  disguise a name (`tidy`; the two joiners Persian, Indian scripts and
  family emoji need are kept), the email must be one plain address
  (letters and digits in any alphabet plus `. _ % + -`; no commas,
  semicolons, brackets or quotes), and the message keeps only
  line breaks and tabs. Since 25 Nov 2026 both the name and the message
  also lose every character nobody can see (the `UNSEEN` list at the top
  of the Worker file: zero-width spaces, soft hyphens, blank "filler"
  letters and, above all, Unicode "tag" characters, which can spell a
  hidden sentence a person never sees but a program reading the inbox
  would), and a run of variation selectors is cut to its first
  (`SELECTOR_RUN`; one is what an emoji or a Japanese name variant
  needs, a run is hidden data). The cost: the flags of England, Scotland
  and Wales arrive as a plain black flag. The email puts the sender's name and address
  first, above a `----- Message -----` line, so nothing typed into the
  message can pose as them; at most 50 messages a UTC day are sent
  (`DAILY_CAP`, counted by the `SendCounter` Durable Object at the bottom
  of the Worker file, bound as `SENDS`; it takes one call at a time, so
  messages that arrive together are each counted, which the earlier KV
  counter missed; with no binding, or if it can't be reached, it sends
  anyway; a send that fails hands its place back, `giveBack`, so a mail
  hiccup can't use up the day, 25 Nov 2026). Changing the Worker's code means uploading it with the same
  bindings (`EMAIL`, `TO`, `TURNSTILE_SECRET`, `SENDS`); the class needed
  a one-time "new class" migration, already done.
  Workers Logs are on for the Worker (free tier); each refusal logs a
  short reason only, never what was sent, and a failed send logs only the
  kind of error, since the mail service's own words can name the address
  (2 Dec 2026). Inside another site's frame, `setUpContactForm` swaps the
  form for a link that opens `contact.html` on its own (2 Dec 2026; GitHub
  Pages can't send the header that forbids framing). The logs keep request details,
  visitor IPs included, inside Kelbo's Cloudflare account; Claude never
  queries them.
- **Update emails** (Kelbo, 13 Dec 2026): the "Get update emails" box on
  the home and Games pages (since 22 Dec 2026, with a quiet button) and
  every game page (`game.html`, so the `game-<slug>.html` copies too;
  `setUpUpdatesForm` in `main.js`) posts `kind=updates` and an email to the
  contact-form Worker, with the same Turnstile pass and `botcheck` trap.
  The Worker (`askToConfirm`) emails a confirm link through **Resend**
  (from `updates@longlight.games`; the domain is verified in Kelbo's
  Resend account, free plan). The link is signed (HMAC with
  `SIGNUP_SECRET`) and lasts 7 days, so nothing is stored before it's
  confirmed. Opening it shows a page with a "Yes, send me updates" button
  (a GET never signs anyone up, so mail scanners can't); the button's POST
  (`confirmUpdates`) adds the address to the Resend segment
  `UPDATES_SEGMENT` (or switches an existing contact back on). At most 40
  confirm emails a UTC day, at most two of them to one address
  (kept as a day's fingerprint, never the address), counted apart from the contact form
  (`SENDS` counter named `updates`). Answers never say whether an address
  was already on the list. Worker settings: `RESEND_KEY` (secret, a Resend
  full-access key, pasted by Kelbo), `SIGNUP_SECRET` (secret, random),
  `UPDATES_SEGMENT` (secret, the segment id; Resend segment "Game updates").
  The key is saved as `resend_key` in small letters; the Worker reads either
  spelling; with any missing, the box
  answers "not open yet". `UPDATES_LIVE` in `main.js` shows the box (true since 13 Dec 2026,
  after Kelbo's test sign-up worked; false hides it, `?updates=test` still
  shows it). Turnstile's script loads
  only when someone touches the box. Kelbo sends the release emails himself
  as Resend broadcasts to that segment (each carries Resend's unsubscribe
  link); sending one for him needs his yes each time. `privacy.html`
  (#updates) says what's kept. Tests: `node --test
  .github/scripts/updates-worker.test.mjs` (run by the Site check).
- **Cloudflare zone rules** (set in the dashboard, free plan, not in the
  repo): a WAF custom rule blocks probes for secret files and admin pages
  (`.env`, `.git`, `wp-login`, `wp-admin`, `phpmyadmin`...); Bot Fight Mode
  is on; a redirect sends the bare `assets.longlight.games/` to the main
  site; the free plan's one rate-limit rule caps
  `contact.longlight.games` at 5 requests per 10 s per visitor (blocked
  for 10 s); a cache rule keeps `/scrapline/voice/` files 1 month at the edge
  and 1 day in browsers (1 day because a redone voice line keeps its file
  name). They only reach the proxied subdomains (assets, contact); the main
  site is served by GitHub Pages directly.
- **Cloudflare Web Analytics** (Kelbo said yes, Nov 2026): every page ends
  with Cloudflare's `beacon.min.js` script and the site's public token
  (`data-cf-beacon`). It counts visits, pages, countries, devices,
  referrers and load speed, with no cookies; see Cloudflare's dashboard,
  Analytics & Logs, Web Analytics. Ad blockers hide some visits, so the
  counts run low. A new page needs the same line before `</body>`. The
  token is meant to be public (it only sends counts), so it is the one
  Cloudflare value allowed in the repo. `sw.js` ignores the beacon because
  it is on another origin.
- **Security tag** (Nov 2026): every page's `<head>` has a
  `Content-Security-Policy` meta tag (and a referrer one) right after the
  viewport line. It lists the only places the browser may load scripts
  (the site, Cloudflare's analytics beacon and Turnstile), data (the
  contact Worker, the analytics endpoint, PostHog's US ingest address
  for `analytics.js`, and the weather, aurora, ISS and
  exchange-rate APIs `main.js` reads) and frames (Turnstile; `game.html`
  also lists `https://*.longlight.games`, or "Play here" can't show the
  game). A new page
  copies the tag; a new outside service must be added to it, or the
  browser blocks it (the console says "Content Security Policy"). GitHub
  Pages can't send real security headers, so this tag is the next best.
  Inline scripts (Nov 2026): the tag no longer allows any inline script.
  It lists a fingerprint (`'sha256-...'`) for each script written into a
  page: the theme setter (the home page has its own version), the 404
  page's address fixer and the game page's cover hop. Editing one of
  those `<script>` blocks, or adding a new one, changes its fingerprint:
  run `node .github/scripts/csp-hashes.mjs`, which rewrites the list in
  every page. The Site check fails and names the missing fingerprint if
  they disagree. Never add inline `onclick=` style handlers; they would
  be blocked.
- **Security contact file** (Nov 2026): `.well-known/security.txt` tells
  someone who finds a security problem to use the contact form (no email
  address in it). Its `Expires` date must be renewed about once a year;
  the Site check warns 45 days ahead and fails once it has passed. The
  deploy passes `include-hidden-files: true` so the dot-folder is
  published.
- **Contact form spam guard** (Nov 2026): Cloudflare Turnstile, the free
  "I'm human" check, sits above Send on the contact page. Its site key in
  `contact.html` is public by design; the secret is the contact-form
  Worker's `TURNSTILE_SECRET` setting in Cloudflare, never in the repo.
  The Worker refuses a message without a fresh pass, and a Cloudflare
  rate-limit rule on `contact.longlight.games` slows floods. `main.js`
  resets the check after each send.
- **Domain email safety** (Nov 2026, set in Cloudflare DNS, not here): a
  DMARC record tells mail servers to refuse fake mail "from"
  longlight.games (`p=reject`, with SPF ending `-all`, since 2026-11-18;
  before that it only went to spam; the contact form's own mail is signed
  by Cloudflare, so it passes), CAA
  records say which certificate companies may issue for the domain, and
  DNSSEC is switched on (it only takes effect once the registrar has the
  DS record from Cloudflare).
- **Privacy scan** (`check-site.mjs`, section 8): errors on an email
  address with any ending (`EMAIL_OK` allows example.com and GitHub
  no-reply ones; `FILE_END` lets file names like `cover@2x.jpg` through), a phone
  number, a 9+ digit number not inside a URL, id or version, or a
  key-shaped string (`sk-ant-`, `sk-`, `ghp_`, `github_pat_`, `AKIA`,
  `xox`), in every text file (`TEXT_EXT`; pictures, fonts and sounds are
  skipped). In `TRADING_FILES` (`journal.json`, `options.json`) it also
  errors on a dollar amount within 30 characters of a money word
  (`MONEY_WORDS`: made, lost, profit, account, risked...), a count of
  contracts or shares, and "account size/balance"; a bare price level
  ("$230") is allowed. False alarm: reword, or widen the rule there (the
  patterns are in `.github/scripts/privacy-shapes.mjs` since 2 December
  2026, shared with the robots' source filter). The
  human rules it backs up are the "Privacy" section of `CLAUDE.md`.
- **Wider since 20 November 2026** (a stress test planted 129 made-up
  mistakes in a scratch copy; the check caught 44, now 101, with no false
  alarm on 80 past versions of the site). The privacy scan now reads every
  text file in the repo, `.github` and files with no ending included
  (`listAll`, `isText`). It also errors on: an address in disguise
  (the @ or the dots spelled out in brackets, or the @ written as a code), a phone number with any dash or a
  slash, `tel:` and `+1...`, a card number in fours, more key shapes
  (GitHub's other tokens, Stripe, Google, GitLab, a signed token, a private
  key block), a 32-character id that isn't the Web Analytics token
  (`BEACON`), Kelbo's own money or contract count in the first person in
  any page or data file (`MINE`), a `.env` file, and a JPEG that carries
  where it was taken. `form@longlight.games`, the contact Worker's sender,
  and `signin@longlight.games`, the account Worker's, are the two real
  addresses allowed (`EMAIL_OK`).
  Links: single-quoted and unquoted `src`/`href`, `poster`, every `srcset`
  picture, `url()` in stylesheets, the manifest's icons and every sitemap
  entry must exist; a link that starts with "/" or `javascript:` is an
  error, plain `http://` a warning; a new page missing from `sw.js` `CORE`
  is a warning. Page basics (section 7b): a title, one `og:image` across
  the site and its file, a `longlight.games` canonical, alt text (warning),
  no `onclick="..."` in a page, and no outside script, frame or form the
  security tag doesn't list. `robots.txt` may not shut out the whole site,
  and no script may call `localStorage.clear()`. Workflows: no
  `permissions: write-all`, no `pull_request_target`, the robot key never
  in `deploy.yml` or `site-check.yml`, and every job that uses it has
  `environment: robots`. Security tag: no `'unsafe-eval'`, scripts only
  from `SCRIPT_HOSTS`, no `*` or bare scheme, and every page's tag the same
  as the home page's (`game.html` adds its one frame line).
  What it still can't see: a name, a street address in words, a broker's
  name, a story. Reading the diff stays the real check.
- `README.md` is Kelbo's plain-English editing guide. Keep it up to date
  when how things work changes.
