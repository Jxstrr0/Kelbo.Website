// Sends a short list of commands to the playtest daemon and prints what the screen shows after.
//
//   node .github/playtest-otr/do.cjs otr '<command>; <command>; ...'
//
// Commands (separate with ";"):
//   open                 load the game fresh          reload        reload the page (saves stay)
//   tap "Words"          tap the thing that says so   tapxy 195 600 tap a spot on the screen
//   tapsel <css>         tap by CSS selector          swipe x1 y1 x2 y2 [ms]  drag a finger
//   set <label or #id> | <value>    move a slider or pick from a list
//   fill <css> | <text>  type into a box              key Enter     press a key
//   scroll 500           scroll down (minus for up)   top           back to the top
//   wait 1500            wait in milliseconds (max 60000)
//   shot <name>          save a picture to shots/ (then Read the file to see it)
//   errors               print and clear console errors
//   size 360 740         change the screen size (844 390 for landscape)
//   look                 print the screen now         more          longer text in the printout
//   quiet                don't print the screen at the end
//   js <expression>      run in the page              pw <code>     run Playwright code with `page`
//   pickfile <name>      give the game's file picker a ready-made backup file from fixtures/
'use strict';
const http = require('http');
const [game, ...rest] = process.argv.slice(2);
const script = rest.join(' ');
if (!game || !script) { console.error('usage: do.cjs otr "<commands>"'); process.exit(2); }
const req = http.request({ host: '127.0.0.1', port: 4790, path: `/?game=${encodeURIComponent(game)}`, method: 'POST' }, (res) => {
  res.setEncoding('utf8');
  res.pipe(process.stdout);
});
req.on('error', (e) => { console.error(`daemon not reachable (${e.message}). Is the daemon running?`); process.exit(1); });
req.end(script);
