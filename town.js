"use strict";
/* The town on the home page's horizon (Kelbo, 22 Dec 2026).
   - The big elevator has the featured game's name painted on it.
   - Every other game on the Games page is a landmark you can tap to play,
     with its name under it. The list and its order come from projects.json.
   - The station is a departures board: today's daily challenges.
   - Each badge earned on this phone builds one more house.
   Only the home page loads this file. It uses helpers from main.js, which
   calls setUpTown once the games have loaded. See .github/NOTES.md, "The town". */

// The drawings, in a 60 x 60 box with the ground at the bottom. Plain
// paths are the dark silhouette. class="c" is painted in the game's own
// colour, "w" is a window (dark by day, lit after dark), "g" a light that
// only shows after dark, "s" a line in the silhouette colour.
const LANDMARKS = {
  // The flare stack, burning
  "flare-stack": `<path d="M27 60L29 24H33L35 60Z"/><path d="M8 60V44H22V60ZM42 60V50H56V60Z"/>
    <path class="s" d="M31 40L12 60M31 40L50 60"/><path class="c" d="M31 24C22 20 25 11 31 2C32 9 39 12 36 20C35 23 33 24 31 24Z"/>
    <path class="w" d="M11 48H15V52H11Z"/>`,
  // The engine shop: a quonset with its door up and an engine on the hoist
  "prairie-engine-works": `<path d="M1 60V40C1 14 59 14 59 40V60Z"/><path d="M46 28V12H50V30Z"/>
    <path class="c" d="M12 60V38H48V60Z"/><path d="M29 38H31V44H29ZM21 44H39L42 48V55H37V58H23V55H18V48Z"/>
    <path class="c" d="M22 24H38V30H22Z"/>`,
  // The courthouse: steps, columns, a pediment and a dome
  "on-the-record": `<path d="M2 60V56H58V60ZM5 56V53H55V56ZM5 30L30 19L55 30V34H5Z"/>
    <path d="M20 21C20 8 40 8 40 21ZM29 3H31V12H29Z"/><path class="c" d="M31 3H39V8H31Z"/>
    <path class="w" d="M9 34H51V53H9Z"/>
    <path d="M9 34H14V53H9ZM18.2 34H23.2V53H18.2ZM27.4 34H32.4V53H27.4ZM36.6 34H41.6V53H36.6ZM46 34H51V53H46Z"/>`,
  // The pawn shop and its three balls
  "lombard": `<path d="M4 60V20H42V60ZM2 17H44V21H2Z"/><path d="M42 23H57V25H42Z"/>
    <path class="c" d="M45 30a3.6 3.6 0 1 1 7.2 0a3.6 3.6 0 1 1 -7.2 0M50 37a3.6 3.6 0 1 1 7.2 0a3.6 3.6 0 1 1 -7.2 0M41.6 37a3.6 3.6 0 1 1 7.2 0a3.6 3.6 0 1 1 -7.2 0"/>
    <path class="c" d="M7 37L9 32H37L39 37Z"/><path class="w" d="M9 40H25V54H9ZM29 40H37V60H29ZM10 24H16V29H10ZM20 24H26V29H20ZM30 24H36V29H30Z"/>`,
  // The ground: a stand and two floodlight towers
  "season-ticket": `<path d="M5 60L6.5 18H9.5L11 60ZM49 60L50.5 18H53.5L55 60Z"/><path d="M0 6H16V18H0ZM44 6H60V18H44Z"/>
    <path class="g" d="M2 8H14V16H2ZM46 8H58V16H46Z"/><path d="M12 60V44L16 34H44L48 44V60Z"/>
    <path class="c" d="M14 31H46V36H14Z"/><path class="w" d="M16 41H44V44H16ZM15 47H45V50H15Z"/>`,
  // The robot arena: a hall with a saw blade for a sign
  "scrapline": `<path d="M2 60V38L8 32H52L58 38V60Z"/><path d="M28 30H32V36H28Z"/>
    <path class="c" d="M30 2L33.6 6.2L39 4.6L39.4 10.2L44.6 12.4L41.6 17L44.6 21.6L39.4 23.8L39 29.4L33.6 27.8L30 32L26.4 27.8L21 29.4L20.6 23.8L15.4 21.6L18.4 17L15.4 12.4L20.6 10.2L21 4.6L26.4 6.2Z"/>
    <path d="M26 17a4 4 0 1 1 8 0a4 4 0 1 1 -8 0"/><path class="c" d="M8 42H52V45H8Z"/><path class="w" d="M23 48H37V60H23ZM9 50H17V55H9ZM43 50H51V55H43Z"/>`,
  // The motel and its roadside sign
  "late-checkout": `<path d="M8 60V26H12V60Z"/><path class="c" d="M1 6H21V28H1Z"/><path d="M4 10H18V13H4ZM4 16H14V18H4Z"/>
    <path class="c" d="M10 2L30 14L23 16L10 9Z"/><path d="M22 60V40H20V36H60V40H58V60Z"/>
    <path class="w" d="M26 44H31V60H26ZM34 45H39V52H34ZM43 44H48V60H43ZM51 45H56V52H51Z"/>`,
  // The trading tower, with an arrow up its side
  "funded": `<path d="M12 60V10H40V60ZM24 2H26V10H24ZM42 60V30H55V60Z"/>
    <path class="w" d="M16 15H20V19H16ZM24 15H28V19H24ZM32 15H36V19H32ZM16 24H20V28H16ZM32 24H36V28H32ZM45 34H48V38H45ZM50 34H53V38H50ZM45 43H48V47H45ZM50 52H53V56H50Z"/>
    <path class="c" d="M15 53L24 41L29 46L35 36L31.5 33.5L40.5 30L40 40L37.5 38L30 52L24.5 47L18.5 56Z"/>`,
  // The rally truck, off the top of a dune
  "bump-stop": `<path d="M0 60C10 58 16 48 26 44C38 47 48 58 60 60Z"/>
    <g transform="translate(30 25) rotate(-14)"><path class="c" d="M-22 6V-3H-7L-3 -13H12L17 -3H23V6Z"/><path class="w" d="M-3 -4L0 -10H10L13 -4Z"/>
    <path d="M-20 7a6.5 6.5 0 1 1 13 0a6.5 6.5 0 1 1 -13 0M8 7a6.5 6.5 0 1 1 13 0a6.5 6.5 0 1 1 -13 0"/></g>`,
  // The Supporter games, ready for when they join the Games page
  // A rocket on its test stand
  "burn-rate": `<path d="M4 60V54H56V60ZM40 54V10H44V54ZM30 18H42V21H30ZM30 38H42V41H30Z"/><path class="c" d="M18 46V16L25 4L32 16V46Z"/><path d="M12 54L18 38V46H32V38L38 54H30L28 48H22L20 54ZM22 20H28V26H22Z"/>`,
  // A tank on a plinth, gun up
  "hull-down": `<path d="M8 60V50H52V60Z"/><path class="c" d="M6 40L12 33H48L55 40L50 48H11ZM18 32L22 22H38L42 32ZM38 24L58 14L59 17L40 28Z"/><path d="M10 42H51L48 49H13Z"/>`,
  // The lab and its dish
  "frontier-lab": `<path d="M4 60V34H38V60ZM42 60L48 28H50L56 60Z"/><path class="c" d="M36 12C38 26 50 32 60 26Z"/><path d="M47 20L55 9L56 10L50 24Z"/><path class="w" d="M8 39H34V43H8ZM8 47H34V51H8Z"/>`,
};
// A game with no drawing of its own yet gets a roadside sign.
const LANDMARK_SIGN = `<path d="M12 60V34H16V60ZM44 60V34H48V60Z"/><path class="c" d="M3 8H57V38H3Z"/>`;

