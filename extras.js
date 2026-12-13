// =====================================================================
// EXTRAS
// ---------------------------------------------------------------------
// The parts of the site nobody needs in the first second, split out of
// main.js so phones have less to read before the page works (Kelbo,
// 13 Dec 2026): the ISS orbit maths, the critters crossing the sky,
// Blueprint mode on the home page and the crash-test 404.
//
// main.js loads this file by itself (loadExtras), right after the page
// is set up, and only then calls the functions in here. It is a plain
// script like main.js, so both share the same names: this file can use
// main.js's helpers (el, sunAltitude, readJSON...) and main.js can call
// setUpCritters and the rest once loadExtras says it's ready.
// Don't add a <script> tag for it to any page.
// =====================================================================

// ---------------------------------------------------------------------
// The ISS orbit maths (SGP4), used by the ISS dot in the sky
// (moved from main.js, 13 Dec 2026)
// ---------------------------------------------------------------------
// The Earth, as SGP4 measures it (the WGS-72 model the elements are made for)
const SGP_RE = 6378.135; // km
const SGP_XKE = 60 / Math.sqrt((SGP_RE ** 3) / 398600.8); // sqrt(GM) in Earth radii per minute
const SGP_J2 = 0.001082616, SGP_J3 = -0.00000253881, SGP_J4 = -0.00000165597;

// Gets the orbit ready from CelesTrak's numbers (degrees, revolutions a
// day). Returns null if they look wrong. The steps and names follow the
// standard published SGP4 (Vallado, "Revisiting Spacetrack Report #3").
function sgp4Init(e) {
  const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : NaN);
  const epoch = Date.parse(String(e.EPOCH || "") + (/[zZ+]/.test(String(e.EPOCH).slice(10)) ? "" : "Z"));
  const ecco = num(e.ECCENTRICITY), inclo = num(e.INCLINATION) * D2R, nodeo = num(e.RA_OF_ASC_NODE) * D2R;
  const argpo = num(e.ARG_OF_PERICENTER) * D2R, mo = num(e.MEAN_ANOMALY) * D2R;
  const noKozai = (num(e.MEAN_MOTION) * 2 * Math.PI) / 1440; // radians a minute
  const bstar = num(e.BSTAR);
  if (![epoch, ecco, inclo, nodeo, argpo, mo, noKozai, bstar].every(Number.isFinite) || ecco >= 1 || noKozai <= 0) return null;
  if ((2 * Math.PI) / noKozai >= 225) return null; // a deep-space orbit: not the station

  const x2o3 = 2 / 3;
  const eccsq = ecco * ecco, omeosq = 1 - eccsq, rteosq = Math.sqrt(omeosq);
  const cosio = Math.cos(inclo), cosio2 = cosio * cosio, sinio = Math.sin(inclo);
  // The mean motion the elements give is "Kozai"; SGP4 wants it "Brouwer".
  const ak = (SGP_XKE / noKozai) ** x2o3;
  const d1 = (0.75 * SGP_J2 * (3 * cosio2 - 1)) / (rteosq * omeosq);
  let del = d1 / (ak * ak);
  const adel = ak * (1 - del * del - del * (1 / 3 + (134 * del * del) / 81));
  del = d1 / (adel * adel);
  const no = noKozai / (1 + del);
  const ao = (SGP_XKE / no) ** x2o3;
  const po = ao * omeosq, posq = po * po, rp = ao * (1 - ecco);
  const con42 = 1 - 5 * cosio2, con41 = -con42 - 2 * cosio2;

  // Drag: how thick the air is at the orbit's lowest point
  const isimp = rp < 220 / SGP_RE + 1; // very low orbits use a simpler drag model
  let sfour = 78 / SGP_RE + 1, qzms24 = ((120 - 78) / SGP_RE) ** 4;
  const perige = (rp - 1) * SGP_RE;
  if (perige < 156) {
    sfour = perige < 98 ? 20 : perige - 78;
    qzms24 = ((120 - sfour) / SGP_RE) ** 4;
    sfour = sfour / SGP_RE + 1;
  }
  const pinvsq = 1 / posq, tsi = 1 / (ao - sfour);
  const eta = ao * ecco * tsi, etasq = eta * eta, eeta = ecco * eta;
  const psisq = Math.abs(1 - etasq);
  const coef = qzms24 * tsi ** 4, coef1 = coef / psisq ** 3.5;
  const cc2 = coef1 * no * (ao * (1 + 1.5 * etasq + eeta * (4 + etasq))
    + ((0.375 * SGP_J2 * tsi) / psisq) * con41 * (8 + 3 * etasq * (8 + etasq)));
  const cc1 = bstar * cc2;
  const j3oj2 = SGP_J3 / SGP_J2;
  const cc3 = ecco > 1e-4 ? (-2 * coef * tsi * j3oj2 * no * sinio) / ecco : 0;
  const x1mth2 = 1 - cosio2;
  const cc4 = 2 * no * coef1 * ao * omeosq * (eta * (2 + 0.5 * etasq) + ecco * (0.5 + 2 * etasq)
    - ((SGP_J2 * tsi) / (ao * psisq)) * (-3 * con41 * (1 - 2 * eeta + etasq * (1.5 - 0.5 * eeta))
    + 0.75 * x1mth2 * (2 * etasq - eeta * (1 + etasq)) * Math.cos(2 * argpo)));
  const cc5 = 2 * coef1 * ao * omeosq * (1 + 2.75 * (etasq + eeta) + eeta * etasq);
  const cosio4 = cosio2 * cosio2;
  const temp1 = 1.5 * SGP_J2 * pinvsq * no, temp2 = 0.5 * temp1 * SGP_J2 * pinvsq;
  const temp3 = -0.46875 * SGP_J4 * pinvsq * pinvsq * no;
  // How fast the orbit turns: the mean anomaly, the low point and the node
  const mdot = no + 0.5 * temp1 * rteosq * con41 + 0.0625 * temp2 * rteosq * (13 - 78 * cosio2 + 137 * cosio4);
  const argpdot = -0.5 * temp1 * con42 + 0.0625 * temp2 * (7 - 114 * cosio2 + 395 * cosio4) + temp3 * (3 - 36 * cosio2 + 49 * cosio4);
  const xhdot1 = -temp1 * cosio;
  const nodedot = xhdot1 + (0.5 * temp2 * (4 - 19 * cosio2) + 2 * temp3 * (3 - 7 * cosio2)) * cosio;
  const rec = {
    epoch, ecco, inclo, nodeo, argpo, mo, no, bstar, isimp, eta, con41, x1mth2,
    mdot, argpdot, nodedot, cc1, cc4, cc5,
    omgcof: bstar * cc3 * Math.cos(argpo),
    xmcof: ecco > 1e-4 ? (-x2o3 * coef * bstar) / eeta : 0,
    nodecf: 3.5 * omeosq * xhdot1 * cc1,
    t2cof: 1.5 * cc1,
    xlcof: (-0.25 * j3oj2 * sinio * (3 + 5 * cosio)) / (Math.abs(cosio + 1) > 1.5e-12 ? 1 + cosio : 1.5e-12),
    aycof: -0.5 * j3oj2 * sinio,
    delmo: (1 + eta * Math.cos(mo)) ** 3,
    sinmao: Math.sin(mo),
    x7thm1: 7 * cosio2 - 1,
    d2: 0, d3: 0, d4: 0, t3cof: 0, t4cof: 0, t5cof: 0,
  };
  if (!isimp) {
    const cc1sq = cc1 * cc1;
    rec.d2 = 4 * ao * tsi * cc1sq;
    const temp = (rec.d2 * tsi * cc1) / 3;
    rec.d3 = (17 * ao + sfour) * temp;
    rec.d4 = 0.5 * temp * ao * tsi * (221 * ao + 31 * sfour) * cc1;
    rec.t3cof = rec.d2 + 2 * cc1sq;
    rec.t4cof = 0.25 * (3 * rec.d3 + cc1 * (12 * rec.d2 + 10 * cc1sq));
    rec.t5cof = 0.2 * (3 * rec.d4 + 12 * cc1 * rec.d3 + 6 * rec.d2 * rec.d2 + 15 * cc1sq * (2 * rec.d2 + cc1sq));
  }
  return rec;
}

