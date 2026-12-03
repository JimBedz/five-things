# Five Things — project handoff

Context for Claude Code. Save this as `CLAUDE.md` in the root of the `five-things` repo so it loads automatically.

## What it is
Five Things is a phone-first multiplayer party game for 2–10 players. Each player plays on their own phone in a normal browser, with no account and no app install.

1. Everyone writes 5 "things." A thing can be a word, an activity or a moment, like "chocolate" or "Tuesday afternoon on a rainy day." Alternatively, the host deals random things from a built-in deck.
2. The things are shuffled and dealt so that **nobody receives any of their own**.
3. Each player ranks their 5 things from most liked to least liked. If situations are on, they rank them while imagining a situation they were given.
4. The game plays one round per player. Everyone else guesses that player's order, and each guess scores **1 point per position that matches**. The host reveals the order, and scores accumulate. The game ends with final scores and a "play again with the same players" option.

## Where things live
- **Repo:** `JimBedz/five-things` (public). The whole app is **one file: `index.html`** at the repo root.
- **Hosting:** GitHub Pages, deployed from branch `main`, folder `/ (root)`. The live site is https://jimbedz.github.io/five-things/
- **Backend:** Firebase project `five-things-2c2c1`. It is deliberately separate from the Gymbiote project, because Anonymous auth is enabled here.
  - Auth: **Anonymous** sign-in is enabled. `jimbedz.github.io` is an authorized domain.
  - Firestore rules (published):
    ```
    rules_version = '2';
    service cloud.firestore {
      match /databases/{database}/documents {
        match /{document=**} { allow read, write: if false; }
        match /fivethings/{rest=**} { allow read, write: if request.auth != null; }
      }
    }
    ```
  - The web API key is in `index.html` (`FIREBASE_CONFIG`). That's normal for Firebase web apps. The key is restricted in Google Cloud Console to HTTP referrers `https://jimbedz.github.io/*` and `https://five-things-2c2c1.firebaseapp.com/*`. GitHub's secret-scanning alert for it was dismissed as a false positive. **If you serve the app locally against real Firebase, you'll need to add a localhost referrer to that key.**
- **Deploy:** commit and push `index.html` to `main`. Pages updates in about 1 minute. There's no build step.

## Tech
- Plain HTML/CSS/JS, with no framework and no bundler.
- Firebase **compat** SDK 10.12.2, loaded from gstatic (`firebase-app-compat`, `firebase-auth-compat`, `firebase-firestore-compat`).
- Rendering uses a tiny `h(tag, props, ...children)` DOM builder. Every user or shared string goes in through text nodes, never through innerHTML. `render()` rebuilds `#app` from the state object `S`. It preserves focus, selection and scroll across re-renders, and draft input values live in `S`.
- Fonts are Bricolage Grotesque (display) and Figtree (body) from Google Fonts.
- Colors are CSS tokens on `:root`, with light and dark variants. After Dark mode sets `data-mode="afterdark"` on `<html>`, which swaps in a night-club palette.
- `localStorage` holds `ft_pid`, a random per-device player id, and `ft_name`. Every access is wrapped in try/catch.

## Data model (Firestore)
```
fivethings/{CODE}                      game state doc (4-char code; written mostly by the host)
  gameId, phase, hostId, round, order[], deals{pid:[itemId]}, items{itemId:{t,a}},
  situations{pid:text}, settings{mode,source,situations}, createdAt
fivethings/{CODE}/g/{gameId}/players/{pid}   {name, joinedAt, items?[5 strings], ranking?[5 itemIds]}
fivethings/{CODE}/g/{gameId}/guesses/{targetPid}__{guesserPid}   {target, guesser, round, order[5 itemIds]}
```
- `phase` runs `lobby → writing → ranking → guessing ⇄ reveal → final`. When `settings.source == "random"`, the writing phase is skipped.
- `order` is the list of players in the game. It's fixed at start, shuffled again when guessing begins, and has one round per entry.
- "Play again" and "Start a new empty game" create a new `gameId` under the same code. They copy players over for play-again, then best-effort delete the old game's docs.
- Item ids: written things are `{authorPid}_{0-4}` and random things are `x{k}_{i}` with `a: null`.
- Scores aren't stored. `totals()` computes them from rankings and guesses for every round revealed so far.

