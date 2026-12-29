# Shesh Besh Tour

Offline backgammon career game (installable web app): play bots, win coins, enter championships.

Live: https://yoavprod.github.io/shesh-besh-tour/

The paid "best move" hint uses GNU Backgammon's neural-net evaluator, ported to TypeScript
(`src/engine/gnubg.ts`) with GNU Backgammon's own trained weights (`src/engine/gnubg-nets.bin`,
made by `scripts/convert-gnubg-weights.mjs` from `gnubg.weights` in the gnubg 1.08.003 source).
GNU Backgammon is © the GNU Backgammon authors and licensed under GPL-3.0-or-later, so this
project is too; see `COPYING`.

```bash
npm install
npm run dev     # local dev server
npm test        # rules, bots, economy, and the gnubg port checked against real gnubg output
# after editing src/engine/net.wat:  npx -p wabt@1.0.36 -c "node scripts/build-net-wasm.mjs"
```

## Licence

GPL-3.0-or-later, because the analysis engine is a port of GNU Backgammon (see `COPYING`).
Source: https://github.com/YoavProd/shesh-besh-tour

**Before any App Store wrapper:** get legal review first. The gnubg maintainer considers Apple's
App Store terms incompatible with the GPL. iOS distribution is limited to TestFlight internal
testers pending that legal review.

## iOS (TestFlight)

Capacitor 8 wraps the same build in a WKWebView (Swift Package Manager, no CocoaPods; needs Xcode).
The native build has no service worker; everything is bundled, so the app works offline.

```bash
npm run ios:sync   # tsc + vite build --mode native, then cap sync ios
npm run ios:open   # open ios/App in Xcode; pick a team, then Run or Archive
```

