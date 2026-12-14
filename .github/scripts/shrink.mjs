/* ======================================================================
   SHRINK THE LIVE COPY (deploy only)
   ----------------------------------------------------------------------
   Adapted from 350Chev tools/shrink.js (8 Dec 2026), Prairie Engine
   Works' proven comment remover.

   main.js and style.css are mostly plain-English comments, which a
   visitor's phone downloads but never uses. deploy.yml runs this on the
   _site copy just before publishing, so the live files lose their
   comments while the files in the repo stay exactly as they are, comments
   and all, for editing on a phone.

     node .github/scripts/shrink.mjs _site

   What it changes, and nothing else:
   - JavaScript (.js): every comment goes. Strings, template literals and
     regular expressions pass through untouched, so a "//" inside a link
     or a regex stays.
   - CSS (.css): comments go; strings stay.
   - HTML is left alone (its inline scripts are allowed by fingerprint in
     the page's Content-Security-Policy, so they must not change).
   Every newline is kept, so line N of a live file is line N in the repo,
   and an error report's line number still points at the right line.
   Skipped: sw.js (the offline helper, tiny), passport/kit and
   passport/dev (the studio kit other games copy as it is), and
   assets/demos (game demos, already squeezed by the game's own build), and assets/vendor
   (outside libraries kept exactly as published, PostHog's analytics).

   Then every shrunk .js file must still pass "node --check", or the
   deploy stops and the live site keeps its last good version.

   Plain Node, no packages.
   ====================================================================== */
import { readFileSync, writeFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, extname } from "node:path";
import { spawnSync } from "node:child_process";

/* words after which a "/" starts a regular expression rather than a division */
const REGEX_AFTER_WORD = new Set(["return", "typeof", "instanceof", "in", "of", "new", "delete", "void", "throw", "case", "do", "else", "yield", "await"]);
const isWord = c => /[A-Za-z0-9_$\u0080-￿]/.test(c);

/* drop the spaces and tabs at the end of what has been written so far (the gap before a comment that is being removed) */
function trimTail(out) {
  while (out.length) {
    const last = out[out.length - 1], t = last.replace(/[ \t]+$/, "");
    if (t.length) { out[out.length - 1] = t; return; }
    out.pop();
  }
}

/* JavaScript without its comments. keepFirst: keep the first comment (a script block's title). */
function shrinkJs(src, keepFirst) {
  const out = [], n = src.length;
  let i = 0, start = 0, prev = "", prevWord = "", kept = !keepFirst;
  const fail = (msg, at) => { const line = src.slice(0, at).split("\n").length; throw new Error("shrink: " + msg + " (line " + line + ": " + src.slice(at, at + 60).split("\n")[0] + ")"); };
  const tmpl = [];          /* one entry per open template literal: the brace depth its current ${ ... } started at */
  let depth = 0;            /* { } depth, to find the } that closes a ${ ... } */
  const flush = to => { if (to > start) out.push(src.slice(start, to)); };
  /* the end of a template literal's text part (starting just after ` or }), at its closing ` or at a ${ */
  const tmplText = j => {
    while (j < n) {
      const c = src[j];
      if (c === "\\") { j += 2; continue; }
      if (c === "`") return { end: j + 1, open: false };
      if (c === "$" && src[j + 1] === "{") return { end: j + 2, open: true };
      j++;
    }
    throw new Error("shrink: a template literal never closes");
  };
  while (i < n) {
    const c = src[i], d = src[i + 1];
    if (c === "/" && d === "/") {                                   /* line comment */
      let j = src.indexOf("\n", i); if (j < 0) j = n;
      const text = src.slice(i, j);
      if (text.startsWith("//# sourceURL=") || !kept) { kept = true; i = j; continue; }
      flush(i); trimTail(out); start = i = j; continue;
    }
    if (c === "/" && d === "*") {                                   /* block comment */
      const j = src.indexOf("*/", i + 2); if (j < 0) fail("a /* comment never closes", i);
      const text = src.slice(i, j + 2);
      if (!kept) { kept = true; i = j + 2; continue; }
      flush(i);
      const nl = text.replace(/[^\n]/g, "");
      if (nl) { trimTail(out); out.push(nl); }
      else if (i > 0 && j + 2 < n && isWord(src[i - 1]) && isWord(src[j + 2])) out.push(" ");   /* a/**\/b must not become ab */
      start = i = j + 2; continue;
    }
    if (c === "'" || c === '"') {                                   /* string */
      let j = i + 1;
      while (j < n && src[j] !== c) { if (src[j] === "\\") j++; else if (src[j] === "\n") fail("a string runs past the end of its line", i); j++; }
      i = j + 1; prev = "str"; prevWord = ""; continue;
    }
    if (c === "`") {                                                /* template literal */
      const t = tmplText(i + 1);
      if (t.open) { tmpl.push(depth); depth++; }
      i = t.end; prev = t.open ? "{" : "str"; prevWord = ""; continue;
    }
    if (c === "/") {                                                /* regular expression or division */
      const regex = prev === "" || (prev === "word" ? REGEX_AFTER_WORD.has(prevWord) : prev !== "str" && prev !== ")" && prev !== "]" && prev !== "}");
      if (regex) {
        let j = i + 1, cls = false;
        while (j < n) {
          const r = src[j];
          if (r === "\\") { j += 2; continue; }
          if (r === "\n") fail("a regular expression runs past the end of its line", i);
          if (cls) { if (r === "]") cls = false; }
          else if (r === "[") cls = true;
          else if (r === "/") break;
          j++;
        }
        j++; while (j < n && isWord(src[j])) j++;                   /* flags */
        i = j; prev = "str"; prevWord = ""; continue;
      }
      i++; prev = "/"; prevWord = ""; continue;
    }
    if (c === "{") { depth++; i++; prev = "{"; prevWord = ""; continue; }
    if (c === "}") {
      if (tmpl.length && tmpl[tmpl.length - 1] === depth - 1) {    /* the } closing a ${ ... }: back into the template's text */
        tmpl.pop(); depth--;
        const t = tmplText(i + 1);
        if (t.open) { tmpl.push(depth); depth++; }
        i = t.end; prev = t.open ? "{" : "str"; prevWord = ""; continue;
      }
      depth--; i++; prev = "}"; prevWord = ""; continue;
    }
    if (isWord(c)) {
      let j = i + 1; while (j < n && isWord(src[j])) j++;
      /* a number's "." and exponent are part of it (1.5e-3), so "/" after it is always a division */
      /* after a "." it is a property name (x.of / 2 divides), never a keyword */
      prevWord = prev === "." ? "" : src.slice(i, j); prev = "word"; i = j; continue;
    }
    if (c === " " || c === "\t" || c === "\n" || c === "\r") { i++; continue; }
    prev = c; prevWord = ""; i++;                                   /* any other punctuator */
  }
  flush(n);
  return out.join("");
}