## Key functions in index.html
- `dealThings(order, players)`: random shuffle that retries until no one holds their own item, with a deterministic fallback. It's been tested with 2, 3, 5 and 10 players.
- `randomDeal(order)`, `pickSituations(order)`: deal from `PACKS[mode]`.
- `PACKS.classic` / `PACKS.afterdark`: each has `examples` (placeholders), `things` (about 100 and 70), and `situations` (about 30 and 24). After Dark content is suggestive adult party-game material (drinking, dating, innuendo) and is **not explicit**. Keep it that way.
- Host transitions: `hStart`, `hDeal`, `hGuess`, `hReveal`, `hNext`, `playAgain`, `resetGame`, `takeHost`, `setSetting`. The host sees a fixed bottom bar with the next action, plus "leave out the players who aren't done" escape hatches.
- `picker(key, ids, initial)`: tap-to-rank UI used for both ranking and guessing. It auto-places the last item.
- Lock-in notices: `toast()`, `noticePlayers()`, `noticeGuesses()` compare consecutive snapshots and skip the first one. They fire on join, five locked, ranking locked and guess locked, and show "Everyone's waiting on you" when you're the last player.
- Rejoin: a new device can tap "I'm {name}" to claim an existing player id.

## Testing
`test/` holds a local harness that runs full games without real Firebase:
- `fakefb.js`: a stand-in for the Firebase compat API (doc/collection get/set/update/delete/onSnapshot, polling a local server).
- `server.js`: serves `../index.html` and an in-memory store on http://localhost:8765.
- `play.test.js`: Playwright plays a whole 3-player game across three phone-sized browser contexts. It intercepts the gstatic Firebase scripts with `fakefb.js`. Run it with `node play.test.js random` (After Dark + random things) or `node play.test.js players` (Classic + written things). It logs dealt things, situations, every notice each player saw, the winner and any page errors. Screenshots go to `test/shots/`.

Setup: `npm i -D playwright && npx playwright install chromium`, then `node test/server.js &` and `node test/play.test.js random`.

## Known limits and ideas
- Security is "any signed-in anonymous user can write any game." That's fine for friends, but someone with a code could mess with that game. Tightening it would mean tying player docs to `request.auth.uid` and limiting state writes to the host's uid. Rejoin-by-name would then need rethinking.
- Old games are never pruned beyond the cleanup done on play-again. A scheduled cleanup or TTL policy on `createdAt` would help.
- With 3 players, hands mostly come from the same one or two authors. That can't be avoided.
- There's an earlier Claude-artifact version of the game, built on Claude's own sync, but it's frozen. This repo is the live one.

## App guest client and privacy page (added 2026-12-03)
The Five Things **app** (React Native, in the private `gymbiote-workspace`
repo, `apps/five-things`) lets guests without the app join from a browser.
That browser client is published here:
- `play/` is the app's web export, built with
  `pnpm --filter five-things export:pages` (base path `/five-things/play`)
  and copied over as-is. Live at https://jimbedz.github.io/five-things/play
  once this branch is merged to `main`. Do not edit it by hand; rebuild.
- `.nojekyll` stops GitHub Pages from running Jekyll, which silently drops
  folders starting with `_` (the export keeps its code in `play/_expo/`).
- `privacy.html` is the privacy policy the App Store and Google Play
  listings link to. Replace `CONTACT_EMAIL_TODO` before submitting.
- The app uses its own namespace in the same Firebase project
  (`fivethings/v2/...`); the web game above (`index.html`,
  `fivethings/{CODE}`) is untouched. The app's Firestore rules file
  (`apps/five-things/firestore.rules` in the workspace) covers both and
  keeps this game's access exactly as before.
- How to reverse: delete `play/`, `.nojekyll` and `privacy.html`.
