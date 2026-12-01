# The Arcade

A front door for the browser games: one page, two links, nothing to install.

Live: **https://jtpetrotech.github.io/**

- **[Top Shelf](https://jtpetrotech.github.io/top-shelf/)** — 3D hockey. Five a
  side on ice, four on roller, career mode, two players on one screen.
- **[Side Pot](https://jtpetrotech.github.io/poker-pages/)** — play-money
  No-Limit Hold'em, peer to peer, no server in the middle.
- **[Outpost Zero](https://jtpetrotech.github.io/outpost-zero/)** — low-poly
  first-person shooter. Solo against bots, or online team deathmatch with a
  four-letter match code (peer to peer, like Side Pot). Eight guns with mods,
  five maps. Source is `outpost-zero-src/`; run `node build.js` there to
  rebuild `outpost-zero/index.html`.
- **[Ultimate Tag](https://jtpetrotech.github.io/ultimate-tag/)** — top-down
  elimination tag. Whoever is It when the clock runs out is gone. Against bots,
  in Team Duel (three of yours against three of theirs, one-on-one 20-second
  chases), or online with up to eight friends by match code (peer to peer,
  like Side Pot; the host's tab runs the match). Wins pay coins for upgrading
  players or opening packs. Source is `src/ultimate-tag/index.html`; the hub's
  own `node build.js` builds it, inlining PeerJS from
  `outpost-zero-src/vendor/` through the `<!--PEER-->` marker.
- **[Warbirds](https://jtpetrotech.github.io/warbirds/)** — side-on propeller
  dogfighting. Waves of fighters, bombers and flak, an ace every fifth wave, a
  hangar of planes and upgrades, two players on one screen. Source is
  `warbirds-src/warbirds.html`; run `node warbirds-src/build.js` to rebuild
  `warbirds/index.html` (it inlines `src/padnav.js`).

## Accounts

A name and a password, no email and no Google. One account covers every game
on the shelf, because every game is served from `jtpetrotech.github.io` and a
browser treats that as one place: signing in on the Arcade *is* signing in to
Side Pot and Top Shelf, with nothing to pass between them.

The code is in `account/`. Every game on the shelf is wired in: sign in on the
Arcade and your progress in each game is kept in your account.

### Saved progress

`account/sync.js` does it without the games knowing. Each game already keeps
its progress in localStorage; it names the keys (`syncGame('big-turbos',
['bigturbos_v1'])`) and sync.js keeps a copy of them in the account, and puts
the account's copy back when somebody signs in.

| game | id | keys kept |
|---|---|---|
| Top Shelf | `top-shelf` | `ts_save_v1`, `sa_tut` |
| Side Pot | `poker` | `pn.profile.v1` (vault), `pn.friends.v1`, `pn.look.v1` |
| Big Turbos | `big-turbos` | `bigturbos_v1` |
| Outpost Zero | `outpost-zero` | every `oz_` key |
| Warbirds | `warbirds` | `warbirds_v1` |
| Ultimate Tag | `ultimate-tag` | `utag_v1` |

- **First sign-in** keeps what you played as a guest: it becomes the account's.
- **Signing out** puts the guest's own progress back, so the next person on the
  device never picks up yours. A new account starts from the guest's progress,
  never from another account's.
- **Signing in** puts that account's progress in place. Games read their save
  once when they start, so the page reloads once when the save changes.
- Changes are sent every couple of seconds and when the tab is hidden or closed.

Firebase is switched on (project `the-arcade-977e1`), so accounts and progress
follow a player to any device they sign in on.

Opened anywhere other than the live site - a memory stick, a Pi - the import of
`/account/sync.js` fails quietly and each game runs exactly as before.

### Two modes

| | where accounts live | follows you to another device |
|---|---|---|
| **device** | this browser | no |
| **cloud** (live: `the-arcade-977e1`) | a Firebase project | yes |

The screens, the rules and the error messages are identical either way, so
switching over changes no behaviour. **Device mode is what a static site can
honestly do on its own** - GitHub Pages hands out files and nothing else, so
there is no one to check a password or hold a profile. The panel says "saved
in this browser only" out loud rather than letting anyone assume otherwise.

The password is kept as a salted SHA-256 rather than as itself, which keeps it
off the screen of anyone reading storage. That is tidiness, not security:
whoever is holding the device could clear the lot and make a new account
anyway. There is nothing here worth guarding beyond a chip balance.

### How it was switched on (free Spark plan, no card)

Done once, in the Firebase console, as project **The Arcade**
(`the-arcade-977e1`). Kept here in case it ever has to be done again.

1. <https://console.firebase.google.com> -> **Add project**. Any name. Decline
   Google Analytics; nothing here uses it.
2. **Build -> Authentication -> Get started -> Email/Password**, turn the
   first toggle on, **Save**. (Names are turned into addresses behind the
   scenes - see below - so this is the right provider even though nobody is
   typing an email.)
3. **Build -> Firestore Database -> Create database**, a location near you,
   start in **production mode**.
4. **Rules** tab, paste this, **Publish**:

   ```
   rules_version = '2';
   service cloud.firestore {
     match /databases/{database}/documents {
       match /players/{uid} {
         allow read: if request.auth != null;
         allow write: if request.auth != null && request.auth.uid == uid;
       }
     }
   }
   ```

   This is what actually protects the data: anyone signed in can read a
   profile, only you can write your own.
5. **Project settings** (the gear) -> **Your apps** -> the `</>` web icon.
   Register the app and copy the `firebaseConfig` object.
6. Paste those six values into `account/config.js`, run `node build.js`, commit.
7. **Authentication -> Settings -> Authorized domains** -> add
   `jtpetrotech.github.io`, or the live site is refused.

The config values are public by design. They name the project, they do not
open it.

Side Pot (`poker-pages/firebase-config.js`) and Top Shelf (`CLOUD_CONFIG` in
`parts/49-cloud.js`) each have an older sign-in of their own that is left
blank on purpose. Their progress goes through the Arcade account instead, via
`account/sync.js`; filling those in would put a second, separate sign-in
screen in front of players.

The tests never touch the live project: `test/run.js` sets
`ARCADE_DEVICE_ONLY` so the account code stays in device mode.

### Names are not email addresses

Firebase signs people in by email, and asking for an email is the thing being
avoided, so `jake` is turned into `jake@arcade.invalid` before it is sent.
`.invalid` is reserved by RFC 2606 and can never be a real domain, so these
cannot collide with anybody's actual mail or be written to by accident. One
constant in `account/names.js` if it ever has to change.

Two consequences:

- **Names are unique across the Arcade**, free of charge - Firebase refuses a
  second account with the same address.
- **There is no "forgot my password"**, because there is nowhere to send a
  reset to. Changing one you know is in the panel. For one nobody knows, the
  account has to be fixed from the Firebase console under
  **Authentication -> Users**.

Names are folded to lower case, so `Jake` and `jake` are one account. Letters,
numbers and underscores, 3 to 16, starting with a letter.

### Using it from a game

```js
import * as account from 'https://jtpetrotech.github.io/account/arcade.js';

await account.start();
account.onAccount((who) => {            // now, and on every change
  console.log(who ? who.name : 'signed out');
});

const saved = await account.load('poker');   // just this game's data
account.save('poker', { vault: 12000 });     // debounced, returns at once
```

Each game gets its own corner of one document, so a player is one read rather
than one per game and no game can tread on another's data. Writes are held for
a moment and the last one wins: a chip balance changes on every bet and one
round trip per chip would be slow and pointless.

## Why this repo is named the way it is

GitHub serves a repository called `<username>.github.io` at the root of your
Pages domain. That is what makes this the hub: both games already live
underneath it as paths, so one address covers everything.

## Building

`index.html` is generated, not hand-edited. Source is `src/index.html`.

```
node build.js
node test/run.js
```

The build inlines the web fonts (reusing the ones Top Shelf already embeds) so
the finished page has no external references at all, and says so loudly if a
page ever grows one. The one exception is deliberate: once a Firebase project
is configured, `account/arcade.js` fetches the Firebase code the first time
somebody signs in. Nothing is fetched before that, so an Arcade with no
project configured still loads nothing from anywhere.

`node test/run.js` covers the account layer - the name and password rules, the
device store, and signing up, saving, signing out and coming back. The rest of
the page is markup the build already vouches for.

## Adding a third game

Copy one of the `<a class="game">` blocks in `src/index.html`, change the
href, the name, the blurb and the `--accent` colour, drop in an inline SVG for
the art, and rebuild. The grid handles any number of cards.