// The elevator, in a 150 x 122 box: the painted front wall, the leg house
// behind it, a lower annex and the dust collector.
const BIG_W = 150;
const BIG_H = 122;
const BIG_MID = 73; // under the leg house's peak
const BIG_WALL = "M3 122V46L20 30H88L104 46V122Z";
const BIG_BACK = "M62 34V7L73 1L84 7V34ZM104 122V58L136 78V48L138 44H143L145 48V122ZM84 13L138 41L137 44L84 16Z";

// Its whole outline, for the shadow and December's lights
const BIG_OUTLINE = [[3, 122], [3, 46], [20, 30], [62, 30], [62, 7], [73, 1], [84, 7], [84, 30], [88, 30], [104, 46], [104, 58], [136, 78], [136, 48], [138, 44], [143, 44], [145, 48], [145, 122]];
// The station, its name board in clay
const STATION = `<path d="M0 36L22 18L46 36L44 39L22 22L2 39Z"/><path d="M4 36L22 22L41 36V60H4Z"/><path d="M29 12H34V24H29Z"/>
  <path d="M40 38H60V41H40ZM55 41H57V60H55ZM40 57H60V60H40Z"/><path class="c" d="M9 33H36V40H9Z"/><path class="w" d="M8 45H15V53H8ZM19 44H26V60H19ZM30 45H37V53H30Z"/>`;