// Where the station is at moment "date": x, y, z in km from the middle of
// the Earth, in the frame SGP4 uses (TEME: z through the North Pole, x
// toward the spring equinox). null if the maths breaks down.
function sgp4At(rec, date) {
  const TAU = 2 * Math.PI;
  const t = (date.getTime() - rec.epoch) / 60000; // minutes since the elements were made
  const xmdf = rec.mo + rec.mdot * t;
  const argpdf = rec.argpo + rec.argpdot * t;
  const nodedf = rec.nodeo + rec.nodedot * t;
  let argpm = argpdf, mm = xmdf;
  const t2 = t * t;
  let nodem = nodedf + rec.nodecf * t2;
  let tempa = 1 - rec.cc1 * t, tempe = rec.bstar * rec.cc4 * t, templ = rec.t2cof * t2;
  if (!rec.isimp) {
    const delomg = rec.omgcof * t;
    const delm = rec.xmcof * ((1 + rec.eta * Math.cos(xmdf)) ** 3 - rec.delmo);
    mm = xmdf + delomg + delm;
    argpm = argpdf - delomg - delm;
    const t3 = t2 * t, t4 = t3 * t;
    tempa -= rec.d2 * t2 + rec.d3 * t3 + rec.d4 * t4;
    tempe += rec.bstar * rec.cc5 * (Math.sin(mm) - rec.sinmao);
    templ += rec.t3cof * t3 + t4 * (rec.t4cof + t * rec.t5cof);
  }
  const am = (SGP_XKE / rec.no) ** (2 / 3) * tempa * tempa;
  const nm = SGP_XKE / am ** 1.5;
  const em = Math.max(1e-6, rec.ecco - tempe);
  if (!(am > 0.95) || em >= 1) return null; // it would have come down by now
  mm += rec.no * templ;
  const xlm = mm + argpm + nodem;
  nodem %= TAU;
  argpm %= TAU;
  mm = (xlm - argpm - nodem) % TAU;

  // Long-period wobbles
  const axnl = em * Math.cos(argpm);
  let temp = 1 / (am * (1 - em * em));
  const aynl = em * Math.sin(argpm) + temp * rec.aycof;
  const xl = mm + argpm + nodem + temp * rec.xlcof * axnl;

  // Kepler's equation, a few rounds of better guesses
  const u = (xl - nodem) % TAU;
  let eo1 = u, tem5 = 1, sineo1 = 0, coseo1 = 1;
  for (let k = 0; k < 10 && Math.abs(tem5) >= 1e-12; k++) {
    sineo1 = Math.sin(eo1);
    coseo1 = Math.cos(eo1);
    tem5 = (u - aynl * coseo1 + axnl * sineo1 - eo1) / (1 - coseo1 * axnl - sineo1 * aynl);
    tem5 = Math.max(-0.95, Math.min(0.95, tem5));
    eo1 += tem5;
  }

  // Short-period wobbles, then the position
  const ecose = axnl * coseo1 + aynl * sineo1;
  const esine = axnl * sineo1 - aynl * coseo1;
  const el2 = axnl * axnl + aynl * aynl;
  const pl = am * (1 - el2);
  if (pl < 0) return null;
  const rl = am * (1 - ecose);
  const betal = Math.sqrt(1 - el2);
  temp = esine / (1 + betal);
  const sinu = (am / rl) * (sineo1 - aynl - axnl * temp);
  const cosu = (am / rl) * (coseo1 - axnl + aynl * temp);
  let su = Math.atan2(sinu, cosu);
  const sin2u = (cosu + cosu) * sinu, cos2u = 1 - 2 * sinu * sinu;
  temp = 1 / pl;
  const temp1 = 0.5 * SGP_J2 * temp, temp2 = temp1 * temp;
  const cosip = Math.cos(rec.inclo), sinip = Math.sin(rec.inclo);
  const mrt = rl * (1 - 1.5 * temp2 * betal * rec.con41) + 0.5 * temp1 * rec.x1mth2 * cos2u;
  su -= 0.25 * temp2 * rec.x7thm1 * sin2u;
  const xnode = nodem + 1.5 * temp2 * cosip * sin2u;
  const xinc = rec.inclo + 1.5 * temp2 * cosip * sinip * cos2u;
  if (mrt < 1) return null; // underground: the elements are no good
  const sinsu = Math.sin(su), cossu = Math.cos(su);
  const snod = Math.sin(xnode), cnod = Math.cos(xnode);
  const sini = Math.sin(xinc), cosi = Math.cos(xinc);
  const r = mrt * SGP_RE;
  return [
    r * (-snod * cosi * sinsu + cnod * cossu),
    r * (cnod * cosi * sinsu + snod * cossu),
    r * (sini * sinsu),
  ];
}

