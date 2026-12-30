// Makes the copy of Low Orbit that lives inside Claude as an artifact (Kelbo, 30 Dec 2026).
// Run: node .github/low-orbit/pack.mjs /tmp/low-orbit-copy
// The site's page stays the main version. The copy is the same files, with what an artifact can't have taken out: the
// visit counter, zipped files, ?v= numbers, links out of the folder and this site's security policy (Claude has its own).
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';

const site = join(dirname(fileURLToPath(import.meta.url)), '../..'), out = process.argv[2], LIVE = 'https://longlight.games/';
if (!out) throw new Error('Say which folder to write to');
rmSync(out, { recursive: true, force: true }); mkdirSync(join(out, 'vendor'), { recursive: true });
cpSync(join(site, 'low-orbit'), out, { recursive: true });
cpSync(join(site, '.github/low-orbit/thumb.jpg'), join(out, 'thumb.jpg')); // its picture in the list of artifacts

const files = d => readdirSync(d, { withFileTypes: true }).flatMap(f => f.isDirectory() ? files(join(d, f.name)) : join(d, f.name));
for (const f of files(out)) if (f.endsWith('.gz')) { writeFileSync(f.slice(0, -3), gunzipSync(readFileSync(f))); unlinkSync(f); }
for (const f of files(join(out, 'js'))) writeFileSync(f, readFileSync(f, 'utf8').replace(/\?v=\d+/g, '').replaceAll('.bin.gz', '.bin').replaceAll('href="../lab.html"', `href="${LIVE}lab.html"`));

let html = readFileSync(join(out, 'index.html'), 'utf8');
const swap = (what, by) => { if (!html.match(what)) throw new Error('Not in the page any more: ' + what); html = html.replace(what, by); };
swap(/<!--[^]*?-->\s*(?=<meta http-equiv="Content-Security-Policy")/, '');
swap(/<meta http-equiv="Content-Security-Policy"[^>]*>\n/, '');
swap(/<title>.*?<\/title>/, `<title>Low Orbit</title>
<link rel="artifact-thumbnail" href="thumb.jpg">
<meta name="claude:search" content="Explore six space stations in 3D: the ISS, Mir, Skylab, two Salyuts and Tiangong, each over a moving Earth. Turn them, slice them open, float inside from room to room, watch them being built, and read about the real crews. Dark, realistic space scenes with cards like postage stamps. A 3D model viewer, space museum and astronaut encyclopedia.">`);
swap(/<link rel="canonical"[^>]*>\n/, ''); html = html.replace(/<meta (property="og|name="twitter)[^>]*>\n/g, '').replace(/<link rel="(icon|apple-touch-icon)"[^>]*>\n/g, '');
swap(/<script defer src="https:\/\/static\.cloudflareinsights\.com[^]*?<\/script>\n?/, '');
swap('<script type="importmap">', `<script>self.LIVE = '${LIVE}low-orbit/'; // this is the copy inside Claude: see js/handy.js</script>\n<script type="importmap">`);
for (const [, v] of html.matchAll(/\.\.\/assets\/vendor\/([\w.-]+)/g)) cpSync(join(site, 'assets/vendor', v), join(out, 'vendor', v));
html = html.replaceAll('../assets/vendor/', './vendor/').replace(/\?v=\d+/g, ''); writeFileSync(join(out, 'index.html'), html);

const all = files(out), left = all.filter(f => /\.(js|html)$/.test(f) && !f.includes('vendor') && /cloudflareinsights\.com|\.gz['"`]|["'(]\.\.\/(?!tex|sound)/.test(readFileSync(f, 'utf8')));
if (left.length) throw new Error('Still points outside the copy: ' + left.join(', '));
const list = all.map(f => ({ as: relative(out, f), path: f })); writeFileSync(out.replace(/\/$/, '') + '.json', JSON.stringify(list));
console.log(list.length, 'files,', (all.reduce((n, f) => n + statSync(f).size, 0) / 1048576).toFixed(1), 'MB; the list for publish_files is in', out + '.json');
