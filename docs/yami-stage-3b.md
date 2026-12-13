# Yami Stage 3b • When should the planner overrule a deck?

**Review branch only · 2026-12-13 · Hold for review.** [Engine b52fabc](https://github.com/ElTomiHub/tomtom-tcg-playmat/commit/b52fabc929623bca7d413fdd4281cc66f2d612d5) · [Separate opening test f4b62bd](https://github.com/ElTomiHub/tomtom-tcg-playmat/commit/f4b62bd29e1b0ecb4d251f9c2bd44add3ffeadf5) · [All decisions as CSV](yami-stage-3b-decisions.csv) · [Changelog and code as plain text](https://raw.githubusercontent.com/ElTomiHub/tomtom-tcg-playmat/yami-phase-2b-stage-1/docs/yami-review-latest.txt)

## Decision

Keep this as an experiment. The original Iono Fan result recovered from 2/36 to 8/36, but Iono fell from 123/600 to 94/600 on fresh openings against Hisui. That is **−4.8 percentage points** with a paired 95% interval of **−8.2 to −1.4**. The most useful next investigation is Balanced Iono, especially the first differing action in its lost openings. Do that before promoting this policy.

Competitor cleared the target against Casual. Master missed it against Competitor and lost nine games relative to Stage 3 on identical fresh openings. None of the Competitor experiments improved both gaps convincingly. **Keep the current tier gates.**

## What changed

- The original planner could replace a fallback for any strictly positive gain. The review build requires **at least 40 points** over the final fallback score. A later search target can raise that score. The planner compares against the updated score.
- In the Iono Fan and Peter Dragonite strategies, the Energy pattern may offer only projected knockouts. This includes pivots and attachments. Existing deck actions, safety checks, evolution legality, no-undo protection and Master prize rules keep their priority.
- The best proposal must belong to a line type with positive paired win differences under both replay methods **after** applying the gate and margin. Six types qualified. A rejected proposal gives the decision back to the normal rule. No second-choice line gets promoted. Casual has no planner.
- The old flow test conflated the shared Play Trainer button with a legal Supporter. The fixture holds Levincia, a playable Stadium. The separate test commit checks that window, the first-turn restriction on Judge and Clavell, and subsequent Supporter availability. It changes no engine rule.

## Fresh mirror results

Each row uses 20 previously unused seeds (480801–480820), five decks, three styles and both tier assignments per opening. Both engines played all 1,800 games. The first tier's wins are shown. M = Master, C = Competitor, Cas = Casual. Turns, Energy Switch actions and accepted plans show Stage 3 → 3b totals except that turns are means. No final mirror ended in a draw.

| Pair | N | Stage 3 W | 3b W | 3b % [95%] | Δ pp [95%] | Turns | Energy Switch | Plans |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| M/C | 600 | 336 | 327 | 54.5% [51.0, 58.0] | -1.5 [-4.7, 1.7] | 17.98 → 18.06 | 136 → 93 | 1099 → 230 |
| C/Cas | 600 | 341 | 359 | 59.8% [55.7, 63.9] | +3.0 [0.0, 6.0] | 18.98 → 18.90 | 38 → 24 | 480 → 109 |
| M/Cas | 600 | 368 | 388 | 64.7% [60.7, 68.6] | +3.3 [0.3, 6.3] | 18.56 → 18.34 | 93 → 58 | 667 → 144 |

The target requires a lower 95% bound above 55% in both adjacent pairings. Competitor vs Casual reached 55.7%. Master vs Competitor reached 51.0%. The paired Master change includes zero. The old 52.5% Master result used different seeds. The paired control here is 56.0%.

The planner intervened 2,246 → 483 times. Energy Switch usage across both seats fell 267 → 175. The largest Master vs Competitor losses were Iono Fan (−10 wins) and Psy Zoo (−5). Control lost eight wins across decks. Deck and style rows overlap.

| Pair | Slice | N | Stage 3 W | 3b W | 3b % [95%] | Δ pp [95%] |
| --- | --- | --- | --- | --- | --- | --- |
| M/C | Iono Fan | 120 | 83 | 73 | 60.8% [53.6, 68.1] | -8.3 [-15.3, -1.4] |
| M/C | Hisui Legends | 120 | 61 | 64 | 53.3% [47.3, 59.3] | +2.5 [-1.3, 6.3] |
| M/C | Psy Zoo | 120 | 60 | 55 | 45.8% [38.7, 52.9] | -4.2 [-9.8, 1.4] |
| M/C | 4 Seasons Djin | 120 | 69 | 70 | 58.3% [51.4, 65.3] | +0.8 [-0.9, 2.6] |
| M/C | Peter Dragonite | 120 | 63 | 65 | 54.2% [45.1, 63.2] | +1.7 [-8.4, 11.8] |
| M/C | aggro | 200 | 118 | 119 | 59.5% [54.4, 64.6] | +0.5 [-3.9, 4.9] |
| M/C | balanced | 200 | 113 | 111 | 55.5% [49.7, 61.3] | -1.0 [-5.5, 3.5] |
| M/C | control | 200 | 105 | 97 | 48.5% [43.6, 53.4] | -4.0 [-9.8, 1.8] |
| C/Cas | Iono Fan | 120 | 63 | 63 | 52.5% [40.6, 64.4] | 0.0 [-6.7, 6.7] |
| C/Cas | Hisui Legends | 120 | 78 | 82 | 68.3% [57.3, 79.3] | +3.3 [-2.7, 9.3] |
| C/Cas | Psy Zoo | 120 | 54 | 63 | 52.5% [43.6, 61.4] | +7.5 [2.8, 12.2] |
| C/Cas | 4 Seasons Djin | 120 | 81 | 81 | 67.5% [57.5, 77.5] | 0.0 [n/a] |
| C/Cas | Peter Dragonite | 120 | 65 | 70 | 58.3% [50.5, 66.1] | +4.2 [-4.9, 13.2] |
| C/Cas | aggro | 200 | 112 | 121 | 60.5% [54.3, 66.7] | +4.5 [-0.2, 9.2] |
| C/Cas | balanced | 200 | 113 | 120 | 60.0% [53.9, 66.1] | +3.5 [-1.6, 8.6] |
| C/Cas | control | 200 | 116 | 118 | 59.0% [51.7, 66.3] | +1.0 [-4.5, 6.5] |
| M/Cas | Iono Fan | 120 | 76 | 78 | 65.0% [55.9, 74.1] | +1.7 [-3.9, 7.3] |
| M/Cas | Hisui Legends | 120 | 73 | 79 | 65.8% [53.1, 78.6] | +5.0 [-3.0, 13.0] |
| M/Cas | Psy Zoo | 120 | 57 | 68 | 56.7% [47.1, 66.3] | +9.2 [2.2, 16.1] |
| M/Cas | 4 Seasons Djin | 120 | 94 | 94 | 78.3% [70.3, 86.4] | 0.0 [n/a] |
| M/Cas | Peter Dragonite | 120 | 68 | 69 | 57.5% [46.3, 68.7] | +0.8 [-9.1, 10.8] |
| M/Cas | aggro | 200 | 124 | 133 | 66.5% [60.8, 72.2] | +4.5 [-1.1, 10.1] |
| M/Cas | balanced | 200 | 123 | 131 | 65.5% [59.2, 71.8] | +4.0 [-0.7, 8.7] |
| M/Cas | control | 200 | 121 | 124 | 62.0% [56.0, 68.0] | +1.5 [-3.8, 6.8] |

## Iono Fan versus Hisui Legends

Both seats played Master. The original 36 games alternate deck order by seed 1–12 across three styles. The separate fresh panel has 100 openings (501201–501300), all three styles and both deck orders. Every variant used the same games. Open allows the original Energy pattern. Guard restricts it to KOs in the two dedicated strategies. Both zero settings still require a positive gain. The candidate adds the line-type filter to guard-40. Plans are total accepted proposals on the 600 fresh games across both decks. Changes use open-0 as control.

| Rule | Original | Δ pp [95%] | Fresh | Iono % [95%] | Δ pp [95%] | Plans |
| --- | --- | --- | --- | --- | --- | --- |
| open-0 | 2/36 | 0.0 [n/a] | 123/600 | 20.5% [16.5, 24.5] | 0.0 [n/a] | 1162 |
| guard-0 | 3/36 | +2.8 [-3.3, 8.9] | 110/600 | 18.3% [14.7, 21.9] | -2.2 [-4.7, 0.3] | 918 |
| open-20 | 7/36 | +13.9 [-0.3, 28.0] | 102/600 | 17.0% [13.4, 20.6] | -3.5 [-6.4, -0.6] | 689 |
| guard-20 | 8/36 | +16.7 [2.4, 30.9] | 94/600 | 15.7% [12.2, 19.1] | -4.8 [-8.1, -1.5] | 540 |
| open-40 | 7/36 | +13.9 [-0.3, 28.0] | 99/600 | 16.5% [12.9, 20.1] | -4.0 [-7.1, -0.9] | 626 |
| guard-40 | 8/36 | +16.7 [2.4, 30.9] | 97/600 | 16.2% [12.6, 19.7] | -4.3 [-7.7, -1.0] | 508 |
| open-80 | 8/36 | +16.7 [2.4, 30.9] | 94/600 | 15.7% [12.1, 19.2] | -4.8 [-8.1, -1.6] | 499 |
| guard-80 | 8/36 | +16.7 [2.4, 30.9] | 92/600 | 15.3% [11.8, 18.8] | -5.2 [-8.5, -1.8] | 463 |
| candidate | 8/36 | +16.7 [2.4, 30.9] | 94/600 | 15.7% [12.1, 19.2] | -4.8 [-8.2, -1.4] | 494 |

**Why test 40 in the review build?** The original 36 were back at 8 wins with guard-20, guard-40 and guard-80. Guard-40 was the strongest of those three positive margins on fresh openings, with just three wins over guard-20. It also keeps both measured Djin gains of 55 and 58. An 80-point floor blocks that recorded line. Below 20, interventions lost 5.6 points with replanning. From 20 to below 40 they lost 1.7. These observations support testing a floor, but **the unrestricted Stage 3 control beat every positive margin on fresh Iono games**. Even guard-0 beat all positive guarded settings. Do not treat 40 as optimal. These 600 games informed the choice. Only the final mirrors were held out of policy selection.

| Fresh Iono style | Stage 3 | 3b | Loss → win | Win → loss |
| --- | --- | --- | --- | --- |
| Aggro | 38/200 | 33/200 | 13 | 18 |
| Balanced | 52/200 | 30/200 | 4 | 26 |
| Control | 33/200 | 31/200 | 11 | 13 |

The 29-win net drop comes from 57 lost wins and 28 gained wins. Balanced accounts for 22 of the 29. Both players changed policy. This experiment cannot attribute the entire change to Iono's own decisions.

## Decision-level experiment

The archived Stage 3 study consists of **three mixed-tier pairings**, each with 600 mirrors, using seeds 371901–371920. All 1,800 original trace digests, winners and proposal counts matched the pinned engine. In 995 games the planner proposed 2,209 interventions. Of these, 125 repeated the fallback's first action. They serve as controls. The remaining 2,084 changed decisions include 1,140 Master and 944 Competitor choices. No Casual intervention occurred.

At each decision the runner restored the board, hidden hands, deck order, Prizes, tier, style, previous pivots and turn action budget. Each arm used 20 paired fresh future RNG seeds. For zero-based game i, selection j and replicate r, the seed was `100000000 + 20000*i + 20*j + r`. A, B and C use identical starting states and seeds.

- **A, fallback** executes the actual legacy action at that decision. Subsequent decisions use the original Stage 3 policy on both sides.
- **B, replan** executes the selected planner move and allows normal priorities and replanning at every subsequent decision, as in Stage 3.
- **C, follow through** plays the nominated steps through the dispatcher with legality checks before resuming normal policy. For 1,070 two-step Energy decisions, B already executed exactly that first action and attack in all 20 runs. Those identical outcomes were reused. The other 1,139 decisions had 22,780 additional runs. No follow-up failed the replay legality check.

There are 44,180 matched A/B pairs and as many A/C comparisons. For B versus A, 3,951 trials gained a win and 4,893 lost one. The same-first-action controls always agreed for A and B. A and B together had 37 draws, counted as non-wins. In 108 decisions neither A nor B used any future random draw from the generator. The repeated seeds there do not add independent evidence. The experiment conditions on the actual hidden order and measures future randomness only.

### Decision outcomes by pattern, tier and original margin

All percentages count wins for the acting side. Rows after the two control rows partition or subset the changed decisions. No gust proposal was selected in the source study, so gust has no estimate. Its ordinary deck rules remain available. The last two rows are retrospective selections on the original snapshots. They do not estimate the effect of changing both players throughout a game.

| Subset | Decisions | Seeds | A % | B % | C % | B − A pp [95%] | C − A pp [95%] |
| --- | --- | --- | --- | --- | --- | --- | --- |
| All | 2209 | 20 | 50.4 | 48.3 | 47.6 | -2.1 [-3.7, -0.5] | -2.8 [-4.5, -1.1] |
| Same first action | 125 | 20 | 46.5 | 46.5 | 45.1 | 0.0 [n/a] | -1.4 [-3.4, 0.6] |
| Changed first action | 2084 | 20 | 50.7 | 48.4 | 47.8 | -2.3 [-3.9, -0.6] | -2.9 [-4.7, -1.0] |
| competitor | 944 | 20 | 50.1 | 48.2 | 47.3 | -1.9 [-3.8, -0.1] | -2.9 [-4.9, -0.8] |
| master | 1140 | 20 | 51.1 | 48.6 | 48.2 | -2.5 [-4.5, -0.5] | -2.9 [-5.0, -0.8] |
| energy | 1695 | 20 | 48.3 | 46.6 | 45.8 | -1.7 [-3.6, 0.2] | -2.5 [-4.7, -0.4] |
| search | 389 | 20 | 60.7 | 56.2 | 56.2 | -4.5 [-7.1, -2.0] | -4.5 [-7.1, -2.0] |
| (0, 20) | 1015 | 20 | 47.0 | 41.4 | 41.2 | -5.6 [-7.6, -3.5] | -5.7 [-7.8, -3.6] |
| [20, 40) | 302 | 20 | 43.7 | 42.0 | 39.0 | -1.7 [-3.6, 0.2] | -4.7 [-8.7, -0.7] |
| [40, 80) | 182 | 19 | 53.0 | 51.6 | 51.1 | -1.4 [-5.5, 2.6] | -2.0 [-6.2, 2.3] |
| 80+ | 585 | 20 | 59.9 | 62.8 | 62.6 | +2.9 [-0.6, 6.5] | +2.7 [-0.7, 6.1] |
| Iono / Peter non-KO Energy | 632 | 20 | 45.3 | 43.3 | 41.6 | -2.0 [-5.1, 1.1] | -3.7 [-7.1, -0.2] |
| After guard and margin | 572 | 20 | 59.7 | 62.6 | 62.0 | +2.9 [-0.7, 6.5] | +2.3 [-1.1, 5.7] |
| Retained types | 505 | 20 | 60.3 | 63.6 | 63.3 | +3.3 [-0.6, 7.2] | +3.0 [-1.0, 6.9] |

### Every observed line type before filtering

Transfer means Energy Switch. Switch means the Switch Item. Bench and evolve follow a search. The biggest losses came from paid retreat into attack and search into a Basic. Losing a planner override still allows the legal action under the normal rules.

| Subset | Decisions | Seeds | A % | B % | C % | B − A pp [95%] | C − A pp [95%] |
| --- | --- | --- | --- | --- | --- | --- | --- |
| attach+attack | 143 | 20 | 41.6 | 41.5 | 37.0 | -0.0 [-6.5, 6.4] | -4.6 [-13.7, 4.4] |
| attach+retreat+attack | 71 | 18 | 34.8 | 33.1 | 33.1 | -1.7 [-5.5, 2.2] | -1.7 [-5.8, 2.4] |
| attach+switch+attack | 26 | 11 | 40.8 | 37.3 | 40.0 | -3.5 [-12.9, 5.9] | -0.8 [-12.3, 10.7] |
| attach+transfer+attack | 29 | 14 | 24.3 | 33.4 | 34.1 | +9.1 [0.9, 17.3] | +9.8 [1.9, 17.8] |
| attach+transfer+retreat+attack | 21 | 14 | 37.1 | 47.9 | 45.5 | +10.7 [-1.0, 22.4] | +8.3 [-3.5, 20.2] |
| attach+transfer+switch+attack | 2 | 1 | 97.5 | 90.0 | 90.0 | -7.5 [n/a] | -7.5 [n/a] |
| bench | 314 | 20 | 61.5 | 56.5 | 56.5 | -5.0 [-7.9, -2.1] | -5.0 [-7.9, -2.1] |
| evolve | 75 | 16 | 57.3 | 54.7 | 54.7 | -2.5 [-7.3, 2.2] | -2.5 [-7.3, 2.2] |
| retreat+attack | 626 | 20 | 41.5 | 35.9 | 35.3 | -5.6 [-8.2, -3.0] | -6.3 [-9.0, -3.6] |
| switch+attack | 688 | 20 | 60.1 | 59.9 | 59.8 | -0.2 [-3.7, 3.2] | -0.3 [-3.6, 2.9] |
| transfer+attack | 62 | 19 | 30.4 | 34.2 | 31.5 | +3.8 [-3.7, 11.3] | +1.0 [-6.9, 9.0] |
| transfer+retreat+attack | 20 | 13 | 57.8 | 67.5 | 67.5 | +9.7 [-0.9, 20.4] | +9.7 [-0.9, 20.4] |
| transfer+switch+attack | 7 | 4 | 57.1 | 57.9 | 57.9 | +0.7 [-7.8, 9.2] | +0.7 [-7.8, 9.2] |

### Which lines survived?

The screen uses positive point estimates in **both** B and C on changed decisions with a margin of at least 40 and the deck guard applied. Ties, absent types and sign disagreements fail the screen. Sample sizes and seed counts matter. For example, evolve qualified on six decisions from only two seeds. Its interval spans the entire possible range. Only attach → transfer → attack cleared zero in both intervals among retained types. This is exploratory evidence after multiple comparisons.

| Subset | Decisions | Seeds | A % | B % | C % | B − A pp [95%] | C − A pp [95%] | Retain |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| attach+attack | 16 | 8 | 37.5 | 38.8 | 43.8 | +1.2 [-43.1, 45.6] | +6.3 [-10.3, 22.8] | Yes |
| attach+retreat+attack | 11 | 8 | 56.4 | 49.1 | 47.7 | -7.3 [-18.5, 4.0] | -8.6 [-19.8, 2.5] | No |
| attach+switch+attack | 1 | 1 | 10.0 | 10.0 | 10.0 | 0.0 [n/a] | 0.0 [n/a] | No |
| attach+transfer+attack | 23 | 13 | 27.4 | 40.4 | 41.3 | +13.0 [1.2, 24.9] | +13.9 [2.5, 25.3] | Yes |
| attach+transfer+retreat+attack | 13 | 9 | 30.0 | 36.9 | 33.1 | +6.9 [-5.1, 19.0] | +3.1 [-8.1, 14.3] | Yes |
| evolve | 6 | 2 | 10.8 | 29.2 | 29.2 | +18.3 [-100.0, 100.0] | +18.3 [-100.0, 100.0] | Yes |
| retreat+attack | 52 | 17 | 53.9 | 54.8 | 52.3 | +0.9 [-12.8, 14.5] | -1.6 [-15.2, 11.9] | No |
| switch+attack | 427 | 20 | 65.9 | 68.3 | 68.0 | +2.4 [-2.3, 7.1] | +2.1 [-2.5, 6.6] | Yes |
| transfer+attack | 20 | 11 | 31.0 | 37.3 | 33.3 | +6.3 [-9.9, 22.4] | +2.3 [-10.8, 15.3] | Yes |
| transfer+retreat+attack | 3 | 2 | 91.7 | 91.7 | 91.7 | 0.0 [n/a] | 0.0 [n/a] | No |

The 505 retained historical decisions gained 3.3 points with replanning and 3.0 with a committed line. Both intervals include zero. That result was used to choose the policy. The independent whole-game results above are the stronger test.

## Competitor-only ablations

Seeds 461101–461120 were separate from the replay study, the sweep and the final mirrors. Each row played 600 games per pairing with the original Stage 3 policy, changing only the specified Competitor behavior in the offline runner. Positive M/C changes favor Master. Positive C/Cas changes favor Competitor.

| Competitor change | M/C | M % [95%] | Δ pp [95%] | C/Cas | C % [95%] | Δ pp [95%] |
| --- | --- | --- | --- | --- | --- | --- |
| baseline | 330 | 55.0% [51.7, 58.3] | 0.0 [n/a] | 345 | 57.5% [52.2, 62.8] | 0.0 [n/a] |
| fetch | 330 | 55.0% [51.7, 58.3] | 0.0 [n/a] | 344 | 57.3% [52.2, 62.5] | -0.2 [-0.5, 0.2] |
| reserve | 332 | 55.3% [52.5, 58.1] | +0.3 [-1.0, 1.7] | 338 | 56.3% [50.8, 61.8] | -1.2 [-2.2, -0.1] |
| setup | 335 | 55.8% [52.6, 59.1] | +0.8 [-2.1, 3.8] | 319 | 53.2% [48.9, 57.4] | -4.3 [-7.5, -1.1] |
| targets | 347 | 57.8% [54.5, 61.2] | +2.8 [-0.6, 6.3] | 322 | 53.7% [49.3, 58.0] | -3.8 [-7.7, -0.0] |
| live | 331 | 55.2% [51.6, 58.7] | +0.2 [-2.9, 3.2] | 335 | 55.8% [51.6, 60.1] | -1.7 [-4.7, 1.4] |
| quota | 329 | 54.8% [51.3, 58.3] | -0.2 [-1.0, 0.6] | 341 | 56.8% [51.5, 62.2] | -0.7 [-2.3, 1.0] |

- **fetch** removes the lookahead for a fetchable Stage 1 parent. **reserve** removes reset resource deductions. **setup** removes setup-before-reset and the associated Control preference.
- **targets** picks the first nonnegative target instead of ranking them. **live** substitutes raw hand size for the usable count. **quota** separately allows negative search targets as a diagnostic control.
- **Recommendation** — keep all five shared features. Ranked search is the strongest candidate for a narrower Master enhancement, such as evaluating a second target's future use. Removing the entire ranking gives Master 17 wins but costs Competitor 23 against Casual. Removing setup costs Competitor 26 for only five extra Master wins. Reserve also costs Competitor seven. Fetch and live-hand show little gain for Master. No new tier restriction was applied.

## Fixed Master diagnostics and replay checks

Stage 3 and 3b use the same five deck fixtures, 12 original seeds, alternating seat order and three styles across six pairs. Each game was checked with diagnostics off and on. All 216 candidate winners and traces matched. The fresh experiments and continuation runner abort on rollback. An additional run of all 216 candidate games with transaction rollback monitoring matched the winners and turn counts, with zero rollbacks.

| Engine | Games | Mean turns | Decisions | Energy Switch | Forced | Illegal | Resolution flags |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Stage 3 | 216 | 16.82 | 15073 | 43 | 0 | 0 | 0 |
| 3b | 216 | 16.05 | 14343 | 23 | 0 | 0 | 0 |

| First deck vs second | Stage 3 | 3b | Δ pp [95%] |
| --- | --- | --- | --- |
| Psy Zoo vs Hisui Legends | 12/36 | 9/36 | -8.3 [-24.3, 7.6] |
| Hisui Legends vs 4 Seasons Djin | 19/36 | 19/36 | 0.0 [-15.6, 15.6] |
| Iono Fan vs Peter Dragonite | 27/36 | 22/36 | -13.9 [-30.7, 2.9] |
| 4 Seasons Djin vs Iono Fan | 30/36 | 30/36 | 0.0 [-9.0, 9.0] |
| Peter Dragonite vs Psy Zoo | 21/36 | 17/36 | -11.1 [-21.5, -0.7] |
| Hisui Legends vs Iono Fan | 34/36 | 28/36 | -16.7 [-30.9, -2.4] |

The small original panel also flags Iono against Peter (27 → 22) and Peter against Psy Zoo (21 → 17). Both deserve fresh matchup runs before release. The 36-game samples are too small to establish deck stability.

### Drawn but unused

The table includes every print in either engine's top 20, ordered by the original ranking, followed by new entrants. A dash means outside that top 20. Each distinct observed copy is counted once, using the existing playtest definition including opening cards. A high unused rate alone does not establish a mistake.

| Print | Old # | Old unused | 3b # | 3b unused |
| --- | --- | --- | --- | --- |
| Energy Switch M5 103 ja | 1 | 229/254 (90.2%) | 1 | 223/236 (94.5%) |
| Jacinthe M3 108 ja | 2 | 42/50 (84.0%) | 5 | 37/44 (84.1%) |
| Rare Candy MEG 125 en | 3 | 84/102 (82.4%) | 4 | 79/93 (84.9%) |
| Energy Switch MEG 115 en | 4 | 67/83 (80.7%) | 2 | 65/73 (89.0%) |
| Brave Bangle MP 74 ja | 5 | 58/73 (79.5%) | 6 | 58/70 (82.9%) |
| Lucky Ice Pop EVS 150 en | 6 | 59/75 (78.7%) | 8 | 62/78 (79.5%) |
| Hatterene V S12A 65 ja | 7 | 25/32 (78.1%) | 3 | 30/35 (85.7%) |
| Dragonite SIT 131 en | 8 | 22/30 (73.3%) | 10 | 20/29 (69.0%) |
| Super Rod SVG 32 ja | 9 | 30/41 (73.2%) | 7 | 33/41 (80.5%) |
| Dragonite MEW 149 en | 10 | 18/27 (66.7%) | 12 | 17/26 (65.4%) |
| Pokemon Catcher M6 98 ja | 11 | 153/241 (63.5%) | 19 | 134/229 (58.5%) |
| Arezu S10A 86 ja | 12 | 93/148 (62.8%) | 15 | 86/139 (61.9%) |
| Mega Dragonite ex ASC 152 en | 13 | 23/37 (62.2%) | 9 | 26/35 (74.3%) |
| Energy Retrieval M4 104 ja | 14 | 18/29 (62.1%) | — | 15/28 (53.6%) |
| Zisu S10D 79 ja | 15 | 76/123 (61.8%) | 18 | 69/117 (59.0%) |
| Ancient Cemetery S6K 68 ja | 16 | 101/165 (61.2%) | 16 | 102/165 (61.8%) |
| Switch MEG 130 en | 17 | 38/66 (57.6%) | 14 | 40/64 (62.5%) |
| Judge SV4A 342 ja | 18 | 111/195 (56.9%) | 17 | 118/198 (59.6%) |
| Pokémon Catcher POR 82 en | 19 | 33/59 (55.9%) | — | 27/64 (42.2%) |
| Superior Energy Retrieval SVJP 10 ja | 20 | 31/56 (55.4%) | 13 | 32/51 (62.7%) |
| Perrin SV5A 92 ja | — | 82/149 (55.0%) | 11 | 93/142 (65.5%) |
| Switch M6A 103 ja | — | 287/592 (48.5%) | 20 | 312/563 (55.4%) |

### Recorded positions

The replay check restored saved positions, then ran the candidate dispatcher forward. Hidden or missing data use the existing replay reconstruction. The tests use compact positions. No private recording was added to the repository.

| Recording and step | Observed action |
| --- | --- |
| Dec 10 Djin T11 #74 | Crispin, Lightning to Thundurus, Corkscrew Dive for the KO |
| Dec 10 Djin T15 #96 | Fighting to Tornadus, Energy Switch, Corkscrew Dive for 70 |
| Dec 9 Hisui T19 #127 | Ultra Ball, bench Hisuian Zorua |
| Dec 9 Hisui T21 #139 and T23 #148 | Lillie's Determination on each turn |
| Dec 13 Hisui T3 #18 | Ultra Ball, bench Hisuian Growlithe |
| Dec 13 Hisui T13 #81 | One Switch, Reversal Energy attachment, Proud Fangs. No reversal loop |
| Dec 13 Hisui T21 #130 | Great Ball, then Spell of Failure. Separate fixtures verify a live and a dead top seven |
| Dec 12 Iono Casual T8 #58 | Evolve Iono's Tadbulb into Bellibolt ex, then Thunderous Bolt |

**Tests** — 366 passed, zero failed. The four new policy tests were red against Stage 3 first. They cover the Iono and Peter Energy gates, projected KOs and the 40-point boundary. Two more tests check the schedules and paired intervals. The previous Hisui Incense test expected a two-point override. The revised test verifies that the deck gets Overqwil with its base in play, and separately exercises the original Zoroark proposal through search and evolution with the acceptance filter bypassed in that fixture only. The added engine stamp identifies b52fabc in recordings.

## Methods and audit trail

The target outcome is a win for the acting player, the specified deck, or the higher tier as labeled. Paired changes are percentage points, computed before rounding. Each confidence interval groups all observations sharing an opening seed, including both seats, decks, styles and repeated positions. With N rows, K represented seeds, and average row outcome m, the standard error is the square root of K/(K−1) times the sum of squared within-seed totals of (outcome − m), divided by N. For a contrast the outcome is the paired difference. Each decision row first averages its 20 continuations. Two-sided Student t bounds use K−1 degrees of freedom and are clipped to the possible range. A single seed or zero between-seed variation is marked n/a. Intervals are exploratory, with no multiple-testing adjustment. Common seeds align starting randomness, though different actions can consume different numbers of random values.

The [decision CSV](https://raw.githubusercontent.com/ElTomiHub/tomtom-tcg-playmat/yami-phase-2b-stage-1/docs/yami-stage-3b-decisions.csv) has one row for every selection. The zero-based i and j index the source game and intervention. The columns a, b and c count acting-side wins out of 20. Better and worse count B's paired win gains and losses, draws counts drawn A/B arms, and random counts pairs that used future randomness. Followed is an exact action-label comparison in B, used only to verify reuse of two-step Energy lines. It does not measure search success. Special marks Iono or Peter. Eligible and retained describe the retrospective filter.

### Reproduce offline

Use a clean scratch checkout of this review revision and an adjacent checkout of Stage 3 at 3080a0b. The original engine is 67063aa, pinned by HTML blob 069828419b5653a6309cdbb3e455f1d5738d1aec. Measurements used Node v24.22.3 and the existing five deck fixtures. The runners reuse existing checkpoints, so keep different code revisions in separate output directories.

In the Stage 3 checkout run the following.

```sh
node scripts/yami-stage3-study.cjs full 6
node scripts/yami-batch.cjs stage3/final 5 12
```

In the 3b checkout, copy the original index.html to `stage3b/original/index.html`, the original `stage3/results/full.json` to the identical relative path, and the original `stage3/final` directory to its identical path. Then run the following.

```sh
node scripts/yami-3b-lab.cjs snap 6
node scripts/yami-3b-lab.cjs ab 6
node scripts/yami-3b-literal.cjs 5
node scripts/yami-3b-study.cjs tiers 4
node scripts/yami-3b-study.cjs sweep 4
node scripts/yami-3b-study.cjs final 4
node scripts/yami-3b-study.cjs regression 4
node scripts/yami-batch.cjs stage3b/master 5 12
node scripts/yami-3b-report.cjs
node --test --test-concurrency=3 tests/*.test.cjs
```

The report script checks the accepted types against the HTML and regenerates `stage3b/tables.json` and the decision CSV. The offline speedups skip rendering and undo copies, memoize immutable effect lookups and abort if rollback is requested. They are absent from the app. The standard parity batch uses the normal engine.

**Stop for review.** No difficulty promotion, production deployment or database change.
