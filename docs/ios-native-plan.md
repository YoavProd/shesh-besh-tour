# iOS native app (TestFlight) plan

Goal: an iPhone in airplane mode plays Shesh Besh Tour exactly like the web version, with the
gnubg neural net running on the device.

## Decisions

- **Wrapper, not a rewrite.** Capacitor 8 hosts the existing Vite/Preact build in a WKWebView. The
  bots, rules and the gnubg port (TypeScript in a Web Worker, weights in `gnubg-nets.bin`) run
  unchanged on the device, so the game plays the same as the web version. A SwiftUI or Core ML
  rewrite would risk that parity for no gain in the first release.
- **Everything ships in the bundle.** `dist/` is copied into the app at build time, so the app
  makes no network calls to play. The only network use is opt-in analytics, which queues offline
  and fails silently.
- **gnubg / GPL.** The full engine is included. Distribution is limited to TestFlight internal
  testers. Get legal review before any external TestFlight group or App Store release (see README).
- **Base:** branch `ios-native`, cut from `premium-design-system`.

## Phases

1. **Native build mode** (no Xcode needed)
   - `vite build --mode native` turns off VitePWA and the service-worker reload for the native
     build only. The web/PWA build stays byte-for-byte the same in behaviour.
   - Add Capacitor (`@capacitor/core`, `@capacitor/cli`, `@capacitor/ios`) and
     `capacitor.config.ts` with `webDir: 'dist'`. Generate `ios/` with SPM (no CocoaPods).
   - Info.plist: display name, all orientations (the manifest uses `orientation: any`),
     `ITSAppUsesNonExemptEncryption = NO`, and a status bar style that matches the dark theme.
   - External links (`target=_blank`) open in Safari, not inside the app.
   - npm scripts: `build:native`, `ios:sync`, `ios:open`.
2. **Assets**: a 1024×1024 opaque app icon generated from `public/icon.svg`, and a launch screen
   colour that matches `background_color`.
3. **Simulator verification** (needs Xcode), with the Mac's network turned off:
   - a full game against a bot
   - a hint that returns a move (the Worker and the `.bin` load under `capacitor://`)
   - a review, the blunder log and a drill
   - kill and relaunch the app, and the coins and save are still there (localStorage)
   - opt-in analytics fails silently
   - a short screen recording as proof
4. **TestFlight** (needs an Apple Developer Program membership)
   - Sign in to Xcode and choose a team.
   - Create the App Store Connect record. Bundle ID: `io.github.yoavprod.sheshbesh`.
   - Archive, upload, and add internal testers.
   - Final test: on an iPhone in airplane mode, install from TestFlight and play.

## Owners

- Phase 1: Sonnet subagent (medium effort), reviewed by Opus.
- Phase 2 and the TestFlight checklist: Haiku subagent (low effort), reviewed by Opus.
- Phases 3–4: Opus runs and verifies. Steps that need your Apple account are yours.
