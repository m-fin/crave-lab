# Crave Lab

**Building the software people crave.**

Small, free web apps by Matthew "Frog" Finley, each one built from real posts where people said they wish a tool existed.

Every app or game lives in its own folder and is served at `https://m-fin.github.io/crave-lab/<path>/`.

## Apps

- [Ride Check](https://m-fin.github.io/crave-lab/ride-check/): accept or pass a rideshare offer from its fare, miles, and minutes. Optional pickup miles and minutes are added to the trip, so $/mile, $/hour, and profit after car costs use the total the driver actually drives.
- [Wear Check](https://m-fin.github.io/crave-lab/wear-check/): what to wear now and over a 3, 6, or 12 hour trip window, in one sentence, from the Open-Meteo forecast.
- [BTC Board](https://m-fin.github.io/crave-lab/btc-board/): ad-free Bitcoin board with price, fees, block height, and a halving countdown, including a fullscreen TV mode.
- [Retrograph](https://m-fin.github.io/crave-lab/calc/): calculator with stat tests, distributions, and graphing. Not affiliated with Texas Instruments.

## Games

- [Neon Snake 2084](https://m-fin.github.io/crave-lab/games/neon-snake/): watch AI snakes compete, or play against the bots in the browser. Arrow keys or WASD, a swipe on the play area, or the on-screen arrows on a phone. P, Space, or Pause pauses your game. Your best score stays in the browser.

## Install on your phone or computer

Open [Crave Lab](https://m-fin.github.io/crave-lab/). In Chrome or Edge, choose Install in the address bar or browser menu. On iPhone or iPad, open the page in Safari, tap Share, then tap Add to Home Screen. After the first visit, the home page, apps, and game open offline. Fresh weather and Bitcoin data still need an internet connection.

## Screenshots

<p>
<img src="docs/screenshots/ride-check.png" width="200" alt="Ride Check: a 14.50 fare over 11 miles and 22 minutes rated MAYBE">
<img src="docs/screenshots/wear-check.png" width="200" alt="Wear Check: plain-language outfit advice and a 12-hour strip for New York">
<img src="docs/screenshots/btc-board.png" width="200" alt="BTC Board: price, sats per dollar, block height, fees and halving countdown">
<img src="docs/screenshots/retrograph.png" width="200" alt="Retrograph calculator keypad and screen">
</p>

## Run tests locally

Unit tests run in plain Node. Nothing to install:

```bash
node calc/test.js
node ride-check/test.js
node wear-check/test.js
node btc-board/test.js
node games/neon-snake/test.js
```

- `calc/test.js` checks the calculator: stats, the expression parser, and graphing.
- `ride-check/test.js` checks offer math ($/mile, $/hour, profit after car costs, including optional pickup miles and minutes), the accept/maybe/pass thresholds, and input parsing.
- `wear-check/test.js` checks outfit advice and the hourly strip from a synthetic Open-Meteo forecast. It does not call the network.
- `btc-board/test.js` checks the price and sats formatting, the halving countdown, fee and block-height parsing, which price source is used when one fails, and the TV-mode `?tv=1` query. It does not call the network.
- `games/neon-snake/test.js` checks movement, collisions, food, scoring, game over, that the bots never reverse or step into a wall or body when a safe move exists, which way a swipe turns, and how the saved best score updates.

Each file prints `PASS` or `FAIL` per check. The process exits `0` when every check passes and `1` when any fail. The same five commands run in GitHub Actions on pull requests and on pushes to `main`.

An accessibility check loads the landing page, all four apps, and Neon Snake 2084 in headless Chrome, at phone (390 px) and desktop
(1280 px) widths, and runs [axe-core](https://github.com/dequelabs/axe-core) (WCAG 2 A/AA and best practices).
Third-party API calls are stubbed, so it runs offline. It runs in CI too:

```bash
npm i --no-save puppeteer-core axe-core
node tools/a11y-check.mjs
```