const STATION_OUTLINE = [[4, 60], [4, 36], [0, 36], [22, 18], [29, 23], [29, 12], [34, 12], [34, 27], [46, 36], [60, 38], [60, 60]];

// The name in big letters: split into the lines that let it fill the wall.
function paintName(title) {
  const words = title.toUpperCase().split(/\s+/);
  let best = null;
  for (let cut = 0; cut < 1 << (words.length - 1); cut++) {
    const lines = [words[0]];
    words.slice(1).forEach((w, i) => { if (cut & (1 << i)) lines.push(w); else lines[lines.length - 1] += " " + w; });
    const size = Math.min(91 / Math.max(...lines.map(wallWidth)), 80 / (lines.length * 0.8));
    if (!best || size > best.size) best = { lines, size };
  }
  const step = best.size * 0.8;
  const top = 80 - (step * best.lines.length) / 2;
  return best.lines.map((line, i) => {
    const text = svgNode("text", { x: 53.5, y: (top + step * (i + 0.93)).toFixed(1), "font-size": best.size.toFixed(1), "text-anchor": "middle" });
    text.textContent = line;
    return text;
  });
}

function drawing(cls, box, inside) {
  const svg = svgNode("svg", { class: cls, viewBox: box, "aria-hidden": "true" });
  svg.innerHTML = inside; // only ever the drawings in this file
  return svg;
}

function townLink(game, cls) {
  const link = el("a", "town__game " + cls);
  dressGame(link, game);
  link.href = game.link;
  link.draggable = false;
  link.dataset.title = game.title; // for the "Continue?" card (rememberPlays)
  link.dataset.image = game.image || "";
  link.setAttribute("aria-label", "Play " + game.title);
  return link;
}

// Houses. What each badge builds, in order: 0 a house, 1 a bungalow, 2 a
// tall house, 3 the church, 4 the water tower. The first ten stand in the
// back row, the rest in front of them.
const HOMES = [0, 1, 2, 0, 3, 1, 0, 4, 2, 1, 0, 1, 2, 0, 1, 0, 2, 1, 0];
const HOMES_BACK = 10;
const HOME_ART = [
  `<path d="M2 24V12L11 4L20 12V24Z"/><path class="w" d="M5 14H9V18H5ZM13 14H17V18H13Z"/>`,
  `<path d="M0 24V14L4 8H20L24 14V24Z"/><path d="M17 4H20V10H17Z"/><path class="w" d="M4 16H8V20H4ZM15 16H19V20H15Z"/>`,
  `<path d="M4 24V6L10 1L16 6V24Z"/><path class="w" d="M8 8H12V12H8ZM8 16H12V20H8Z"/>`,
  `<path d="M2 24V14L10 8V4L12 -6L14 4V8L22 14V24Z"/><path class="w" d="M10 14H14V20H10Z"/>`,
  `<path d="M6 24L8 8H10L9 24ZM18 24L16 8H14L15 24ZM5 -4L12 -8L19 -4V8H5Z"/><path class="w" d="M9 -1H15V3H9Z"/>`,
];
const EMPTY_LOT = `<path d="M3 23H21V24H3ZM11 17H12V24H11ZM9 15H15V19H9Z"/>`; // staked out, waiting for a badge

// Your town: built when the page opens, and again when a badge is earned
// (showBadges in main.js).
function buildHomes() {
  const town = document.querySelector("[data-homes]");
  if (!town) return;
  const earned = readJSON(BADGES_KEY) || {};
  const n = BADGES.filter((b) => earned[b.id]).length;
  town.setAttribute("aria-label", `Your town: ${n} of ${BADGES.length} badges`);
  town.firstChild.replaceChildren(...BADGES.map((b, i) => {
    const front = i >= HOMES_BACK;
    const home = drawing("town__home", "0 -8 24 32", i < n ? HOME_ART[HOMES[i % HOMES.length]] : EMPTY_LOT);
    if (front) home.classList.add("town__home--front");
    if (i >= n) home.classList.add("town__home--lot");
    home.style.left = `${front ? 9 + (i - HOMES_BACK) * 10.2 : 4 + i * 10.2}%`;
    return home;
  }));
}