/* CSS without its comments (strings kept) */
function shrinkCss(src) {
  const out = []; let i = 0, start = 0; const n = src.length;
  while (i < n) {
    const c = src[i];
    if (c === "'" || c === '"') { let j = i + 1; while (j < n && src[j] !== c) { if (src[j] === "\\") j++; j++; } i = j + 1; continue; }
    if (c === "/" && src[i + 1] === "*") {
      const j = src.indexOf("*/", i + 2); if (j < 0) throw new Error("shrink: a CSS /* comment never closes");
      if (i > start) out.push(src.slice(start, i));
      trimTail(out);
      out.push(src.slice(i, j + 2).replace(/[^\n]/g, ""));
      start = i = j + 2; continue;
    }
    i++;
  }
  if (n > start) out.push(src.slice(start));
  return out.join("");
}

const SKIP = (rel) => rel === "sw.js" || rel.startsWith("passport/kit/") || rel.startsWith("passport/dev/") || rel.startsWith("assets/demos/") || rel.startsWith("assets/vendor/");

function listFiles(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    if (name === ".git" || name === ".github" || name === "node_modules") continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...listFiles(full));
    else out.push(full);
  }
  return out;
}

const root = process.argv[2];
if (!root) {
  console.error("Usage: node .github/scripts/shrink.mjs <folder>");
  process.exit(2);
}
let before = 0, after = 0, count = 0;
const problems = [];
for (const file of listFiles(root)) {
  const rel = relative(root, file).split(/[\\/]/).join("/");
  const ext = extname(file);
  if ((ext !== ".js" && ext !== ".css") || SKIP(rel)) continue;
  const text = readFileSync(file, "latin1"); // latin1 keeps every byte as it is
  let small;
  try {
    small = ext === ".js" ? shrinkJs(text, false) : shrinkCss(text);
  } catch (err) {
    problems.push(`${rel}: ${err.message} (left as it is)`);
    continue;
  }
  if (small.split("\n").length !== text.split("\n").length) {
    problems.push(`${rel}: the line count changed, so it was left as it is`);
    continue;
  }
  writeFileSync(file, small, "latin1");
  if (ext === ".js") {
    const check = spawnSync(process.execPath, ["--check", file], { encoding: "utf8" });
    if (check.status !== 0) {
      writeFileSync(file, text, "latin1");
      problems.push(`${rel}: no longer passed node --check after shrinking, so the original was put back`);
      continue;
    }
  }
  before += text.length;
  after += small.length;
  count += 1;
}
const kb = (n) => Math.round(n / 1024) + " KB";
console.log(`Shrank ${count} files: ${kb(before)} -> ${kb(after)} before gzip.`);
for (const p of problems) console.log("WARNING  " + p);