// ---------------------------------------------------------------------
// Critters: birds, balloons and the rest crossing the sky
// (moved from main.js, 13 Dec 2026)
// ---------------------------------------------------------------------
function setUpCritters(scene, timeNow) {
  if (REDUCE_MOTION) return;
  const box = el("div", "horizon__critters");
  // In front of the sun, moon and clouds (they're all much closer), but
  // behind the horizon line and the ground
  (scene.querySelector(".horizon__moon") || scene.optics || scene.querySelector(".horizon__stars")).after(box);

  // One V of geese across the sky. The V points the way they're flying.
  function flock() {
    const w = box.clientWidth, h = box.clientHeight;
    if (!w || !h) return;
    const small = h < 140;
    const birds = 5 + Math.floor(Math.random() * 8);
    const gap = small ? 7 : 10;
    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("class", "geese");
    const span = Math.ceil(birds / 2) * gap + 10;
    svg.setAttribute("viewBox", `${-span} ${-span * 0.7} ${span + 8} ${span * 1.4}`);
    svg.style.width = `${span + 8}px`;
    for (let i = 0; i < birds; i++) {
      // Leader at the point, the rest alternating down the two arms
      const rank = Math.ceil(i / 2);
      const side = i % 2 ? 1 : -1;
      const g = document.createElementNS(svgNS, "g");
      g.setAttribute("transform", `translate(${-rank * gap} ${side * rank * gap * 0.6})`);
      const bird = document.createElementNS(svgNS, "path"); // two wings, flapping (style.css)
      bird.setAttribute("d", "M-4 -1.6Q-2 -1.2 0 0Q2 -1.2 4 -1.6");
      bird.style.animationDelay = `${(-Math.random()).toFixed(2)}s`;
      g.append(bird);
      svg.append(g);
    }
    const left = Math.random() < 0.5; // flying toward the left, or the right
    if (left) svg.style.transform = "scaleX(-1)";
    const y = h * (0.12 + Math.random() * 0.4);
    svg.style.top = `${y}px`;
    box.append(svg);
    const across = w + span * 2;
    const dur = (small ? 9000 : 14000) + Math.random() * 6000;
    const dir = left ? -1 : 1;
    const x0 = left ? w + span : -span - 8;
    svg.animate(
      [
        { translate: `${x0}px 0` },
        { translate: `${x0 + dir * across * 0.5}px ${-6 - Math.random() * 10}px` },
        { translate: `${x0 + dir * across}px ${-4}px` },
      ],
      { duration: dur, easing: "linear" }
    ).onfinish = () => svg.remove();
  }

  // Fireflies are made once and kept while it's their time
  let flies = null;
  function fireflies(on) {
    if (on && !flies) {
      flies = Array.from({ length: 12 }, () => {
        const f = el("i", "firefly");
        f.style.left = `${(3 + Math.random() * 94).toFixed(1)}%`;
        f.style.top = `${(72 + Math.random() * 24).toFixed(1)}%`;
        f.style.animationDuration = `${(2.5 + Math.random() * 3).toFixed(2)}s, ${(6 + Math.random() * 6).toFixed(2)}s`;
        f.style.animationDelay = `${(-Math.random() * 6).toFixed(2)}s, ${(-Math.random() * 6).toFixed(2)}s`;
        return f;
      });
      box.append(...flies);
    } else if (!on && flies) {
      flies.forEach((f) => f.remove());
      flies = null;
    }
  }

  // One autumn leaf tumbling across on the wind, low in the sky, bobbing
  // and flipping over as it goes.
  function leaf(wind, dir) {
    const w = box.clientWidth, h = box.clientHeight;
    if (!w || !h) return;
    const small = h < 140;
    const node = el("i", ["leaf", "leaf leaf--gold", "leaf leaf--rust"][Math.floor(Math.random() * 3)]);
    box.append(node);
    const size = (small ? 0.75 : 1) * (0.8 + Math.random() * 0.5);
    const dur = (small ? 0.8 : 1) * (15000 / (1 + wind / 10)) * (0.8 + Math.random() * 0.4); // ~8 s on a light breeze
    const y0 = h * (0.3 + Math.random() * 0.55);
    const x0 = dir > 0 ? -14 : w + 14;
    const spin = (1.5 + Math.random() * 3) * 360 * dir;
    const bob = (small ? 4 : 7) + Math.random() * 12;
    const drop = (Math.random() - 0.3) * h * 0.3; // mostly sinking, now and then lifted
    const waves = 1.5 + Math.random() * 2;
    const frames = [];
    for (let i = 0; i <= 16; i++) {
      const p = i / 16;
      const x = x0 + (w + 28) * dir * p;
      const y = y0 + drop * p + Math.sin(p * waves * 2 * Math.PI) * bob;
      frames.push({ transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${(spin * p).toFixed(0)}deg) scale(${size.toFixed(2)}, ${(size * Math.cos(p * 14)).toFixed(2)})` });
    }
    node.animate(frames, { duration: dur, easing: "linear" }).onfinish = () => node.remove();
  }

  // A jet crossing high up. Its contrail is a row of short dashes, each
  // appearing as the jet passes and fading (and spreading) over
  // contrailLinger(), so the trail is short on a warm, dry day and
  // stretches right across the sky on a cold, damp one. It flies in its
  // own layer (.horizon__jetway), which reaches a little above the sky
  // into the gap under the page's words, so it has room to pass over the
  // sun. Each flight picks a height and a gentle climb or descent, and
  // keeps the trail clear of the sun and the moon (Kelbo, 8 Dec 2026).
  let jetFlying = false;
  function jetway() {
    if (!scene.jetway) {
      scene.jetway = el("div", "horizon__jetway");
      box.before(scene.jetway);
    }
    return scene.jetway;
  }
  // The sun's and moon's discs, in the jetway's own pixels, a little
  // larger than drawn so the trail keeps clear of the bright edge
  function jetAvoid(way) {
    const at = way.getBoundingClientRect();
    const out = [];
    for (const sel of [".horizon__sun", ".horizon__moon"]) {
      const node = scene.querySelector(sel);
      if (!node) continue;
      const r = node.getBoundingClientRect();
      const css = getComputedStyle(node);
      if (!r.width || css.display === "none" || css.visibility === "hidden" || parseFloat(css.opacity) < 0.1) continue;
      const pad = 4 + r.width * 0.04;
      out.push({ l: r.left - at.left - pad, r: r.right - at.left + pad, t: r.top - at.top - pad, b: r.bottom - at.top + pad });
    }
    return out;
  }
  function jet() {
    const way = jetway();
    const w = way.clientWidth, h = way.clientHeight;
    if (!w || !h) return;
    const len = w + 80;
    const mid = len / 2 - 40; // the path turns about its middle
    const avoid = jetAvoid(way);
    // Up to 40 tries at a height (from just inside the top to a little
    // over halfway down) and a heading (up to 9 degrees either way); the
    // first whose straight line misses every disc wins. If none does,
    // there's no jet this time.
    let top = -1, deg = 0;
    for (let i = 0; i < 40 && top < 0; i++) {
      const y = 7 + Math.random() * (h * 0.55 - 7);
      const d = (Math.random() - 0.5) * 18;
      const k = Math.tan((d * Math.PI) / 180);
      const lineY = (x) => y + k * (x - mid);
      const clear = avoid.every((a) => {
        const y1 = lineY(a.l), y2 = lineY(a.r);
        return Math.max(y1, y2) < a.t || Math.min(y1, y2) > a.b;
      });
      // the whole visible stretch stays inside the layer
      if (clear && Math.min(lineY(0), lineY(w)) > 4 && Math.max(lineY(0), lineY(w)) < h - 4) { top = y; deg = d; }
    }
    if (top < 0) return;
    jetFlying = true;
    const left = Math.random() < 0.5; // flying toward the left, or the right
    const path = el("div", "jet-path"); // turned to the jet's heading, and flipped when it flies left
    path.style.top = `${top.toFixed(0)}px`;
    path.style.width = `${len}px`;
    path.style.transform = `rotate(${deg.toFixed(1)}deg)${left ? " scaleX(-1)" : ""}`;
    const dur = 10000 + w * 8 + Math.random() * 6000; // about 13 s across a phone, 20 s across a laptop
    const linger = contrailLinger();
    const step = 8; // px between dashes (each is twice as long, so they overlap)
    for (let x = 0; x < len; x += step) {
      const dash = el("i", "contrail");
      dash.style.left = `${x - step}px`;
      dash.style.width = `${step * 2}px`;
      path.append(dash);
      dash.animate(
        [{ opacity: 0.85, transform: "scaleY(1)" }, { opacity: 0, transform: `scaleY(${(1 + linger / 8000).toFixed(2)})` }],
        { delay: (dur * (x + step)) / len, duration: linger, easing: "ease-in" }
      );
    }
    const plane = svgNode("svg", { class: "jet", viewBox: "0 0 12 10" });
    plane.append(svgNode("path", { d: "M0 5H12M7.5 5L4.5 0.5M7.5 5L4.5 9.5M1.6 5L0.4 2.8M1.6 5L0.4 7.2" }));
    path.append(plane);
    way.append(path);
    plane.animate([{ translate: "0 0" }, { translate: `${len}px 0` }], { duration: dur, easing: "linear" }).onfinish = () => {
      plane.remove();
      jetFlying = false;
      setTimeout(() => path.remove(), linger + 500); // once the last of the trail has gone
    };
  }

  // A freight train along the rails by the depot: a locomotive and a string
  // of grain cars, a silhouette like the elevator. It runs on the ground
  // strip, so it's added to the scene itself (the critter box only covers
  // the sky).
  let trainRunning = false;
  function train() {
    if (!scene.track || !scene.track.clientWidth) return;
    trainRunning = scene.trainRunning = true;
    const cars = 9 + Math.floor(Math.random() * 6);
    // In a 12-high box: the locomotive (16 long, with a cab), then the cars
    let d = "M0 9V4H3V2H9V4H16V9Z";
    let x = 17;
    for (let i = 0; i < cars; i++) {
      d += `M${x} 9V3.5H${x + 12}V9Z`;
      x += 13;
    }
    // A low frame under the whole train, so the cars and wheels read as one
    // solid line over December's snow strip (no white band through it)
    d += `M0 9.9V8.4H${x - 1}V9.9Z`;
    const wheels = [];
    for (let wx = 3; wx < x; wx += 6.5) wheels.push(svgNode("circle", { cx: wx, cy: 10, r: 1.2 }));
    const len = x;
    const rig = svgNode("svg", { class: "train", viewBox: `0 0 ${len} 12` });
    rig.style.width = `calc(var(--elevator-h) * 0.2 * ${len} / 12)`; // set outright so no browser falls back to a 300px-wide box
    rig.append(svgNode("path", { d }), ...wheels, svgNode("circle", { class: "elevator__light", cx: 0.6, cy: 6, r: 1.1 })); // headlight after dark
    const right = Math.random() < 0.5; // the locomotive is drawn at the left end, so it heads left unless flipped
    const wrap = el("div", "train-path");
    wrap.style.transform = right ? "scaleX(-1)" : "";
    wrap.append(rig);
    scene.track.after(wrap);
    const w = scene.track.clientWidth;
    const own = rig.getBoundingClientRect().width || len;
    // Heading left: from past the right edge to past the left. The wrap is flipped to go right.
    const dur = 16000 + Math.random() * 8000;
    // Tapping the train names it, and earns the Trainspotter badge
    const untap = tappable(rig, "Freight train", `${cars} grain cars rolling through Longlight Station`, 22, () => spot("train"));
    rig.animate([{ translate: `${w}px 0` }, { translate: `${-own}px 0` }], { duration: dur, easing: "linear" }).onfinish = () => {
      wrap.remove();
      untap();
      trainRunning = scene.trainRunning = false;
    };
  }

  // A sky secret: every so often a tiny stock car tears along the prairie
  // just under the horizon, a few seconds from edge to edge. Tapping it
  // in time earns a hidden badge. Preview with ?critter=stockcar.
  let carRunning = false;
  function stockCar() {
    if (!scene.track || !scene.track.clientWidth) return;
    carRunning = true;
    const lane = el("div", "tumble-path");
    // In a 26 x 10 box, nose at the left: body with a spoiler, two wheels,
    // and a clay stripe along the door
    const car = svgNode("svg", { class: "stockcar", viewBox: "0 0 26 10" });
    car.append(
      svgNode("path", { d: "M0 7.6V5.6L4.5 4.7L8.5 2H17L20 4.5L24.6 4.9V2.4H26V7.6Z" }),
      svgNode("rect", { class: "stockcar__stripe", x: 5, y: 5.2, width: 15, height: 1.1 }),
      svgNode("circle", { cx: 6, cy: 7.8, r: 2 }),
      svgNode("circle", { cx: 20, cy: 7.8, r: 2 })
    );
    if (Math.random() < 0.5) lane.style.transform = "scaleX(-1)"; // heads left unless the lane is flipped
    lane.append(car);
    scene.track.after(lane);
    const w = scene.track.clientWidth;
    const own = car.getBoundingClientRect().width || 24;
    const untap = tappable(car, "Stock car", "Flat out down the back stretch. You found a secret", 18, () => spot("car"));
    car.animate([{ translate: `${w}px 0` }, { translate: `${-own}px 0` }], { duration: 3400 + Math.random() * 1200, easing: "linear" }).onfinish = () => {
      lane.remove();
      untap();
      carRunning = false;
    };
  }

  // A hawk riding the wind: it circles (seen from below, so the circle
  // looks flattened), tilting into each turn, while the wind carries it
  // slowly across the sky.
  let hawkFlying = false;
  function hawk(dir) {
    const w = box.clientWidth, h = box.clientHeight;
    if (!w || !h) return;
    hawkFlying = true;
    const small = h < 140;
    const drift = el("div", "hawk-drift");
    drift.style.top = `${(h * (0.15 + Math.random() * 0.3)).toFixed(0)}px`;
    const bird = svgNode("svg", { class: "hawk", viewBox: "-12.5 -4 25 10.5" });
    bird.append(svgNode("path", { d: "M0 -3.5L1.2 -1.8L11.6 -1.6L12 -0.9L11.1 -0.4L11.5 0.2L10.4 0.5L3 1.6L1.4 2.6L2.4 5.2Q0 6.2 -2.4 5.2L-1.4 2.6L-3 1.6L-10.4 0.5L-11.5 0.2L-11.1 -0.4L-12 -0.9L-11.6 -1.6L-1.2 -1.8Z" }));
    drift.append(bird);
    box.append(drift);
    const rx = (small ? 16 : 26) + Math.random() * 14, ry = rx * 0.28;
    const turn = Math.random() < 0.5 ? 1 : -1; // round one way or the other
    const circle = [];
    for (let i = 0; i <= 12; i++) {
      const a = (i / 12) * 2 * Math.PI * turn;
      circle.push({ transform: `translate(${(Math.cos(a) * rx).toFixed(1)}px, ${(Math.sin(a) * ry).toFixed(1)}px) rotate(${(-Math.sin(a) * 14 * turn).toFixed(1)}deg)` });
    }
    bird.animate(circle, { duration: 8000 + Math.random() * 4000, iterations: Infinity });
    const x0 = dir > 0 ? -rx - 24 : w + rx + 24;
    drift.animate(
      [{ translate: `${x0}px 0` }, { translate: `${x0 + dir * (w + 2 * rx + 48)}px ${((Math.random() - 0.5) * 24).toFixed(0)}px` }],
      { duration: 55000 + Math.random() * 25000, easing: "linear" }
    ).onfinish = () => {
      drift.remove();
      hawkFlying = false;
    };
  }

  // A kite on a long string from someone standing on the horizon. It
  // flies downwind of them, swaying (style.css), its tail flicking.
  // Kept up while it's kite weather.
  let kite = null;
  function kiteUp(on) {
    if (on && !kite) {
      const w = box.clientWidth, h = box.clientHeight;
      if (!w || !h) return;
      const small = h < 140;
      const { dir } = breeze();
      const k = small ? 0.65 : 1; // the kite's size
      const rise = h * (small ? 0.55 : 0.62); // how high it flies
      const reach = rise * 0.6; // how far downwind
      // Where the string meets the ground: a few tries, keeping the kite
      // clear of the sun if it can (a clay kite is hard to see on it)
      const sun = scene.querySelector(".horizon__sun");
      const sunSize = sun.offsetWidth;
      const sky = scene.getBoundingClientRect();
      const sunX = (parseFloat(skyVarOf(scene, "--sun-x")) || 0) * (sky.width - sunSize) + sunSize / 2 + sky.left - box.getBoundingClientRect().left;
      const sunY = (1 - (parseFloat(skyVarOf(scene, "--sun-alt")) || 0)) * (h - sunSize / 2) + sunSize / 2;
      let ground = 0, far = -1;
      for (let i = 0; i < 8 && far < sunSize * 0.8 + 16 * k; i++) {
        const spot = dir < 0 ? w * (0.66 + Math.random() * 0.2) : w * (0.14 + Math.random() * 0.2);
        const gap = Math.hypot(spot + dir * reach - sunX, h - rise - sunY);
        if (gap > far) { far = gap; ground = spot; }
      }
      const width = reach + 26 * k, height = rise + 34 * k;
      kite = svgNode("svg", {
        class: "kite",
        viewBox: `${dir > 0 ? -6 : 6 - width} ${-height} ${width} ${height}`,
      });
      kite.style.width = `${width}px`;
      kite.style.height = `${height}px`;
      kite.style.left = `${dir > 0 ? ground - 6 : ground - width + 6}px`;
      kite.style.transformOrigin = `${dir > 0 ? "6px" : "calc(100% - 6px)"} 100%`; // sways about the hand holding it
      const kx = dir * reach, ky = -rise;
      kite.append(svgNode("path", { class: "kite__string", d: `M0 0Q${(kx * 0.8).toFixed(1)} ${(ky * 0.3).toFixed(1)} ${kx.toFixed(1)} ${ky.toFixed(1)}` }));
      const flyer = svgNode("g", { class: "kite__flyer", transform: `translate(${kx.toFixed(1)} ${ky.toFixed(1)}) scale(${k}) rotate(${dir * -12})` });
      const wobble = svgNode("g", { class: "kite__wobble" }); // tilts back and forth (style.css)
      wobble.append(
        svgNode("path", { class: "kite__tail", d: "M0 10Q-3 14 0 18T0 26T0 34M-2 16.5L2 18.5M-2 18.5L2 16.5M-2 24.5L2 26.5M-2 26.5L2 24.5" }),
        svgNode("path", { class: "kite__body", d: "M0 -8L6 -1L0 10L-6 -1Z" }),
        svgNode("path", { class: "kite__spars", d: "M0 -8V10M-6 -1H6" })
      );
      flyer.append(wobble);
      kite.append(flyer);
      box.append(kite);
    } else if (!on && kite) {
      kite.remove();
      kite = null;
    }
  }

  // A few bats fluttering across on Halloween: quick, jerky wingbeats
  // and a wobbly, dipping flight.
  function bats() {
    const w = box.clientWidth, h = box.clientHeight;
    if (!w || !h) return;
    const small = h < 140;
    const n = 1 + Math.floor(Math.random() * 3);
    const dir = Math.random() < 0.5 ? 1 : -1;
    for (let i = 0; i < n; i++) {
      const bat = svgNode("svg", { class: "bat", viewBox: "-8 -4 16 8" });
      bat.append(svgNode("path", { d: "M0 -1.2L1 -2.4L1.4 -0.8C3 -2.6 5.6 -3 8 -1.6C6.6 -1 6.4 0.2 6.6 1.2C5.4 0.4 4.2 0.6 3.6 1.6C2.8 0.8 1.8 0.8 1 2L0 1L-1 2C-1.8 0.8 -2.8 0.8 -3.6 1.6C-4.2 0.6 -5.4 0.4 -6.6 1.2C-6.4 0.2 -6.6 -1 -8 -1.6C-5.6 -3 -3 -2.6 -1.4 -0.8L-1 -2.4Z" }));
      bat.style.width = `${small ? 11 : 16}px`;
      bat.firstChild.style.animationDuration = `${(0.16 + Math.random() * 0.08).toFixed(2)}s`;
      box.append(bat);
      const y0 = h * (0.15 + Math.random() * 0.55);
      const x0 = dir > 0 ? -20 : w + 20;
      const frames = [];
      const wobble = 2 + Math.random() * 3;
      for (let k = 0; k <= 20; k++) {
        const p = k / 20;
        const y = y0 + Math.sin(p * wobble * 2 * Math.PI) * h * 0.08 + (Math.random() - 0.5) * 10;
        frames.push({ translate: `${(x0 + dir * (w + 40) * p).toFixed(0)}px ${y.toFixed(0)}px` });
      }
      bat.animate(frames, { duration: (small ? 5000 : 7000) + Math.random() * 3000, delay: i * (300 + Math.random() * 500), easing: "linear", fill: "backwards" })
        .onfinish = () => bat.remove();
    }
  }

  // Valentine's Day: one small heart drifts up from the prairie line,
  // swaying a little, and fades into the sky. Tapping it names it.
  function valentineHeart() {
    const w = box.clientWidth, h = box.clientHeight;
    if (!w || !h) return;
    const size = 8 + Math.random() * 6;
    const heart = svgNode("svg", { class: "valentine-heart", viewBox: "0 0 16 16" });
    heart.append(svgNode("path", { d: HEART_PATH }));
    heart.style.width = heart.style.height = `${size.toFixed(1)}px`;
    box.append(heart);
    const x0 = w * (0.05 + Math.random() * 0.9);
    const sway = 6 + Math.random() * 10;
    const turns = 1 + Math.random() * 1.5;
    const frames = [];
    for (let k = 0; k <= 20; k++) {
      const p = k / 20;
      const x = x0 + Math.sin(p * turns * 2 * Math.PI) * sway;
      const y = h - size - p * h * 0.6;
      frames.push({ translate: `${x.toFixed(1)}px ${y.toFixed(1)}px`, opacity: p < 0.15 ? p / 0.15 : Math.max(0, 1 - (p - 0.5) / 0.5).toFixed(2) });
    }
    const untap = tappable(heart, "Happy Valentine's Day", "From Longlight", 12);
    heart.animate(frames, { duration: 6000 + Math.random() * 3000, easing: "linear", fill: "both" }).onfinish = () => {
      heart.remove();
      untap();
    };
  }

  // One firework: a spark climbs from the ground, then bursts into a
  // ring of sparks that fall and fade. The palette's light colours.
  function firework() {
    const w = box.clientWidth, h = box.clientHeight;
    if (!w || !h) return;
    const small = h < 140;
    const x = w * (0.1 + Math.random() * 0.8);
    const y = h * (0.15 + Math.random() * 0.35);
    const colour = ["clay", "lilac", "ivory"][Math.floor(Math.random() * 3)];
    const rise = el("i", `spark spark--${colour}`);
    rise.style.left = `${x}px`;
    rise.style.top = `${h}px`;
    box.append(rise);
    const up = 700 + Math.random() * 400;
    rise.animate(
      [{ translate: "0 0", opacity: 1 }, { translate: `${((Math.random() - 0.5) * 30).toFixed(0)}px ${-(h - y)}px`, opacity: 0.8 }],
      { duration: up, easing: "cubic-bezier(0.2, 0.6, 0.4, 1)" }
    ).onfinish = () => {
      rise.remove();
      const n = small ? 16 : 28;
      const radius = (small ? 26 : 55) + Math.random() * (small ? 14 : 35);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 2 * Math.PI + Math.random() * 0.2;
        const s = el("i", `spark spark--${Math.random() < 0.8 ? colour : "ivory"}`);
        s.style.left = `${x}px`;
        s.style.top = `${y}px`;
        box.append(s);
        const dx = Math.cos(a) * radius, dy = Math.sin(a) * radius;
        s.animate(
          [
            { translate: "0 0", opacity: 1, scale: 1.4 },
            { translate: `${dx.toFixed(1)}px ${dy.toFixed(1)}px`, opacity: 1, scale: 1, offset: 0.45 },
            { translate: `${(dx * 1.1).toFixed(1)}px ${(dy * 1.1 + radius * 0.6).toFixed(1)}px`, opacity: 0, scale: 0.6 },
          ],
          { duration: 1600 + Math.random() * 600, easing: "cubic-bezier(0.1, 0.7, 0.3, 1)" }
        ).onfinish = () => s.remove();
      }
    };
  }

  // A tumbleweed rolling along the ground on a dry, windy day: bouncing
  // over the bumps, spinning as it goes, faster in a harder wind.
  function tumbleweed() {
    if (!scene.track || !scene.track.clientWidth) return;
    const { wind, dir } = breeze();
    const lane = el("div", "tumble-path");
    const weed = svgNode("svg", { class: "tumbleweed", viewBox: "-10 -10 20 20" });
    weed.append(svgNode("path", { d: "M-8 0A8 8 0 1 0 8 0A8 8 0 1 0 -8 0ZM-6 -3Q0 4 6 -4M-7 3Q-1 -6 5 6M-3 -7Q4 -1 -2 7M2 -7Q-5 0 3 7M-6 5Q0 1 7 2M-7 -2Q1 -1 6 -6" }));
    lane.append(weed);
    scene.track.after(lane);
    const w = scene.track.clientWidth;
    const size = weed.getBoundingClientRect().width || 14;
    const across = w + size * 2;
    const dur = Math.max(4500, (across / (wind * 0.9)) * 1000); // px per second grows with the wind
    const x0 = dir > 0 ? -size : w + size;
    const turns = across / (Math.PI * size);
    const frames = [];
    for (let i = 0; i <= 24; i++) {
      const p = i / 24;
      const hop = Math.abs(Math.sin(p * Math.PI * (4 + Math.random()))) * size * (0.4 + Math.random() * 0.5);
      frames.push({ transform: `translate(${(x0 + dir * across * p).toFixed(1)}px, ${(-hop).toFixed(1)}px) rotate(${(dir * turns * 360 * p).toFixed(0)}deg)` });
    }
    weed.animate(frames, { duration: dur, easing: "linear" }).onfinish = () => lane.remove();
  }

  // Harvest: a combine crawls along the gold wheat with a grain truck
  // behind it, cutting the field as it goes (style.css masks the cut
  // part of the wheat away using --cut, and short stubble shows instead).
  // The field grows back a while after.
  let harvesting = false;
  function combine() {
    const wheat = scene.querySelector(".horizon__wheat");
    if (!wheat || !wheat.clientWidth) return;
    harvesting = true;
    const left = Math.random() < 0.5; // heading left, or the right
    const rig = svgNode("svg", { class: "combine", viewBox: "0 0 70 21" });
    rig.append(
      svgNode("path", { d: "M0 18V14H9V18ZM8 15.5L14 12.5V14.5L9 17.5Z" }), // the header out front and its arm
      svgNode("path", { class: "combine__reel", d: "M1.5 12a3.5 3 0 1 0 7 0a3.5 3 0 1 0 -7 0Z" }), // the reel
      svgNode("path", { d: "M12 18V8H18V3H25V8H27V4H37V8H38V18Z" }), // body, cab and grain tank
      svgNode("path", { d: "M36 5H58V6.2H36ZM57 6.2H58.5V8.4H57Z" }), // the unloading auger, over the truck
      svgNode("rect", { class: "combine__glass", x: 19.2, y: 4.2, width: 4.6, height: 3 }),
      svgNode("circle", { cx: 16, cy: 17.2, r: 3.6 }), svgNode("circle", { cx: 34, cy: 18.4, r: 2.4 }),
      svgNode("path", { d: "M46 20.5V13.5H48L50 10.5H54V20.5ZM55 20.5V11H70V20.5Z" }), // the grain truck
      svgNode("circle", { cx: 50, cy: 20.2, r: 1.7 }), svgNode("circle", { cx: 63.5, cy: 20.2, r: 1.7 }), svgNode("circle", { cx: 67.5, cy: 20.2, r: 1.7 })
    );
    const lane = el("div", "harvest-path");
    lane.style.transform = left ? "" : "scaleX(-1)"; // drawn heading left
    lane.append(rig);
    wheat.after(lane);
    const w = wheat.clientWidth;
    const own = rig.getBoundingClientRect().width || 70;
    const dur = 42000 + Math.random() * 18000;
    scene.style.setProperty("--cut-dir", left ? "to left" : "to right");
    scene.classList.add("horizon--harvest");
    const run = rig.animate([{ translate: `${w}px 0` }, { translate: `${-own}px 0` }], { duration: dur, easing: "linear" });
    // Keep the edge of the cut field under the header as it goes
    (function follow() {
      if (!rig.isConnected) return;
      const p = Math.min(1, (run.currentTime || 0) / dur);
      scene.style.setProperty("--cut", `${(p * (w + own)).toFixed(1)}px`);
      if (p < 1) requestAnimationFrame(follow);
    })();
    run.onfinish = () => {
      lane.remove();
      harvesting = false;
      // The field grows back a minute later (fading in)
      setTimeout(() => {
        scene.classList.add("horizon--regrow");
        scene.classList.remove("horizon--harvest");
        scene.style.setProperty("--cut", "0px");
        setTimeout(() => scene.classList.remove("horizon--regrow"), 2500);
      }, 60000);
    };
  }

  // Things in the sky that say what they are when tapped (setUpSkyTaps
  // reads this list). Each entry is removed with its node.
  scene.tapCritters = new Set();
  const tappable = (node, title, detail, r, onTap) => {
    const entry = { node, title, detail, r, onTap };
    scene.tapCritters.add(entry);
    return () => scene.tapCritters.delete(entry);
  };

  // A group of pelicans riding a thermal: each one circles (a flattened
  // ring, as seen from below) at its own pace and size, the whole group
  // climbing slowly while the breeze carries it across. White with black
  // wingtips, like the real ones; lilac-white in the dark theme.
  let pelicansUp = false;
  function pelicans() {
    const w = box.clientWidth, h = box.clientHeight;
    if (!w || !h) return;
    pelicansUp = true;
    const small = h < 140;
    const { dir } = breeze();
    const group = el("div", "pelicans");
    const y0 = h * (0.3 + Math.random() * 0.25);
    group.style.top = `${y0.toFixed(0)}px`;
    const birds = 5 + Math.floor(Math.random() * 6);
    const spread = small ? 22 : 38; // how wide the thermal is
    for (let i = 0; i < birds; i++) {
      const bird = svgNode("svg", { class: "pelican", viewBox: "-12 -3 24 6" });
      bird.append(
        svgNode("path", { class: "pelican__wing", d: "M-11 -0.6Q-5 -1.6 0 -0.4Q5 -1.6 11 -0.6L11.4 0.4Q5 -0.2 0 1Q-5 -0.2 -11.4 0.4Z" }),
        svgNode("path", { class: "pelican__tips", d: "M-11 -0.6L-7.5 -1.1L-7.6 0.1L-11.4 0.4ZM11 -0.6L7.5 -1.1L7.6 0.1L11.4 0.4Z" }),
        svgNode("path", { class: "pelican__body", d: "M-0.6 -0.6L0.6 -0.6L0.6 2.2L-0.6 2.2ZM0 -0.6L0 -2.6L1.2 -2.2Z" }) // body and the long bill
      );
      group.append(bird);
      const rx = spread * (0.35 + Math.random() * 0.65), ry = rx * 0.3;
      const turn = Math.random() < 0.85 ? 1 : -1; // nearly all circle the same way
      const lap = 9000 + Math.random() * 5000;
      const frames = [];
      for (let k = 0; k <= 16; k++) {
        const a = (k / 16) * 2 * Math.PI * turn;
        frames.push({ transform: `translate(${(Math.cos(a) * rx).toFixed(1)}px, ${(Math.sin(a) * ry).toFixed(1)}px) rotate(${(-Math.sin(a) * 10 * turn).toFixed(1)}deg)` });
      }
      bird.animate(frames, { duration: lap, iterations: Infinity, delay: -Math.random() * lap });
    }
    box.append(group);
    const done = tappable(group, "American white pelicans", "Saskatoon's summer birds, riding warm air up in circles", spread);
    const x0 = dir > 0 ? -spread - 20 : w + spread + 20;
    group.animate(
      [{ translate: `${x0}px 0` }, { translate: `${x0 + dir * (w + spread * 2 + 40)}px ${-(h * 0.18).toFixed(0)}px` }],
      { duration: (small ? 50000 : 70000) + Math.random() * 20000, easing: "linear" }
    ).onfinish = () => {
      group.remove();
      done();
      pelicansUp = false;
    };
  }

  // A hot-air balloon drifting very slowly on the calm air, bobbing a
  // little and lighting its burner now and then (style.css).
  let balloonUp = false;
  function balloon() {
    const w = box.clientWidth, h = box.clientHeight;
    if (!w || !h) return;
    balloonUp = true;
    const small = h < 140;
    const { wind, dir } = breeze();
    const ship = svgNode("svg", { class: "balloon", viewBox: "-12 -15 24 32" });
    ship.append(
      svgNode("path", { class: "balloon__body", d: "M0 -14C7.5 -14 11 -8.5 11 -3.5C11 2.5 5.5 6.5 3.2 10H-3.2C-5.5 6.5 -11 2.5 -11 -3.5C-11 -8.5 -7.5 -14 0 -14Z" }),
      svgNode("path", { class: "balloon__gore", d: "M0 -14C-4.2 -10 -4.6 2 -1.6 10H1.6C4.6 2 4.2 -10 0 -14Z" }), // the middle panel
      svgNode("path", { class: "balloon__band", d: "M-10.6 -1H10.6L10 1.6H-10Z" }), // a band round its widest part
      svgNode("path", { class: "balloon__ropes", d: "M-3 10L-2 13.2M3 10L2 13.2" }),
      svgNode("path", { class: "balloon__flame", d: "M0 13.2Q-1 11.6 0 10.2Q1 11.6 0 13.2Z" }),
      svgNode("rect", { class: "balloon__basket", x: -2.2, y: 13.2, width: 4.4, height: 3.2, rx: 0.5 })
    );
    ship.style.width = `${small ? 18 : 28}px`;
    const y = h * (0.25 + Math.random() * 0.35);
    ship.style.top = `${y.toFixed(0)}px`;
    box.append(ship);
    const done = tappable(ship, "Hot-air balloon", () => {
      const air = breeze();
      return air.wind < 1 ? "Not a breath of wind: perfect for a flight" : `A calm ${Math.round(air.wind)} km/h: perfect for a flight`;
    });
    // Mostly across with the breeze, but it starts somewhere in the sky
    // (it took off from a field) and rises a little first
    const x0 = w * (dir > 0 ? Math.random() * 0.3 : 0.7 + Math.random() * 0.3);
    const x1 = dir > 0 ? w + 30 : -30;
    const dur = Math.max(120000, (Math.abs(x1 - x0) / Math.max(2, wind)) * 6000);
    const rise = Math.min(0.08, 5000 / dur); // fades in over about 5 seconds
    ship.animate(
      [{ translate: `${x0.toFixed(0)}px 14px`, opacity: 0 }, { translate: `${(x0 + (x1 - x0) * rise).toFixed(0)}px 0px`, opacity: 1, offset: rise }, { translate: `${x1}px -12px`, opacity: 1 }],
      { duration: dur, easing: "linear" }
    ).onfinish = () => {
      ship.remove();
      done();
      balloonUp = false;
    };
  }

  // A flock of snow buntings: small white birds that fly tight together,
  // dipping and wheeling low over the snow. Each bird keeps its own spot
  // in the flock, which slowly turns over as they go, and they flash as
  // they bank (white bellies, darker backs).
  function buntings() {
    const w = box.clientWidth, h = box.clientHeight;
    if (!w || !h) return;
    const small = h < 140;
    const dir = Math.random() < 0.5 ? 1 : -1;
    const n = (small ? 14 : 22) + Math.floor(Math.random() * 12);
    const flock = el("div", "buntings");
    const r = small ? 14 : 24; // the flock's size
    const dur = (small ? 7000 : 10000) + Math.random() * 4000;
    const x0 = dir > 0 ? -r * 2 : w + r * 2;
    const base = h * (0.6 + Math.random() * 0.15);
    const dips = 1.5 + Math.random();
    const spin = (Math.random() < 0.5 ? 1 : -1) * (1 + Math.random());
    for (let i = 0; i < n; i++) {
      const bird = el("i", "bunting");
      // A spot in an oval, packed toward the middle
      const a0 = Math.random() * 2 * Math.PI, d = Math.sqrt(Math.random());
      const frames = [];
      for (let k = 0; k <= 24; k++) {
        const p = k / 24;
        const a = a0 + p * spin * 2 * Math.PI;
        const cx = x0 + dir * (w + r * 4) * p;
        const cy = base - Math.sin(p * dips * Math.PI) * h * 0.25 + Math.sin(p * 9) * 4;
        const x = cx + Math.cos(a) * r * 1.6 * d;
        const y = cy + Math.sin(a) * r * 0.5 * d;
        frames.push({ transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`, opacity: (0.55 + 0.45 * Math.abs(Math.cos(a + p * 6))).toFixed(2) });
      }
      bird.animate(frames, { duration: dur, delay: Math.random() * 300, easing: "linear", fill: "backwards" }).onfinish = () => bird.remove();
      flock.append(bird);
    }
    box.append(flock);
    setTimeout(() => flock.remove(), dur + 600);
  }

  // The secret parade (tap the sun seven times, or type "longlight"):
  // everything in the sky comes out at once for about 20 seconds.
  let paradeOn = false;
  scene.parade = () => {
    if (paradeOn) return;
    paradeOn = true;
    scene.classList.add("horizon--parade");
    const { wind, dir } = breeze();
    flock();
    setTimeout(flock, 1500);
    if (!jetFlying) jet();
    if (!trainRunning) train();
    if (!hawkFlying) hawk(dir);
    if (!pelicansUp) pelicans();
    if (!balloonUp) balloon();
    setTimeout(buntings, 1000);
    bats();
    setTimeout(bats, 2500);
    tumbleweed();
    setTimeout(tumbleweed, 3500);
    for (let i = 0; i < 8; i++) setTimeout(() => leaf(Math.max(wind, 20), dir), i * 400);
    if (scene.meteorBurst) scene.meteorBurst(12, 6000);
    for (let i = 0; i < 26; i++) setTimeout(firework, 2500 + i * 600 + Math.random() * 300);
    kiteUp(true);
    setTimeout(() => {
      paradeOn = false;
      scene.classList.remove("horizon--parade");
      if (!kiteTime(timeNow()) && CRITTER !== "kite") kiteUp(false);
    }, 21000);
  };

  setInterval(() => {
    if (document.hidden) return;
    const t = timeNow();
    fireflies(firefliesTime(t) || CRITTER === "fireflies");
    if (!spinning) kiteUp(kiteTime(t) || CRITTER === "kite"); // not mid-spin, so it can see where the sun is
    if (spinning || scene.classList.contains("horizon--asleep")) return; // nobody to see them
    const geese = CRITTER === "geese" ? 1 / 8 : geeseTime(t) ? 1 / GEESE_EVERY_S : 0;
    if (Math.random() < geese) flock();
    if (leavesTime(t) || CRITTER === "leaves") {
      const { wind, dir } = breeze();
      if (Math.random() < Math.min(0.9, 0.2 + wind / 50)) leaf(wind, dir);
      if (wind > 25 && Math.random() < 0.5) leaf(wind, dir); // gusty: more of them
    }
    if (!jetFlying && (CRITTER === "jet" || (jetTime(t) && Math.random() < 1 / JET_EVERY_S))) jet();
    if (!trainRunning && (CRITTER === "train" || Math.random() < 1 / TRAIN_EVERY_S)) train();
    if (!carRunning && (CRITTER === "stockcar" || Math.random() < 1 / CAR_EVERY_S)) stockCar();
    if (!hawkFlying && (CRITTER === "hawk" || (hawkTime(t) && Math.random() < 1 / HAWK_EVERY_S))) hawk(breeze().dir);
    if (Math.random() < (CRITTER === "bats" ? 0.5 : batsTime(t) ? 1 / BATS_EVERY_S : 0)) bats();
    if (Math.random() < (CRITTER === "hearts" ? 0.5 : heartsTime(t) ? 1 / HEARTS_EVERY_S : 0)) valentineHeart();
    if (CRITTER === "fireworks" || fireworksTime(t)) {
      if (Math.random() < 0.7) firework();
      if (Math.random() < 0.3) setTimeout(firework, 500);
    }
    if (Math.random() < (CRITTER === "tumbleweed" ? 0.3 : tumbleTime(t) ? 1 / TUMBLE_EVERY_S : 0)) tumbleweed();
    if (!harvesting && (CRITTER === "combine" ? !scene.classList.contains("horizon--harvest") : combineTime(t) && Math.random() < 1 / COMBINE_EVERY_S)) combine();
    if (!pelicansUp && (CRITTER === "pelicans" || (pelicanTime(t) && Math.random() < 1 / PELICAN_EVERY_S))) pelicans();
    if (!balloonUp && (CRITTER === "balloon" || (balloonTime(t) && Math.random() < 1 / BALLOON_EVERY_S))) balloon();
    if (Math.random() < (CRITTER === "buntings" ? 1 / 6 : buntingTime(t) ? 1 / BUNTING_EVERY_S : 0)) buntings();
  }, 1000);
}

