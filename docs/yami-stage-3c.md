# Yami Stage 3c • Narrow planner

2026-12-13 · Review only · [Frozen protocol f096b02](https://github.com/ElTomiHub/tomtom-tcg-playmat/blob/f096b02a3c3589e6309630e92682aec332c971a0/docs/yami-stage-3c-protocol.md) · [Engine ae24725](https://github.com/ElTomiHub/tomtom-tcg-playmat/commit/ae24725d67d486da9c4831bf152f2034cb523488) · [Decision CSV](https://raw.githubusercontent.com/ElTomiHub/tomtom-tcg-playmat/yami-phase-2b-stage-1/docs/yami-stage-3c-decisions.csv) · [Report, changelog and code in one file](https://raw.githubusercontent.com/ElTomiHub/tomtom-tcg-playmat/yami-phase-2b-stage-1/docs/yami-review-latest.txt)

## Verdict

**Hold for review. The whole-game screen passed. The decision test failed for Energy Switch transfers.** The pooled uplift was +6.2 percentage points, 95% CI +2.7 to +9.8. The protocol requires a positive lower bound in each family as well. Knockouts without transfers met that requirement. Transfers did not. We left the tested policy unchanged after seeing the results.

The win gains are concentrated in Hisui. Its 434 changed decisions produced 923 extra wins over paired continuations. The other 286 decisions combined lost 25 wins, or −0.4 points [−4.8, +4.0]. This is an exploratory breakdown. It helps explain why the overall estimate cannot justify every override.

## Play the review build

1. [Download Yami-3c.zip](https://raw.githubusercontent.com/ElTomiHub/tomtom-tcg-playmat/yami-phase-2b-stage-1/docs/Yami-3c.zip), extract it, and open **Yami-3c.html** in a desktop browser. No installation or sign-in is required. The single-file build includes the five study decks. Card artwork and decorative images can still use the internet.
2. Look for **Yami 3c · ae24725** at matchup selection. Choose decks, style and difficulty, then choose who starts or flip the coin. The default matchup is Hisui Legends against 4 Seasons Djin at Master.
3. Use the Hub's usual recording export after play. New JSON recordings include `buildLabel: "Yami 3c"`, `hubVersion: "v2.0"`, the full engine commit `ae24725d67d486da9c4831bf152f2034cb523488` and difficulty, style and planner flags. Casual has planner off.

This is a local match preview. It excludes account sync, online duels and collection integrations. The engine script matches the review HTML exactly. The integration harness loaded the extracted preview, started five matchups across all three tiers, and verified the stamp and flags. Chrome and Edge did not return a rendered page here and the in-app browser could not reach the local server. The visual layout and a manual browser export remain unverified.

## Implementation and scope

The planner starts from Stage 3 **67063aa**. The Git history retains the 3b studies and independent flow-test fix. The code diff in the reviewer packet is against the previous review head **5d00b26**.

- Keep the no-undo check ahead of tier selection on every tier. The safety floor, existing priority and deck rules, and difficulty policy are unchanged. Casual has no planner. Competitor still has two actions. Master has four and checks visible replies.
- Filter offers **before ranking**. A real Energy Switch donor qualifies a sequence. Other lines must project a knockout. Bare retreat → attack is excluded even for a KO. A longer line may still retreat when it transfers Energy or projects a KO. Search stays with the original deck rules. Its unused planner budget is not reassigned.
- Stage 3's strict score improvement over the fallback still applies. No 40-point margin, deck gate or 3b line list remains. Projected KO uses the original attack outcome checks, including the existing treatment of coin-dependent gusts. A projection is not a guarantee that every step will be taken. The engine replans after each action.

## Preregistered decision test

The protocol was committed on the review branch before the experiments. We generated 1,800 fresh 3c mirrors from seeds 630701–630720. All instrumented trace digests and winners matched their uninstrumented runs. There were 745 proposals in 458 games. The 25 same-action controls agreed in both arms and were excluded from the 720 changed decisions.

Each proposal used 20 pairs of continuations, for 14,900 matched pairs or 29,800 runs. **A** substitutes the exact fallback for that one decision. **B** takes the planner's first action. Both then resume normal 3c play with the same initial hidden state, pivot history, turn budget and future RNG seed. The comparison measures the deployed policy with replanning. The 78 positions with no future RNG calls provide no extra independent evidence from repetition. Seven drawn continuations counted as non-wins. Across changed decisions B gained 2,169 wins and lost 1,271.

Each row reports wins for the acting player. N counts decisions. Transfers include 30 transfer KOs. KO only excludes every transfer, so no decision contributes twice to the union.

| Family or slice | N | Seeds | A wins | B wins | A % | B % | B − A pp [95%] | Test |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Transfer | 270 | 20 | 2153 | 2131 | 39.9 | 39.5 | -0.4 [-5.0, 4.2] | Fail |
| KO only | 450 | 20 | 5493 | 6413 | 61.0 | 71.3 | +10.2 [5.1, 15.3] | Pass |
| Union | 720 | 20 | 7646 | 8544 | 53.1 | 59.3 | +6.2 [2.7, 9.8] | Pass |
| Same action control | 25 | 13 | 156 | 156 | 31.2 | 31.2 | 0.0 [n/a] | — |

### What explains the transfer result?

- **Non-KO transfers** had 89 fewer wins over 4,800 paired continuations. Transfer KOs gained 67 over 600. The net was −22 wins in 5,400 pairs. The broad transfer rule has no demonstrated gain.
- **Attach → Energy Switch → attack** gained 5.0 points [−1.0, +11.0] over 74 changed decisions. The direction agrees with 3b's +9.1 point observation, but the new interval crosses zero. The recorded Djin attack remains possible.
- **Switch → attack** accounted for 429 of the 450 KO-only interventions and gained 10.8 points [+5.3, +16.3]. In a descriptive overlapping analysis, all 480 projected KOs including transfers gained 10.3 points [+5.4, +15.1].
- Transfer-only results by deck were Djin +6.1 [−1.7, +13.8] on 80 decisions, Iono +0.1 [−7.1, +7.3] on 55, and Peter −4.4 [−12.0, +3.1] on 135. These estimates cannot establish a deck-specific benefit or loss. A useful follow-up would compare projected KOs, attack-enabling transfers and transfers that spend an already useful attachment. Preserve Djin T15 as a scenario check in any such experiment.

### Other decision slices

These rows overlap and are descriptive. H = Hisui, D = Djin, I = Iono, P = Peter, Z = Psy Zoo. Transfer refers to the Energy Switch card. Switch refers to the Switch Item.

| Family or slice | N | Seeds | A wins | B wins | A % | B % | B − A pp [95%] | Test |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Transfer with KO | 30 | 13 | 291 | 358 | 48.5 | 59.7 | +11.2 [2.7, 19.6] | — |
| Transfer without KO | 240 | 20 | 1862 | 1773 | 38.8 | 36.9 | -1.9 [-6.7, 3.0] | — |
| transfer+attack | 116 | 16 | 791 | 725 | 34.1 | 31.3 | -2.8 [-12.0, 6.3] | — |
| transfer+retreat+attack | 33 | 16 | 319 | 297 | 48.3 | 45.0 | -3.3 [-12.5, 5.8] | — |
| attach+transfer+attack | 74 | 16 | 583 | 657 | 39.4 | 44.4 | +5.0 [-1.0, 11.0] | — |
| switch+attack | 429 | 20 | 5305 | 6231 | 61.8 | 72.6 | +10.8 [5.3, 16.3] | — |
| attach+attack | 10 | 5 | 67 | 68 | 33.5 | 34.0 | +0.5 [-0.9, 1.9] | — |
| attach+retreat+attack | 11 | 7 | 121 | 114 | 55.0 | 51.8 | -3.2 [-11.2, 4.8] | — |
| attach+transfer+retreat+attack | 17 | 9 | 155 | 153 | 45.6 | 45.0 | -0.6 [-5.3, 4.1] | — |
| attach+transfer+switch+attack | 11 | 5 | 122 | 99 | 55.5 | 45.0 | -10.5 [-32.9, 12.0] | — |
| transfer+switch+attack | 19 | 10 | 183 | 200 | 48.2 | 52.6 | +4.5 [-13.9, 22.8] | — |
| I | 55 | 13 | 419 | 420 | 38.1 | 38.2 | +0.1 [-7.1, 7.3] | — |
| H | 434 | 20 | 5368 | 6291 | 61.8 | 72.5 | +10.6 [5.2, 16.0] | — |
| Z | 10 | 6 | 68 | 69 | 34.0 | 34.5 | +0.5 [-3.4, 4.4] | — |
| D | 80 | 15 | 520 | 617 | 32.5 | 38.6 | +6.1 [-1.7, 13.8] | — |
| P | 141 | 18 | 1271 | 1147 | 45.1 | 40.7 | -4.4 [-11.7, 2.9] | — |
| master | 450 | 20 | 4696 | 5179 | 52.2 | 57.5 | +5.4 [2.1, 8.6] | — |
| competitor | 270 | 20 | 2950 | 3365 | 54.6 | 62.3 | +7.7 [2.0, 13.3] | — |
| balanced | 265 | 20 | 2736 | 3101 | 51.6 | 58.5 | +6.9 [1.6, 12.2] | — |
| control | 225 | 20 | 2273 | 2523 | 50.5 | 56.1 | +5.6 [-0.1, 11.2] | — |
| aggro | 230 | 19 | 2637 | 2920 | 57.3 | 63.5 | +6.2 [1.1, 11.2] | — |

## Fresh whole-game test

Seeds 630801–630820 were independent of the snapshots. Each engine played 600 mirrors per tier pair, or 1,800 games. Both tier assignments used the same opening per deck and style. M = Master, C = Competitor, Cas = Casual. Wins count the first tier. A draw is a non-win. Arrows in the fresh results always mean **Stage 2.5 → Stage 3 → Stage 3c**. Changes and intervals are in percentage points.

| Pair | Wins / 600 | 3c % [95%] | Δ vs 2.5 pp [95%] | Δ vs 3 pp [95%] | Mean turns | Energy Switch | Screen |
| --- | --- | --- | --- | --- | --- | --- | --- |
| M/C | 316 → 326 → 324 | 54.0% [51.1, 56.9] | +1.3 [-0.6, 3.3] | -0.3 [-3.0, 2.3] | 17.91 → 17.80 → 17.65 | 41 → 113 → 127 | Pass |
| C/Cas | 339 → 320 → 346 | 57.7% [53.6, 61.8] | +1.2 [-0.6, 2.9] | +4.3 [1.5, 7.2] | 19.02 → 18.85 → 18.73 | 17 → 31 → 40 | Pass |
| M/Cas | 352 → 345 → 369 | 61.5% [56.8, 66.2] | +2.8 [-0.3, 6.0] | +4.0 [1.7, 6.3] | 18.44 → 18.29 → 18.24 | 45 → 91 → 98 | Pass |

No paired 3c minus 2.5 interval is entirely below zero. All three also include zero. This meets the regression screen without establishing superiority or equivalence. The previous 60% strength goal was not the Stage 3c criterion. Neither adjacent pairing clears the earlier 55% lower-bound target. Across all 1,800 games the Energy Switch counts were 103 → 235 → 265. Draw counts were 1 → 1 → 0.

### Wins by deck and style

Each style cell is wins out of 40, with 120 games per deck. The interval compares 3c with 2.5 over all styles for that pairing and deck.

| Pair | Deck | Aggro | Balanced | Control | All / 120 | Δ vs 2.5 pp [95%] |
| --- | --- | --- | --- | --- | --- | --- |
| M/C | Iono Fan | 22 → 24 → 22 | 29 → 30 → 29 | 26 → 23 → 26 | 77 → 77 → 77 | 0.0 [n/a] |
| M/C | Hisui Legends | 19 → 23 → 20 | 20 → 18 → 21 | 20 → 19 → 20 | 59 → 60 → 61 | +1.7 [-3.9, 7.3] |
| M/C | Psy Zoo | 19 → 20 → 19 | 21 → 19 → 21 | 21 → 21 → 21 | 61 → 60 → 61 | 0.0 [n/a] |
| M/C | 4 Seasons Djin | 18 → 22 → 22 | 20 → 24 → 23 | 19 → 21 → 20 | 57 → 67 → 65 | +6.7 [0.8, 12.5] |
| M/C | Peter Dragonite | 23 → 22 → 22 | 18 → 21 → 18 | 21 → 19 → 20 | 62 → 62 → 60 | -1.7 [-6.7, 3.3] |
| C/Cas | Iono Fan | 19 → 21 → 19 | 20 → 15 → 20 | 20 → 23 → 20 | 59 → 59 → 59 | 0.0 [n/a] |
| C/Cas | Hisui Legends | 23 → 23 → 27 | 23 → 23 → 27 | 25 → 23 → 25 | 71 → 69 → 79 | +6.7 [-1.5, 14.8] |
| C/Cas | Psy Zoo | 25 → 15 → 25 | 24 → 25 → 24 | 25 → 20 → 25 | 74 → 60 → 74 | 0.0 [n/a] |
| C/Cas | 4 Seasons Djin | 18 → 18 → 18 | 23 → 22 → 23 | 25 → 24 → 25 | 66 → 64 → 66 | 0.0 [n/a] |
| C/Cas | Peter Dragonite | 24 → 24 → 24 | 23 → 23 → 23 | 22 → 21 → 21 | 69 → 68 → 68 | -0.8 [-3.9, 2.2] |
| M/Cas | Iono Fan | 21 → 22 → 22 | 29 → 25 → 28 | 25 → 26 → 25 | 75 → 73 → 75 | 0.0 [-2.5, 2.5] |
| M/Cas | Hisui Legends | 25 → 28 → 28 | 21 → 24 → 26 | 25 → 23 → 28 | 71 → 75 → 82 | +9.2 [0.6, 17.7] |
| M/Cas | Psy Zoo | 20 → 17 → 20 | 27 → 24 → 27 | 22 → 19 → 22 | 69 → 60 → 69 | 0.0 [n/a] |
| M/Cas | 4 Seasons Djin | 21 → 24 → 24 | 22 → 23 → 23 | 22 → 23 → 22 | 65 → 70 → 69 | +3.3 [-3.2, 9.8] |
| M/Cas | Peter Dragonite | 25 → 23 → 26 | 23 → 21 → 23 | 24 → 23 → 25 | 72 → 67 → 74 | +1.7 [-5.4, 8.8] |

### Wins by style across decks

| Pair | Style | Wins / 200 | 3c % [95%] | Δ vs 2.5 pp [95%] |
| --- | --- | --- | --- | --- |
| M/C | aggro | 101 → 111 → 105 | 52.5% [46.6, 58.4] | +2.0 [-1.6, 5.6] |
| M/C | balanced | 108 → 112 → 112 | 56.0% [51.1, 60.9] | +2.0 [-1.6, 5.6] |
| M/C | control | 107 → 103 → 107 | 53.5% [48.6, 58.4] | 0.0 [-2.1, 2.1] |
| C/Cas | aggro | 109 → 101 → 113 | 56.5% [49.5, 63.5] | +2.0 [-0.4, 4.4] |
| C/Cas | balanced | 113 → 108 → 117 | 58.5% [51.7, 65.3] | +2.0 [-1.3, 5.3] |
| C/Cas | control | 117 → 111 → 116 | 58.0% [52.8, 63.2] | -0.5 [-4.1, 3.1] |
| M/Cas | aggro | 112 → 114 → 120 | 60.0% [52.7, 67.3] | +4.0 [-0.7, 8.7] |
| M/Cas | balanced | 122 → 117 → 127 | 63.5% [57.0, 70.0] | +2.5 [-1.8, 6.8] |
| M/Cas | control | 118 → 114 → 122 | 61.0% [55.5, 66.5] | +2.0 [-1.6, 5.6] |

### Energy Switch actions by deck and style

These are action counts across both seats. Multiple actions can occur in one game.

| Pair | Deck | Aggro | Balanced | Control | Total |
| --- | --- | --- | --- | --- | --- |
| M/C | Iono Fan | 5 → 10 → 9 | 8 → 14 → 14 | 6 → 5 → 10 | 19 → 29 → 33 |
| M/C | Hisui Legends | 0 → 0 → 0 | 0 → 0 → 0 | 0 → 0 → 0 | 0 → 0 → 0 |
| M/C | Psy Zoo | 0 → 0 → 0 | 0 → 0 → 0 | 0 → 0 → 0 | 0 → 0 → 0 |
| M/C | 4 Seasons Djin | 0 → 10 → 10 | 4 → 12 → 9 | 4 → 10 → 12 | 8 → 32 → 31 |
| M/C | Peter Dragonite | 2 → 16 → 15 | 5 → 18 → 20 | 7 → 18 → 28 | 14 → 52 → 63 |
| C/Cas | Iono Fan | 3 → 4 → 4 | 7 → 7 → 9 | 4 → 2 → 5 | 14 → 13 → 18 |
| C/Cas | Hisui Legends | 0 → 0 → 0 | 0 → 0 → 0 | 0 → 0 → 0 | 0 → 0 → 0 |
| C/Cas | Psy Zoo | 0 → 0 → 0 | 0 → 0 → 0 | 0 → 0 → 0 | 0 → 0 → 0 |
| C/Cas | 4 Seasons Djin | 1 → 2 → 2 | 1 → 1 → 1 | 1 → 2 → 2 | 3 → 5 → 5 |
| C/Cas | Peter Dragonite | 0 → 3 → 2 | 0 → 4 → 10 | 0 → 6 → 5 | 0 → 13 → 17 |
| M/Cas | Iono Fan | 4 → 6 → 7 | 9 → 13 → 12 | 8 → 8 → 10 | 21 → 27 → 29 |
| M/Cas | Hisui Legends | 0 → 0 → 0 | 0 → 0 → 0 | 0 → 0 → 0 | 0 → 0 → 0 |
| M/Cas | Psy Zoo | 0 → 0 → 0 | 0 → 0 → 0 | 0 → 0 → 0 | 0 → 0 → 0 |
| M/Cas | 4 Seasons Djin | 0 → 10 → 10 | 0 → 8 → 8 | 5 → 7 → 8 | 5 → 25 → 26 |
| M/Cas | Peter Dragonite | 5 → 12 → 11 | 7 → 14 → 15 | 7 → 13 → 17 | 19 → 39 → 43 |

## Iono Fan versus Hisui Legends

Both decks played Master across 100 new seeds, 631201–631300, all three styles and both seat assignments. This panel is descriptive and had no influence on the planner.

| Style | N | Iono wins | 3c % [95%] | Δ vs 2.5 pp [95%] | Δ vs 3 pp [95%] | Energy Switch |
| --- | --- | --- | --- | --- | --- | --- |
| aggro | 200 | 24 → 20 → 17 | 8.5% [4.8, 12.2] | -3.5 [-6.0, -1.0] | -1.5 [-5.4, 2.4] | 27 → 34 → 50 |
| balanced | 200 | 32 → 26 → 31 | 15.5% [10.9, 20.1] | -0.5 [-3.8, 2.8] | +2.5 [-2.5, 7.5] | 33 → 48 → 55 |
| control | 200 | 28 → 29 → 28 | 14.0% [9.3, 18.7] | 0.0 [-3.5, 3.5] | -0.5 [-4.8, 3.8] | 22 → 49 → 59 |
| All | 600 | 84 → 75 → 76 | 12.7% [9.7, 15.6] | -1.3 [-3.1, 0.5] | +0.2 [-2.6, 2.9] | 82 → 131 → 164 |

Iono gained one win against Stage 3 and lost eight against Stage 2.5. Neither overall contrast excludes zero. Aggro was lower against 2.5, while Balanced recovered five wins against Stage 3. These are small overlapping subgroup comparisons. There was no rule change based on the old 36-game result.

## Restoring Energy Switch on the original openings

The old 1,800 mirrors from seeds 480801–480820 are a separate audit. We reproduced both reference totals. The earlier change from 267 to 175 combined 127 missing uses on some openings with 35 extra uses elsewhere. Of the missing uses, 3c recovered 65 on the corresponding openings. It also produced 100 uses above the Stage 3 count on other comparisons. The totals exceeded Stage 3 while individual trajectories still differed.

| Deck | 3 | 3b | 3c | Lost 3 plays recovered vs 3b | Extra above 3 per opening |
| --- | --- | --- | --- | --- | --- |
| Iono Fan | 102 | 81 | 117 | 18/42 | 40 |
| Hisui Legends | 0 | 0 | 0 | — | 0 |
| Psy Zoo | 0 | 0 | 0 | — | 0 |
| 4 Seasons Djin | 55 | 54 | 54 | 1/1 | 0 |
| Peter Dragonite | 110 | 40 | 132 | 46/84 | 60 |
| All | 267 | 175 | 303 | 65/127 | 100 |

For each matched game, recovered usage is the positive part of min(3, 3c) − 3b. Extra usage is the positive part of 3c − 3. These counts do not imply the same turn, target or board, and they cannot establish that an individual play was correct.

## Fixed Master panel, recordings and tests

All 216 diagnostics-on and diagnostics-off traces and winners agreed. A separate run of the same 216 with normal transaction monitoring matched winners and turn counts with zero rollbacks. The study runners abort on a rollback. The original six pairs use three styles and alternating deck order on seeds 1–12. They are excluded from acceptance.

| Build | Games | Decisions | Mean turns | Energy Switch | Forced | Illegal | Resolution failures |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 3 | 216 | 15073 | 16.82 | 43 | 0 | 0 | 0 |
| 3c | 216 | 14510 | 16.15 | 57 | 0 | 0 | 0 |

| First deck vs second | 3 wins / 36 | 3c wins / 36 |
| --- | --- | --- |
| Psy Zoo vs Hisui Legends | 12 | 10 |
| Hisui Legends vs 4 Seasons Djin | 19 | 21 |
| Iono Fan vs Peter Dragonite | 27 | 22 |
| 4 Seasons Djin vs Iono Fan | 30 | 29 |
| Peter Dragonite vs Psy Zoo | 21 | 18 |
| Hisui Legends vs Iono Fan | 34 | 27 |

Six focused checks failed against Stage 3 before the change. All 368 review-branch tests passed, including the preview and schedule checks. After stamping the engine, all 28 recording and preview checks passed again. We also replayed the real positions with the new engine.

| Recording | Observed play |
| --- | --- |
| Dec 10 Djin T11 #74 | Crispin, Lightning to Thundurus and Corkscrew Dive |
| Dec 10 Djin T15 #96 | Fighting to Tornadus, Energy Switch and Corkscrew Dive for 70 |
| Dec 9 Hisui T19 #127 | Ultra Ball and bench Hisuian Zorua |
| Dec 9 Hisui T21 #139 and T23 #148 | Lillie's Determination on both turns |
| Dec 13 Hisui T3 #18 | Ultra Ball and bench Hisuian Growlithe |
| Dec 13 Hisui T13 #81 | One Switch, Reversal Energy, Proud Fangs. No reversal |
| Dec 13 Hisui T21 #130 | Great Ball, then Spell of Failure. No preview of hidden cards |
| Dec 12 Iono Casual T8 #58 | Evolve Bellibolt ex before Thunderous Bolt |

### Top 20 drawn but unused

The union of the two rankings counts each observed copy once, including the opening hand. A dash indicates a print outside that build's top 20.

| Print | 3 rank | 3 unused | 3c rank | 3c unused |
| --- | --- | --- | --- | --- |
| Energy Switch M5 103 ja | 1 | 229/254 (90.2%) | 1 | 207/238 (87.0%) |
| Jacinthe M3 108 ja | 2 | 42/50 (84.0%) | 3 | 37/44 (84.1%) |
| Rare Candy MEG 125 en | 3 | 84/102 (82.4%) | 4 | 79/94 (84.0%) |
| Energy Switch MEG 115 en | 4 | 67/83 (80.7%) | 10 | 50/74 (67.6%) |
| Brave Bangle MP 74 ja | 5 | 58/73 (79.5%) | 6 | 59/71 (83.1%) |
| Lucky Ice Pop EVS 150 en | 6 | 59/75 (78.7%) | 7 | 60/74 (81.1%) |
| Hatterene V S12A 65 ja | 7 | 25/32 (78.1%) | 2 | 30/35 (85.7%) |
| Dragonite SIT 131 en | 8 | 22/30 (73.3%) | 9 | 21/30 (70.0%) |
| Super Rod SVG 32 ja | 9 | 30/41 (73.2%) | 5 | 35/42 (83.3%) |
| Dragonite MEW 149 en | 10 | 18/27 (66.7%) | 15 | 16/26 (61.5%) |
| Pokemon Catcher M6 98 ja | 11 | 153/241 (63.5%) | 13 | 141/224 (62.9%) |
| Arezu S10A 86 ja | 12 | 93/148 (62.8%) | 18 | 86/145 (59.3%) |
| Mega Dragonite ex ASC 152 en | 13 | 23/37 (62.2%) | 8 | 24/34 (70.6%) |
| Energy Retrieval M4 104 ja | 14 | 18/29 (62.1%) | — | 14/28 (50.0%) |
| Zisu S10D 79 ja | 15 | 76/123 (61.8%) | 19 | 70/121 (57.9%) |
| Ancient Cemetery S6K 68 ja | 16 | 101/165 (61.2%) | 16 | 99/161 (61.5%) |
| Switch MEG 130 en | 17 | 38/66 (57.6%) | 12 | 43/68 (63.2%) |
| Judge SV4A 342 ja | 18 | 111/195 (56.9%) | 20 | 108/197 (54.8%) |
| Pokémon Catcher POR 82 en | 19 | 33/59 (55.9%) | — | 28/61 (45.9%) |
| Superior Energy Retrieval SVJP 10 ja | 20 | 31/56 (55.4%) | 14 | 32/52 (61.5%) |
| Perrin SV5A 92 ja | — | 82/149 (55.0%) | 11 | 94/146 (64.4%) |
| Switch M6A 103 ja | — | 287/592 (48.5%) | 17 | 335/559 (59.9%) |

## Reproduction and uncertainty

Use Node 24.22.3 from a clean review checkout. Copy the index.html files from dcef148, 67063aa and b52fabc into `stage3/stage25.html`, `stage3b/original/index.html` and `stage3c/original/index.html` respectively. The study validates each historical Git blob. Copy the verified Stage 3 Master batch into `stage3/final`, or regenerate it with `node scripts/yami-batch.cjs stage3/final 5 12` in a clean Stage 3 checkout. Keep each study's checkpoints separate.

```sh
node scripts/yami-3c-study.cjs controls 6
node scripts/yami-3c-study.cjs decisions 7
node scripts/yami-3c-study.cjs games 4
node scripts/yami-3c-study.cjs historical 4
node scripts/yami-batch.cjs stage3c/master 5 12
node scripts/yami-3c-report.cjs
node scripts/yami-3c-preview.cjs Yami-3c.html
node --test --test-concurrency=3 tests/*.test.cjs
```

The report script regenerates the tables and the CSV. For the supplemental non-Hisui and overlapping KO comparisons, filter the changed decisions by deck other than H or by ko = true, respectively, and use the same interval function on (b − a)/20. To repeat the deck-specific transfer split, filter transfer = true before grouping by deck.

The CSV contains all 745 proposals. The zero-based indices i and j identify the source game and intervention. The 20 future RNG seeds start at 300000000 + 20000 × i + 20 × j. Columns a and b are wins out of 20. Better and worse count paired wins gained and lost. Draws counts drawn arms and random counts pairs with any future random calls. Same marks a control. The future stream can diverge between arms because actions consume different numbers of random values.

Intervals follow the frozen protocol. For each comparison we group paired differences by opening seed, including every repeated seat, style, deck and decision sharing it. We compute the cluster standard error with the finite-cluster correction and apply a two-sided Student t critical value with K−1 degrees of freedom for K represented seeds. Each decision contributes its average over 20 continuations. Intervals are clipped to the possible range. A single seed or zero between-seed variance is marked n/a. Thresholds use unrounded values. No multiplicity correction was applied. Supplemental slices are exploratory.

**Stopped for review.** The production site, database and difficulty tiers were not changed.
