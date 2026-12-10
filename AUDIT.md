# Shesh Besh Tour: overnight audit (Dec 10-11, 2026)

Baseline: `origin/main` @ `5a20d3f` ("Review: share your game with a link (#39)"). `npm ci`, `npm test` (281 passed) and `npm run build` are green.
Method: dev server + headless Chromium (Playwright), guest profile, Rookie training game, resign into review. Viewports 390x844 (phone), 844x390 (phone landscape), 1440x900 (desktop). Screenshots: `review/shots-dec10/audit/`. Touch targets measured with `getBoundingClientRect` on the phone viewport. No console errors on any screen at any viewport.
Research inputs: `~/Personal/reports/Backgammon Galaxy *.md` (strengths and gaps, beloved features, offline pro tickets). Their main points: keep the play, review, mistake-list loop; strip clutter, coins and timers; large text and undo; calm home screen; guest play; visible dice fairness.

## Top 10 UX pain points

| # | Screen | Viewport | Issue |
|---|--------|----------|-------|
| 1 | Login / first launch | all | A "Welcome, sign in" modal covers the whole app before the player has seen anything. The way out ("Continue as guest") is a 16px-tall text link at the bottom (<44px target) under the primary email button. Worst possible first 10 seconds for a casual player. |
| 2 | Play | phone | First tab opens on an empty "Blunder log" tile (nothing to show yet) above four tables. There is no single obvious "Play" button. Training, the gentle way in, is behind a segmented toggle that is itself 34px tall. |
| 3 | Game, hint open | landscape | The left panel is a narrow column: hint explanation is cut off mid-sentence ("...builder into play to make your key"), and the Hint / Play it buttons are squeezed. The only copy that explains the move is the part that gets clipped. |
| 4 | Game | desktop | The board fills the viewport but the side panel text is about 8px and the panel is a thin strip. Hint text, pips and status are barely readable. |
| 5 | Play / Tour / Learn / Shop / Me | desktop | Every lobby tab is a phone-width column floating in a 1440px canvas, with the tab bar centred at the bottom. Works, but wastes the screen and looks unfinished next to the board. |
| 6 | Play | landscape | The tab rail leaves a ~300px-tall content area; the Tables list is cut off after the first row and the Training / Competitive toggle plus Blunder log take half the visible height. |
| 7 | Game | phone | The bot's turn is a static "Gil is thinking..." with an ellipsis and no way to speed up bot play. Early games feel slow for a patient-but-casual player. No game-speed setting exists. |
| 8 | Me (settings) | phone | Many controls are under 44px: "Sign in" 82x32, segmented Left/Right 29px tall, text-size buttons 29px tall, selects 35px, "Source code" and "Licence" links 16px. Hard for older thumbs, which is the stated audience. |
| 9 | Play / Learn | phone | Segmented tabs (Competitive/Training 34px, Basics/Advanced 32px) are under 44px; shop price pills are 33px tall (not tappable, but they look like buttons). |
| 10 | Game over | phone | After a game, only the single last game can be reviewed. Starting another game overwrites it, so there is no history to come back to. Also "New sequence" and "Replay with same dice" are jargon to a casual player. |

Checked and fine: no console errors; resign dialog and game-over dialog fit in all three viewports; review screen fits in landscape; game screen buttons (Hint, Double, Roll, Play it) are at least 44px; tab bar buttons are at least 44px.

## Top 8 missing capabilities

| # | Capability | Size | Notes |
|---|------------|------|-------|
| 1 | Game history: keep the last 10 finished games and open any for review | M | Galaxy's praised loop is play, review, mistake list. Today only the last game survives. |
| 2 | Game speed setting (bot think time, dice and checker animation: Relaxed / Normal / Quick) | S | Fixes pain point 7; small settings change plus a delay multiplier. |
| 3 | Dark theme (follow system, with a manual override) | M | Large CSS-variable pass over lobby, board and review; the board is already dark. |
| 4 | Haptics (dice, hit, bear-off) on iOS via Capacitor, with a setting | M | Needs a Capacitor plugin and care around the "no new native deps" constraint; web has no equivalent. |
| 5 | Pass-and-play (two humans, one device) | L | Family play is a plausible unmet need in the research; touches turn flow, hints, review attribution. |
| 6 | Desktop lobby layout (two-pane: menu left, content right) | M | Fixes pain point 5; mostly CSS plus a media query. |
| 7 | Per-game luck summary on the game-over card (dice fairness at a glance) | S | `dice-stats.ts` exists and powers the dice card; surface a one-line summary on game over. |
| 8 | Daily positions / "puzzle of the day" from the player's own blunder log | M | Builds on the existing Drill; calm, no streak pressure. |

## Picked for tonight

1. **Polish:** first-run welcome gets a full-size "Play as guest" button (pain point 1).
2. **Polish:** landscape game side panel no longer clips the hint (pain points 3 and 4).
3. **Polish:** Play tab leads with a "Play now" button, hides the empty blunder log, and segmented tabs reach 44px (pain points 2, 9).
4. **Capability:** game speed setting (capability 2, pain point 7).
5. **Capability:** game history, last 10 games (capability 1, pain point 10).