// ---------------------------------------------------------------------
// Blueprint mode (home page) and the crash-test 404
// (moved from main.js, 13 Dec 2026)
// ---------------------------------------------------------------------
/* ---------- Blueprint mode (home page) ----------
   A small "Blueprint" button in the bottom corner (or the B key) redraws
   the home page as an engineering drawing: blueprint paper with a grid,
   white lines instead of colours, covers as line art, outlined headlines,
   the sun as a circle with centre marks over hatched ground, measurement
   lines, numbered tags on the game cards, and a parts list, notes and
   title block above the footer. Every link still works. All the looks are
   in the "Blueprint mode" section of style.css; this only switches
   html.bp on and off and draws the measurement lines.

   The paper colour: BLUEPRINT_PAPER below, "blue" or "purple" (Longlight
   purple). Change the word to switch it for everyone. To compare on a
   phone without changing anything, add ?paper=purple (or ?paper=blue) to
   the home page's address. */
const BLUEPRINT_PAPER = "purple"; // Kelbo picked purple, 27 Nov 2026
const BLUEPRINT_KEY = "kelbo.blueprint"; // "on" while it's switched on
const SVG_NS = "http://www.w3.org/2000/svg";

function setUpBlueprint() {
  if (!document.querySelector(".hero--home")) return;
  const root = document.documentElement;

  const asked = new URLSearchParams(location.search).get("paper");
  const paper = asked === "blue" || asked === "purple" ? asked : BLUEPRINT_PAPER;
  root.classList.toggle("bp--purple", paper === "purple");

  // The edge-finding filter that turns covers and photos into white lines.
  const filter = document.createElementNS(SVG_NS, "svg");
  filter.setAttribute("class", "bp-defs");
  filter.setAttribute("aria-hidden", "true");
  filter.innerHTML =
    '<filter id="bp-edges" color-interpolation-filters="sRGB">' +
    '<feColorMatrix type="saturate" values="0"/>' +
    '<feConvolveMatrix order="3" kernelMatrix="-1 -1 -1 -1 8 -1 -1 -1 -1" preserveAlpha="true"/>' +
    '<feColorMatrix type="matrix" values="0 0 0 0 0.92  0 0 0 0 0.95  0 0 0 0 1  2.4 2.4 2.4 0 -0.12"/>' +
    "</filter>";
  document.body.append(filter);

  // The switch, in the bottom corner.
  const button = el("button", "bp-toggle");
  button.type = "button";
  button.setAttribute("aria-pressed", "false");
  button.title = "Blueprint mode (B)";
  button.innerHTML =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">' +
    '<path d="M3 21h18M3 21V3h4v14h14v4"/><path d="M7 7h3M7 11h3M11 17v-3M15 17v-3"/></svg>' +
    "<span>Blueprint</span>";
  document.body.append(button);

  let sheet = null;
  let layer = null;
  let still = false; // true after the first drawing: redraws don't replay the pen

  function apply(on) {
    root.classList.toggle("bp", on);
    button.setAttribute("aria-pressed", String(on));
    try {
      if (on) localStorage.setItem(BLUEPRINT_KEY, "on");
      else localStorage.removeItem(BLUEPRINT_KEY);
    } catch (e) {}
    if (on) {
      still = false;
      makeSheet();
      redraw();
    } else {
      if (sheet) sheet.remove();
      if (layer) layer.remove();
      const hz = document.querySelector(".bp-hz");
      if (hz) hz.remove();
      sheet = layer = null;
    }
  }

  function toggle() {
    const on = !root.classList.contains("bp");
    // The redraw sweeps across like a plotter pen, where the browser can.
    if (document.startViewTransition && !REDUCE_MOTION) document.startViewTransition(() => apply(on));
    else apply(on);
  }

  // A drawing sheet's paperwork: parts list (the games, as the grid shows
  // them now), notes and the title block.
  function makeSheet() {
    if (sheet) sheet.remove();
    sheet = el("section", "wrap bp-sheet");
    sheet.setAttribute("aria-label", "Drawing sheet");

    const parts = el("table");
    const head = parts.insertRow();
    ["Item", "Part", "Stage", "Rev", "Qty"].forEach((t) => head.append(el("th", "", t)));
    document.querySelectorAll(".project-list--grid .project").forEach((card, i) => {
      const text = (sel) => {
        const n = card.querySelector(sel);
        return n ? n.textContent.trim() : "";
      };
      const row = parts.insertRow();
      [String(i + 1), text(".project__title"), text(".project__status"), text(".project__version strong"), "1"].forEach((t, j) => {
        row.append(el("td", j === 0 || j === 4 ? "num" : "", t));
      });
    });

    const notes = el("ol");
    [
      "All parts run in the browser. No install, no account.",
      "Sun position is live. Do not scale from the sky.",
      "Every part is built to be broken. Tune and retest.",
      "Dimensions in CSS pixels at the width you are reading.",
    ].forEach((t) => notes.append(el("li", "", t)));

    const title = el("table", "bp-title");
    const cell = (row, text, span) => {
      const td = el("td", "", text);
      if (span) td.colSpan = span;
      row.append(td);
      return td;
    };
    const r1 = title.insertRow();
    const name = cell(r1, "Home page, general arrangement", 2);
    name.prepend(el("strong", "", "Longlight Interactive"));
    const r2 = title.insertRow();
    cell(r2, "Drawn: Kelbo");
    cell(r2, "Dwg no. LL-0001");
    const r3 = title.insertRow();
    cell(r3, "Date: " + new Date().toISOString().slice(0, 10));
    cell(r3, "Scale: 1:1");
    const r4 = title.insertRow();
    cell(r4, "Place: Saskatoon, SK · 52.13° N");
    const last = cell(r4, "");
    last.innerHTML =
      '<span class="bp-proj">Sheet 1 of 1 <svg width="34" height="16" viewBox="0 0 34 16" role="img" aria-label="Third-angle projection symbol">' +
      '<path d="M1 4h10M1 12h10M1 4v8M11 4v8"/><circle cx="24" cy="8" r="6"/><circle cx="24" cy="8" r="2.5"/></svg></span>';

    sheet.append(el("p", "bp-cap", "Parts list"), parts, el("p", "bp-cap", "Notes"), notes, el("p", "bp-cap", "Title block"), title);
    document.getElementById("main").append(sheet);
  }

  // --- The pencil: small helpers that draw into an <svg> ---
  let target = null; // the svg being drawn into
  let delay = 0; // when the next line starts, for the pen effect
  function add(name, attrs, parent) {
    const n = document.createElementNS(SVG_NS, name);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    (parent || target).append(n);
    return n;
  }
  function line(x1, y1, x2, y2, cls) {
    const len = Math.ceil(Math.hypot(x2 - x1, y2 - y1));
    return add("line", { x1, y1, x2, y2, class: "draw " + (cls || ""), style: `--len:${len};--d:${delay}s` });
  }
  function arrow(x, y, deg) {
    add("path", { d: "M0 0L-7 -2.6L-7 2.6Z", class: "arrow", transform: `translate(${x} ${y}) rotate(${deg})` });
  }
  function text(x, y, s, anchor, rot) {
    const t = add("text", { x, y, "text-anchor": anchor || "middle", style: `--d:${delay}s` });
    if (rot) t.setAttribute("transform", `rotate(${rot} ${x} ${y})`);
    t.textContent = s;
  }
  function box(node) {
    const r = node.getBoundingClientRect();
    return { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height };
  }
  // A height measurement beside a box: extension lines, arrows, the number.
  function dimV(b, gap) {
    const x = b.x + b.w + gap;
    line(b.x + b.w + 3, b.y, x + 5, b.y);
    line(b.x + b.w + 3, b.y + b.h, x + 5, b.y + b.h);
    line(x, b.y, x, b.y + b.h);
    arrow(x, b.y, -90);
    arrow(x, b.y + b.h, 90);
    text(x - 4, b.y + b.h / 2, String(Math.round(b.h)), "middle", -90);
    delay += 0.12;
  }
  // A numbered tag (a "balloon") with a line to the thing it names.
  function balloon(x, y, n, toX, toY) {
    line(x, y, toX, toY);
    add("circle", { cx: toX, cy: toY, r: 1.8, class: "arrow" });
    const g = add("g", { class: "balloon", style: `--d:${delay}s` });
    add("circle", { cx: x, cy: y, r: 10 }, g);
    const t = add("text", { x, y: y + 4, "text-anchor": "middle" }, g);
    t.textContent = n;
    delay += 0.08;
  }
  // A note with a leader line pointing at something.
  function leader(fromX, fromY, toX, toY, label, anchor) {
    const dir = anchor === "end" ? -1 : 1;
    line(fromX, fromY, toX, toY);
    add("circle", { cx: fromX, cy: fromY, r: 1.8, class: "arrow" });
    line(toX, toY, toX + 8 * dir, toY);
    text(toX + 11 * dir, toY + 3.5, label, anchor || "start");
    delay += 0.12;
  }

  // The sky, redrawn: horizon line, hatched ground (the drawing sign for a
  // cut solid), and the sun as a circle with centre marks, in its real spot.
  function drawHorizon() {
    const hz = document.querySelector(".hero--home .horizon");
    const old = document.querySelector(".bp-hz");
    if (old) old.remove();
    const lineEl = hz && hz.querySelector(".horizon__line");
    const sunEl = hz && hz.querySelector(".horizon__sun");
    if (!lineEl || !sunEl) return;
    const hb = hz.getBoundingClientRect();
    const lb = lineEl.getBoundingClientRect();
    const sb = sunEl.getBoundingClientRect();
    const W = hb.width;
    const H = hb.height;
    const ly = lb.top - hb.top;
    target = document.createElementNS(SVG_NS, "svg");
    target.setAttribute("class", "bp-hz bp-marks" + (still ? " bp-marks--still" : ""));
    target.setAttribute("aria-hidden", "true");
    hz.append(target);
    delay = 0.1;
    const pat = add("pattern", { id: "bp-hatch", width: 7, height: 7, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, add("defs", {}));
    add("line", { x1: 3.5, y1: 0, x2: 3.5, y2: 7, class: "hatch" }, pat);
    add("rect", { x: 0, y: ly + 2, width: W, height: Math.max(0, H - ly - 2), class: "ground" });
    line(0, ly, W, ly, "ink");
    line(0, ly + 2.5, W, ly + 2.5, "ink");
    const r = sb.width / 2;
    const cx = sb.left - hb.left + r;
    const cy = sb.top - hb.top + sb.height / 2;
    // Only while the sun is up
    if (r > 2 && cy - r < ly) {
      // The ground hides the part of the sun below the line, as it does outside
      const clip = add("clipPath", { id: "bp-sky" }, add("defs", {}));
      add("rect", { x: -50, y: -200, width: W + 100, height: ly + 200 }, clip);
      const sky = add("g", { "clip-path": "url(#bp-sky)" });
      const outer = target;
      target = sky;
      add("circle", { cx, cy, r, class: "ink draw", style: `--len:${Math.ceil(2 * Math.PI * r)};--d:0.2s` });
      add("circle", { cx, cy, r: r * 1.3, class: "dashed" });
      line(cx - r - 8, cy, cx + r + 8, cy, "centre");
      line(cx, cy - r - 8, cx, cy + r + 8, "centre");
      target = outer;
      // Its label sits beside it, on whichever side has room, so it never
      // runs into the buttons above the sky
      const right = cx + r * 1.3 + 150 < W;
      const lx = right ? cx + r * 1.3 + 8 : cx - r * 1.3 - 8;
      const ty = Math.min(cy, ly - 18);
      text(lx, ty - 2, "Ø " + Math.round(r * 2) + " SUN", right ? "start" : "end");
      text(lx, ty + 10, "REAL POSITION, YXE", right ? "start" : "end");
    }
  }

  // Measurement lines, notes and numbered tags over the page.
  function drawMarks() {
    if (layer) layer.remove();
    const W = document.documentElement.clientWidth;
    const H = document.documentElement.scrollHeight;
    layer = target = document.createElementNS(SVG_NS, "svg");
    layer.setAttribute("class", "bp-layer bp-marks" + (still ? " bp-marks--still" : ""));
    layer.setAttribute("aria-hidden", "true");
    layer.setAttribute("width", W);
    layer.setAttribute("height", H);
    layer.setAttribute("viewBox", `0 0 ${W} ${H}`);
    document.body.append(layer);
    delay = 0.15;

    const h1 = document.querySelector(".hero__name");
    if (h1) {
      // Measure the letters themselves, not the full-width block
      const range = document.createRange();
      range.selectNodeContents(h1);
      const r = range.getBoundingClientRect();
      dimV({ x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height }, 14);
    }
    const play = document.querySelector(".hero--home .button--start");
    if (play && play.offsetParent) {
      const b = box(play);
      leader(b.x + 12, b.y + b.h, b.x + 4, b.y + b.h + 24, "START HERE");
    }
    const spot = document.querySelector(".spotlight");
    if (spot && spot.offsetParent) {
      const b = box(spot);
      dimV(b, 8);
      const chip = spot.querySelector(".spotlight__chip");
      if (chip && chip.offsetParent) {
        const c = box(chip);
        leader(c.x + c.w, c.y + c.h / 2, b.x + b.w - 20, b.y - 12, "THE SPOTLIGHT GAME", "end");
      }
    }
    document.querySelectorAll(".project-list--grid .project").forEach((card, i) => {
      const b = box(card);
      if (b.w) balloon(b.x + b.w - 14, b.y + 14, i + 1, b.x + b.w - 30, b.y + 30);
    });
  }

  function redraw() {
    if (!root.classList.contains("bp")) return;
    drawHorizon();
    drawMarks();
    still = true;
  }

  // The real sun keeps moving (it glides into place as the page opens,
  // follows a swipe through the day, and creeps along all day): twice a
  // second, if it has moved, the drawn sun moves with it.
  let sunAt = "";
  setInterval(() => {
    if (!root.classList.contains("bp") || document.hidden) return;
    const sun = document.querySelector(".hero--home .horizon__sun");
    if (!sun) return;
    const b = sun.getBoundingClientRect();
    const at = Math.round(b.left) + "," + Math.round(b.top) + "," + Math.round(b.width);
    if (at !== sunAt) {
      sunAt = at;
      if (still) drawHorizon();
    }
  }, 500);

  button.addEventListener("click", toggle);
  document.addEventListener("keydown", (e) => {
    if (e.key !== "b" && e.key !== "B") return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.target.closest && e.target.closest("input, textarea, select, [contenteditable], dialog[open]")) return;
    toggle();
  });

  // The page changes shape (a new width, the game cards arriving, a
  // section fading in): measure again. The parts list is remade when the
  // grid of games changes.
  let wait = 0;
  const later = () => {
    clearTimeout(wait);
    wait = setTimeout(redraw, 200);
  };
  addEventListener("resize", later);
  if ("ResizeObserver" in window) new ResizeObserver(later).observe(document.getElementById("main"));
  const grid = document.querySelector(".project-list--grid");
  if (grid && "MutationObserver" in window) {
    new MutationObserver(() => {
      if (root.classList.contains("bp")) makeSheet();
      later();
    }).observe(grid, { childList: true });
  }

  let start = false;
  try {
    start = localStorage.getItem(BLUEPRINT_KEY) === "on";
  } catch (e) {}
  if (start) apply(true);
}

