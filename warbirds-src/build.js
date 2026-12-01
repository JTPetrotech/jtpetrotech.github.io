/*
 * Builds Warbirds into one self-contained page.
 *
 *   node warbirds-src/build.js
 *
 * warbirds.html is the source. The one thing filled in is the controller
 * menu helper: the /*PADNAV*\/ marker becomes the Arcade's master copy,
 * hub/src/padnav.js, so a fix there reaches this game on the next build.
 * The result is warbirds/index.html, served at /warbirds/.
 */
const fs = require('fs');
const path = require('path');

const DIR = __dirname;
const src = fs.readFileSync(path.join(DIR, 'warbirds.html'), 'utf8');
const padnav = fs.readFileSync(path.join(DIR, '..', 'src', 'padnav.js'), 'utf8');

if (!src.includes('/*PADNAV*/')) throw new Error('warbirds.html has no /*PADNAV*/ marker');
const out = src.replace('/*PADNAV*/', () => padnav);

/* Same rule as the rest of the Arcade: nothing fetched from anywhere. The one
   allowed import is the Arcade's own account sync, by absolute path. */
const external = out.match(/(?:src|href)\s*=\s*["']https?:\/\/[^"']+/gi);
if (external) throw new Error('warbirds would load from outside: ' + external.join(', '));

const dest = path.join(DIR, '..', 'warbirds');
fs.mkdirSync(dest, { recursive: true });
fs.writeFileSync(path.join(dest, 'index.html'), out);
console.log('warbirds/index.html  ' + Math.round(out.length / 1024) + ' KB');
