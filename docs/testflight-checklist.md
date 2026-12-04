# TestFlight checklist (internal testers)

> **Warning: internal testers only.** Distribute this build only to members of your App Store Connect
> team. External TestFlight testing or any App Store release needs legal review first, because the
> GNU Backgammon engine (GPL-3.0-or-later) is included in the app and the gnubg maintainer considers
> Apple's App Store terms incompatible with the GPL. See `README.md` and `docs/ios-native-plan.md`.

Bundle ID: `io.github.yoavprod.sheshbesh`

## One-time setup

1. Enroll in the Apple Developer Program as an individual. It costs $99/year. Approval can take
   roughly 24-48 hours, so start this first.
2. Install Xcode from the Mac App Store.
3. Point the command-line tools at Xcode and open it once to finish its first-run setup:
   ```bash
   sudo xcode-select -s /Applications/Xcode.app/Contents/Developer
   open -a Xcode
   ```
4. In Xcode, go to Settings > Accounts and sign in with the Apple ID enrolled in the developer program.

## Build and open the project

5. From the project folder, sync the web build into the native project and open it:
   ```bash
   npm install
   npm run ios:sync
   npm run ios:open
   ```
   `ios:sync` builds the web app and copies it into the iOS project. Re-run it after every web change.

## Signing

6. In Xcode, select the app target and open Signing & Capabilities.
7. Tick "Automatically manage signing" and choose your developer team.
8. Confirm the bundle identifier is `io.github.yoavprod.sheshbesh`.

## App Store Connect record

9. Sign in to App Store Connect and go to My Apps > + > New App.
10. Fill in the required fields, using the bundle ID above. Create the record only once.

## Version and build number

11. In Xcode, set the version (marketing version) and increase the build number for every upload.
    App Store Connect rejects a build number it has already seen.

## Archive and upload

12. In Xcode, set the run destination to "Any iOS Device (arm64)".
13. Choose Product > Archive and wait for the archive to finish.
14. In the Organizer, choose Distribute App > App Store Connect > Upload, and follow the prompts.
15. Wait for App Store Connect to finish processing the build. It can take a while and may send an email
    when it is ready.

## Add internal testers

16. In App Store Connect, open the app, go to TestFlight, and add internal testers.
    Internal testers must be members of your App Store Connect team, up to 100 people.
17. Add the new build to the internal testing group.
18. Internal testing does not require a beta app review.
19. Testers install the TestFlight app on their iPhone, accept the invitation, and install the build from there.

## Acceptance test on the iPhone

20. Turn on airplane mode.
21. Open the app and play a full game against the bot.
22. Request a hint and confirm it appears.
23. Open the review / blunder log and confirm it loads.
24. Force-quit the app, relaunch it, and confirm the coins are still there.
25. Turn airplane mode off. Only report the build as good if every step above passed.
