# Never-ship list

Things Shesh Besh Tour will not add, whoever asks and however well they test. Most players' complaints about backgammon apps are about the coin, ad and upsell layer, not missing features. Reviewers say they would rather pay a yearly fee than deal with coins, and Apple rates apps with loot boxes 17+ or 18+.

This extends PE-1: analysis, hints, bot levels, rules and match lengths never cost coins.

If a feature you're about to build matches a line below, stop and raise it first.

## The list

**Economy**
- Coins that gate play: you can always start a game, whatever your balance.
- A rake, or stakes you are forced to accept.
- Daily-bonus caps and reload timers ("come back in 4 hours").
- Loot boxes, spin wheels, chests, battle passes, sticker albums.
- Streak freezes you can buy.
- Cosmetics that expire, or "only today" offers.

**Interruptions**
- Ads of any kind.
- Upgrade prompts at the moment of value: after a win, mid-review, or on a hint.
- Paid or gated chat and emoji.

**Fairness**
- Bots presented as people: every computer opponent is labelled as one.
- Dice tuned for feel or difficulty. Dice come from one seeded source (SH-7) and are uniform.
- Inactivity forfeits or hidden timers against bots.
- A cube action from one tap with no confirmation.
- Confirm buttons that disappear on a timer (fixed by UX-1).

## Audit of the current app (4 Dec 2026)

| Feature | Where | Verdict |
|---|---|---|
| Training: any level, any length, free hints, full analysis | Lobby > Train | OK. This is the free path that keeps coins from gating play. |
| Table stakes (10 to 1,000 coins a point) | `TABLES` in `src/economy.ts` | Allowed for now. You choose the table and see the stake first, and training is always open. The risk is that coins become the main reason to play. |
| Championship entry fees (100 to 50,000) | `TIERS` in `src/economy.ts` | Allowed, for the same reasons as stakes. |
| **Hint price outside training** (1× table stake, 10% of a cup fee) | `hintPrice` in `src/economy.ts`, `askHint` in `GameScreen.tsx` | **Conflicts with PE-1** ("hints never cost coins"). Brought back in commit f1452b7. Product decision needed: either hints are free everywhere, or tables and cups count as "no help" modes where hints are switched off rather than sold. |
| **House loan, "Once a day"** (500 coins when under 50) | `canLoan` / `takeLoan` in `src/economy.ts`, Lobby notice | **Close to a reload timer.** Training stays free, so play is never blocked. Suggestion: drop the daily limit and offer the loan whenever the balance is under 50. |
| Shop: boards, checkers, dice skins bought with coins | `ITEMS` in `src/economy.ts` | OK. Cosmetic only, permanent, no expiry, no random rewards. |
| **Opponent labels** | `GameScreen.tsx` topbar: name + level tag ("Omar · Regular") | **Gap.** Bots have human names and personalities, and nothing on the game screen says it's a computer. Suggestion: tag reads "Bot · Regular". |
| Dice | `DiceSource` in `src/engine/dice.ts` | OK. Seeded and uniform; Review shows actual vs expected (SH-7). |
| Timers | `GameScreen.tsx` | OK. No move clock or forfeit; the only timer is the hold-to-undo gesture. |
| Cube | Double button and cube tap both open a confirm dialog | OK. |
| Ads, loot boxes, passes, streaks, chat | None | OK. |

## Open conflicts in the backlog

- **PE-2** (bonus coins for beating the bot's PR) pays coins for play quality, which pushes coins toward being the point of the game. The research favours non-spendable XP (PE-3). Suggestion: drop PE-2 or fold it into PE-3.
- **Hint price**: see the table above. Decide before shipping more coin features.