/* ---------- The crash-test 404 ----------
   On 404.html a wreck sits on the horizon line: a broken "404", a bumper,
   a torn nav bar, a cracked Scrapline card, a target sticker, nuts, a
   spring, a shard of glass, a Play button and the sun as a hubcap. Tap a
   part to knock it off (parts resting on it fall too); drag a loose part
   to throw it, and the round ones roll. When nothing is left, a "Total
   loss" stamp lands and the button rebuilds it. "Knock one loose" does
   the same from a keyboard. With "reduce motion" the parts drop straight
   down instead of flying. Each part is a plain element moved with
   transform; the little physics loop only runs while something moves. */
function setUpCrashTest() {
  const hero = document.querySelector(".hero--crash");
  const lineEl = hero && hero.querySelector(".horizon__line");
  const report = document.querySelector("[data-crash-report]");
  if (!lineEl || !report) return;
  const countEl = report.querySelector("[data-crash-count]");
  const knockBtn = report.querySelector("[data-crash-knock]");
  report.hidden = false;

  const stage = el("div", "wreck");
  stage.setAttribute("aria-hidden", "true");
  hero.append(stage);

  const crack = (d) => `<svg viewBox="0 0 60 84" preserveAspectRatio="none"><path class="crack" d="${d}"/></svg>`;
  const nut = '<svg class="line" viewBox="0 0 20 20"><path d="M10 1.5 17.4 5.8V14.2L10 18.5 2.6 14.2V5.8Z"/><circle cx="10" cy="10" r="3.4"/></svg>';
  const cover = '<img src="assets/covers/scrapline.jpg" alt="" width="640" height="480" draggable="false">';

  // Each part: its size, where it sits in the wreck (dx from the middle,
  // dy up from the line, a tilt in degrees), what it rests on, and its look.
  const PARTS = [
    { id: "bumper", w: 196, h: 18, dx: 0, dy: 9, a: -2, cls: "part--bumper", rests: [] },
    { id: "four1", w: 58, h: 80, dx: -62, dy: 56, a: -14, cls: "part--digit", html: "4" + crack("M30 8 26 30 34 40 28 62"), rests: ["bumper"] },
    { id: "zero", w: 58, h: 80, dx: -4, dy: 60, a: 7, cls: "part--digit part--dent", html: "<span>0</span>" + crack("M14 50 24 46 22 38 34 34"), rests: ["bumper"] },
    { id: "four2", w: 58, h: 80, dx: 54, dy: 52, a: 19, cls: "part--digit", html: "4", rests: ["bumper"] },
    { id: "nav", w: 128, h: 24, dx: -14, dy: 108, a: -9, cls: "part--nav", html: "<span>Games</span><span>Trading</span><span>Other</span>", rests: ["four1", "zero"] },
    { id: "card", w: 78, h: 64, dx: 78, dy: 104, a: 24, cls: "part--card", html: cover, rests: ["four2"] },
    { id: "target", w: 32, h: 32, dx: -76, dy: 104, a: 0, cls: "part--target", round: true, rests: ["four1"] },
    { id: "hubcap", w: 40, h: 40, dx: -128, dy: 20, a: 0, cls: "part--hubcap", round: true, rests: [] },
    { id: "nut1", w: 18, h: 18, dx: 112, dy: 9, a: 12, cls: "", html: nut, round: true, rests: [] },
    { id: "nut2", w: 16, h: 16, dx: -104, dy: 8, a: -20, cls: "", html: nut, round: true, rests: [] },
    { id: "spring", w: 16, h: 40, dx: 22, dy: 132, a: 32, cls: "", html: '<svg class="line" viewBox="0 0 16 40"><path d="M8 0V4L2 8 14 13 2 18 14 23 2 28 14 33 8 36V40"/></svg>', rests: ["nav"] },
    { id: "glass", w: 34, h: 28, dx: -54, dy: 132, a: -22, cls: "part--glass", html: '<svg class="line" viewBox="0 0 34 28"><path d="M2 26 14 2 32 18 20 16Z"/><path d="M14 2 18 14"/></svg>', rests: ["nav"] },
    { id: "play", w: 68, h: 26, dx: 118, dy: 44, a: -34, cls: "part--play", html: "<span>&#9654;</span><span>Play</span>", rests: ["bumper"] },
  ];
  const TOTAL = PARTS.length;

  let parts = [];
  let floorY = 0;
  let width = 0;
  let loose = 0;
  let running = false;
  let stamp = null;

  function measure() {
    const hb = hero.getBoundingClientRect();
    floorY = lineEl.getBoundingClientRect().top - hb.top;
    width = hb.width;
  }
  // The wreck sits in the middle on phones, right of centre on wide screens
  function middle() {
    return width < 560 ? width / 2 : Math.min(width * 0.62, width - 220);
  }

  function build() {
    stage.replaceChildren();
    parts = [];
    loose = 0;
    stamp = null;
    measure();
    const cx = middle();
    PARTS.forEach((d, i) => {
      const node = el("div", "part " + d.cls);
      node.style.width = d.w + "px";
      node.style.height = d.h + "px";
      node.style.zIndex = String(i + 1);
      node.innerHTML = d.html || "";
      stage.append(node);
      const p = { d, el: node, x: cx + d.dx, y: floorY - d.dy, a: d.a, vx: 0, vy: 0, va: 0, loose: false, asleep: true, held: false };
      parts.push(p);
      place(p);
      node.addEventListener("pointerdown", (ev) => grab(p, ev));
    });
    update();
  }
  function place(p) {
    p.el.style.transform = `translate(${p.x - p.d.w / 2}px,${p.y - p.d.h / 2}px) rotate(${p.a}deg)`;
  }
  function update() {
    countEl.textContent = loose + " of " + TOTAL + " parts loose";
    knockBtn.textContent = loose === TOTAL ? "Rebuild the wreck" : "Knock one loose";
  }

  // How far a part reaches down and sideways at its current tilt
  function halfHeight(p) {
    if (p.d.round) return p.d.h / 2;
    const r = (p.a * Math.PI) / 180;
    return Math.abs((p.d.w / 2) * Math.sin(r)) + Math.abs((p.d.h / 2) * Math.cos(r));
  }
  function halfWidth(p) {
    if (p.d.round) return p.d.w / 2;
    const r = (p.a * Math.PI) / 180;
    return Math.abs((p.d.w / 2) * Math.cos(r)) + Math.abs((p.d.h / 2) * Math.sin(r));
  }
  // Reduce motion: drop straight to the line, lying flat
  function settle(p) {
    p.a = Math.round(p.a / 90) * 90;
    p.vx = p.vy = p.va = 0;
    p.y = floorY - halfHeight(p);
    p.asleep = true;
    place(p);
  }

  // Knock a part loose, and anything that was resting on it.
  function loosen(p, kick) {
    if (p.loose) return;
    p.loose = true;
    p.asleep = false;
    loose++;
    p.el.classList.add("is-loose");
    const away = (p.x - middle()) / 40;
    p.vx = kick ? away + (Math.random() - 0.5) * 6 : away * 0.3 + (Math.random() - 0.5);
    p.vy = kick ? -(6 + Math.random() * 5) : -1;
    p.va = kick ? (Math.random() - 0.5) * 24 : (Math.random() - 0.5) * 6;
    if (REDUCE_MOTION) settle(p);
    parts.forEach((q) => {
      if (!q.loose && q.d.rests.includes(p.d.id)) {
        setTimeout(() => {
          loosen(q, false);
          update();
          done();
        }, REDUCE_MOTION ? 0 : 90);
      }
    });
    stage.classList.remove("is-hit");
    void stage.offsetWidth; // restart the shake
    if (kick) stage.classList.add("is-hit");
    start();
  }

  // One frame of the physics: gravity, a bounce on the line, friction.
  function step() {
    let moving = false;
    parts.forEach((p) => {
      if (!p.loose || p.asleep || p.held) return;
      p.vy += 0.55;
      p.x += p.vx;
      p.y += p.vy;
      p.a += p.va;
      const hh = halfHeight(p);
      const hw = halfWidth(p);
      if (p.y + hh >= floorY) {
        p.y = floorY - hh;
        p.vy = p.vy > 2 ? -p.vy * 0.38 : 0;
        if (p.d.round) {
          // round parts roll along the line
          p.vx *= 0.985;
          p.va = (p.vx / (p.d.w / 2)) * 57.3;
        } else {
          // flat parts tip over onto a side
          p.vx *= 0.8;
          const flat = Math.round(p.a / 90) * 90;
          p.va = p.va * 0.5 + (flat - p.a) * 0.18;
        }
      }
      if (p.x - hw < 0) {
        p.x = hw;
        p.vx = Math.abs(p.vx) * 0.5;
      }
      if (p.x + hw > width) {
        p.x = width - hw;
        p.vx = -Math.abs(p.vx) * 0.5;
      }
      if (p.y + hh >= floorY - 0.5 && Math.abs(p.vx) < 0.06 && Math.abs(p.vy) < 0.1 && Math.abs(p.va) < 0.15) p.asleep = true;
      else moving = true;
      place(p);
    });
    if (moving) requestAnimationFrame(step);
    else running = false;
  }
  function start() {
    if (!running && !REDUCE_MOTION) {
      running = true;
      requestAnimationFrame(step);
    }
  }

  // Tap a part still on the wreck to knock it off; grab a loose one to throw it.
  function grab(p, ev) {
    ev.preventDefault();
    if (!p.loose) {
      loosen(p, true);
      update();
      done();
      return;
    }
    const hb = hero.getBoundingClientRect();
    p.held = true;
    p.asleep = false;
    p.el.classList.add("is-held");
    try {
      p.el.setPointerCapture(ev.pointerId);
    } catch (e) {}
    let last = { x: ev.clientX, y: ev.clientY, t: performance.now() };
    let vx = 0;
    let vy = 0;
    const move = (e) => {
      const now = performance.now();
      const dt = Math.max(8, now - last.t);
      vx = ((e.clientX - last.x) / dt) * 16;
      vy = ((e.clientY - last.y) / dt) * 16;
      p.x = Math.max(0, Math.min(width, e.clientX - hb.left));
      p.y = Math.min(e.clientY - hb.top, floorY - halfHeight(p));
      last = { x: e.clientX, y: e.clientY, t: now };
      place(p);
    };
    const up = () => {
      p.held = false;
      p.el.classList.remove("is-held");
      p.vx = Math.max(-30, Math.min(30, vx));
      p.vy = Math.max(-30, Math.min(30, vy));
      p.va = vx * 1.5;
      if (REDUCE_MOTION) settle(p);
      p.el.removeEventListener("pointermove", move);
      p.el.removeEventListener("pointerup", up);
      p.el.removeEventListener("pointercancel", up);
      start();
    };
    p.el.addEventListener("pointermove", move);
    p.el.addEventListener("pointerup", up);
    p.el.addEventListener("pointercancel", up);
  }

  // Nothing left on the wreck: the "Total loss" stamp.
  function done() {
    if (loose < TOTAL || stamp) return;
    stamp = el("div", "crash-stamp", "Total loss");
    stamp.style.left = middle() + "px";
    stamp.style.top = floorY - 90 + "px";
    stage.append(stamp);
    countEl.textContent = "Total loss. Nothing left to save here.";
  }

  // The keyboard way in: knocks off a part from the top of the pile first.
  knockBtn.addEventListener("click", () => {
    if (loose === TOTAL) {
      build();
      return;
    }
    const free = parts.filter((p) => !p.loose);
    const top = free.filter((p) => !free.some((q) => q.d.rests.includes(p.d.id)));
    const pick = top.length ? top : free;
    loosen(pick[Math.floor(Math.random() * pick.length)], true);
    update();
    done();
  });

  // A new screen width puts the wreck back together where it fits.
  let wait = 0;
  let lastWidth = hero.getBoundingClientRect().width;
  addEventListener("resize", () => {
    clearTimeout(wait);
    wait = setTimeout(() => {
      const w = hero.getBoundingClientRect().width;
      if (w !== lastWidth) {
        lastWidth = w;
        build();
      }
    }, 200);
  });
  build();
}