function setUpTown(projects) {
  const scene = document.querySelector(".hero--home [data-horizon]");
  const top = featuredGame(projects);
  if (!scene || !scene.elevator || !top) return;
  const games = projects.filter((p) => isGame(p) && p.link && p !== top);
  const town = el("div", "town");

  // The elevator. Only its painted wall is the link; a tap on the dark
  // part still tells you about its shadow (setUpSkyTaps in main.js), and
  // its top window still hides the Home Base secret.
  const big = el("div", "town__big");
  const art = svgNode("svg", { viewBox: `0 0 ${BIG_W} ${BIG_H}`, "aria-hidden": "true" });
  const attic = svgNode("path", { class: "w", d: "M70 11H76V18H70Z" });
  art.append(
    svgNode("path", { d: BIG_BACK }),
    svgNode("path", { class: "c", d: BIG_WALL }),
    attic,
    svgNode("path", { class: "w", d: "M116 88H122V94H116Z" }),
    ...paintName(top.title),
    rooflineLights(BIG_OUTLINE, 112)
  );
  const wall = townLink(top, "town__wall");
  big.style.setProperty("--stripe", wall.style.getPropertyValue("--stripe"));
  big.append(art, wall);

  const homes = el("button", "town__homes");
  homes.type = "button";
  homes.dataset.homes = "";
  homes.dataset.dialogOpen = "badges";
  homes.append(el("span", "town__lots"), el("span", "town__name", "Your town"));

  // The station, with the little flag at the end of its platform (the
  // hidden maple leaf, setUpSkyTaps): beside the button, not in it
  const stop = el("div", "town__stop");
  const station = el("button", "town__mark");
  station.type = "button";
  station.dataset.dialogOpen = "departures";
  station.setAttribute("aria-label", "The station: today's daily challenges");
  const depot = drawing("town__art", "0 0 60 60", STATION);
  station.append(depot, el("span", "town__name", "Dailies"));
  const flag = drawing("town__flag", "0 0 9 22", `<path d="M0 0H1V22H0Z"/><path class="depot__cloth" d="M1 0H9L8 2.6L9 5.2H1Z"/>`);
  stop.append(station, flag);

  // Phones have two rows, computers one (style.css)
  const far = el("div", "town__row town__row--far");
  const near = el("div", "town__row town__row--near");
  far.append(big);
  near.append(stop);
  const split = Math.min(3, Math.floor(games.length / 2));
  games.forEach((game, i) => {
    const mark = townLink(game, "town__mark");
    mark.append(drawing("town__art", "0 0 60 60", LANDMARKS[projectSlug(game.title)] || LANDMARK_SIGN), el("span", "town__name", game.title));
    (i < split ? far : near).append(mark);
  });
  town.append(far, homes, near);

  // The town takes over from the small elevator and depot
  scene.elevator.remove();
  scene.depot.remove();
  scene.elevator = art;
  scene.homeLight = attic;
  scene.depot = depot;
  scene.flag = flag.querySelector(".depot__cloth");
  scene.tall = { outline: BIG_OUTLINE, w: BIG_W, h: BIG_H, mid: BIG_MID };
  scene.low = { outline: STATION_OUTLINE, w: 60, h: 60, mid: 22 };
  scene.land = null; // measure the shadow again
  scene.append(town);

  // The sky is hidden from screen readers. The town's links and buttons
  // aren't, so everything else in the scene is hidden one piece at a time.
  const hush = () => { for (const node of scene.children) if (node !== town) node.setAttribute("aria-hidden", "true"); };
  hush();
  new MutationObserver(hush).observe(scene, { childList: true });
  scene.removeAttribute("aria-hidden");

  // A swipe or a hold that ends on a building isn't a tap on it
  town.addEventListener("click", (e) => {
    if (performance.now() - lastSkyDrag < 400) {
      e.preventDefault();
      e.stopPropagation();
    }
  }, true);

  // Today's departures, one line for each daily
  document.querySelector("[data-board-list]").replaceChildren(...[top, ...games].filter((g) => g.daily).map((game) => {
    const row = el("li");
    const link = townLink(game, "board__row");
    link.removeAttribute("aria-label");
    link.append(
      el("strong", "board__daily", game.daily.name),
      el("span", "board__game", game.title),
      el("span", "board__status", game.daily.opens ? "Opens " + game.daily.opens : "Now boarding")
    );
    row.append(link);
    return row;
  }));
  buildHomes();
  setUpDialogs(town);
}
