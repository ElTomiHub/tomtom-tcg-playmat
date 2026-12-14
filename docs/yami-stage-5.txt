# Yami Stage 5 · Does playing one more card help?

14 December 2026 · Review branch only · [Frozen 3d engine 97cfb00](https://github.com/ElTomiHub/tomtom-tcg-playmat/commit/97cfb006081970fd09973f5abc37f671ed023510) · [Offline changes](https://github.com/ElTomiHub/tomtom-tcg-playmat/commit/caac67a4726405a2433005e4d858cf36a525cad8)

**Keep the 3d engine unchanged.** In 90 validation games, playing one setup card before the same attack or end turn lost nine net wins in 5,600 paired trials. The estimate was **−0.2 percentage points, 95% CI −1.7 to +1.4**. The adoption threshold was missed. No Master override was added, so the conditional tier mirrors were skipped. The narrow Rare Candy proposal did not establish replication. None of the three additional card tests supported a new rule.

[Preregistered protocol](https://raw.githubusercontent.com/ElTomiHub/tomtom-tcg-playmat/yami-phase-2b-stage-1/docs/yami-stage-5-protocol.txt) · [Decision CSV](https://raw.githubusercontent.com/ElTomiHub/tomtom-tcg-playmat/yami-phase-2b-stage-1/docs/yami-stage-5-decisions.csv) · [Promotion checklist](https://raw.githubusercontent.com/ElTomiHub/tomtom-tcg-playmat/yami-phase-2b-stage-1/docs/yami-promotion-checklist.txt) · [Changelog](https://raw.githubusercontent.com/ElTomiHub/tomtom-tcg-playmat/yami-phase-2b-stage-1/docs/yami-phase-2b.txt) · [Combined review packet](https://raw.githubusercontent.com/ElTomiHub/tomtom-tcg-playmat/yami-phase-2b-stage-1/docs/yami-review-latest.txt)

## What was tested

The [protocol commit 029b09a](https://github.com/ElTomiHub/tomtom-tcg-playmat/commit/029b09a0881eeb59912fa5383da15eccee61917f) preceded sampling. All four panels used disjoint opening seeds, both seats and all three styles at Master. The test used the same five deck fixtures and game engine as [Stage 4](https://raw.githubusercontent.com/ElTomiHub/tomtom-tcg-playmat/yami-phase-2b-stage-1/docs/yami-stage-4.txt). All 200 source games produced identical traces and winners with diagnostics enabled and disabled.

| Panel | Games | Seeds | Decision positions | Card comparisons | Matched pairs |
| --- | --- | --- | --- | --- | --- |
| Setup discovery | 30 | 851001–851030 | 106 | 107 | 2,140 |
| Setup validation | 90 | 852001–852090 | 280 | 305 | 6,100 |
| Peter evolution choice | 20 | 853001–853020 | 1 | 1 | 20 |
| Psy Zoo vs Peter | 60 | 854001–854060 | 1,194 | 1,299 | 25,980 |
| **Total** | **200** | | **1,581** | **1,712** | **34,240** |

Each comparison uses 20 matched future streams. A is the actual 3d move. B is the specified intervention. Both arms use normal 3d play afterwards. The two arms start with the same deck order, prize cards, action budget, pivot history and random seed. Different actions can consume the stream differently. A is shared across alternative cards only at the same decision. This gives 65,860 distinct continuation runs. The actor’s win is the outcome. No draws or transaction rollbacks were observed in these trials.

Differences are B minus A in percentage points. Gains and losses count pairs that changed win status. Each card-decision contributes its mean difference over 20 pairs. Uncertainty clusters all repeated observations by original opening seed, using the Stage 4 centered cluster totals, K/(K−1) correction and a two-sided Student t interval with K−1 degrees of freedom. A single opening cannot supply this interval. These conditional effects do not estimate the win rate of repeatedly intervening throughout a game.

## 1 · Setup before the same move

Every validation deck appeared in 36 games, including six per seat and style. The five pairings were Hisui–Iono, Iono–Psy Zoo, Psy Zoo–Djin, Djin–Peter and Peter–Hisui. Of the 90 validation games, 68 supplied at least one testable position. The other 22 contributed no interventions.

B plays one legal setup card, resolves the real cost and search, then immediately executes the same attack with its original attacker, attack index and Energy payments, or ends the turn as originally chosen. The procedure reserves resources that the saved action requires. Clavel spends the Supporter slot when allowed. There were no separate qualifying non-attack knockouts or positions excluded by the action cap. Knockouts below refer to the outcome of the original attack. The label “setup” does not imply a zero resource cost.

At each decision the primary comparison takes the first eligible card in the preregistered order Nest Ball, Electric Generator, Energy Search, Great Ball, Clavel, Ultra Ball. The all-card comparison includes every eligible distinct card independently. Duplicates in hand count once. The first-spot analysis checks sensitivity to repeated decisions in one opening.

| Comparison | Decisions | Openings | Pairs | A wins | B wins | Gains / losses | B − A, pp [95% CI] |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Discovery · first eligible | 106 | 22 | 2120 | 1620 | 1614 | 102 / 108 | -0.3 [-2.1, 1.5] |
| Discovery · all cards | 107 | 22 | 2140 | 1623 | 1619 | 106 / 110 | -0.2 [-2.0, 1.6] |
| Discovery · first spot per opening | 22 | 22 | 440 | 306 | 299 | 32 / 39 | -1.6 [-7.8, 4.6] |
| Validation · first eligible | 280 | 68 | 5600 | 3617 | 3608 | 425 / 434 | -0.2 [-1.7, 1.4] |
| Validation · all cards | 305 | 68 | 6100 | 4019 | 3999 | 451 / 471 | -0.3 [-1.8, 1.1] |
| Validation · first spot per opening | 68 | 68 | 1360 | 759 | 746 | 160 / 173 | -1.0 [-4.6, 2.6] |

**Decision.** The primary analysis exceeded the minimum 20 decisions and eight independent openings. A won 3,617/5,600 (64.6%) and B won 3,608/5,600 (64.4%). The lower bound had to be strictly above zero. Neither the primary nor the all-card estimate met that condition. There is no new tier result to report. The [3d mirror comparison](https://raw.githubusercontent.com/ElTomiHub/tomtom-tcg-playmat/yami-phase-2b-stage-1/docs/yami-stage-3d.txt) remains the relevant prior result.

### Individual cards

| Card | Discovery spots / openings | Discovery, pp [95% CI] | Validation spots / openings | A → B wins | No card taken | Validation, pp [95% CI] |
| --- | --- | --- | --- | --- | --- | --- |
| Nest Ball | 38 / 8 | +0.3 [-1.4, 2.0] | 143 / 33 | 1979 → 1952 | 320 / 2860 | -0.9 [-3.1, 1.2] |
| Electric Generator | 1 / 1 | 0.0 [n/a] | 17 / 9 | 260 → 252 | 180 / 340 | -2.4 [-6.4, 1.7] |
| Energy Search | 5 / 3 | 0.0 [-7.5, 7.5] | 23 / 12 | 309 → 325 | 0 / 460 | +3.5 [0.2, 6.7] |
| Great Ball | 12 / 4 | -0.8 [-7.3, 5.6] | 13 / 9 | 168 → 169 | 40 / 260 | +0.4 [-14.3, 15.1] |
| Clavel | 2 / 2 | -2.5 [-34.3, 29.3] | 9 / 6 | 108 → 100 | 0 / 180 | -4.4 [-26.8, 17.9] |
| Ultra Ball | 49 / 15 | -0.3 [-4.0, 3.4] | 100 / 36 | 1195 → 1201 | 140 / 2000 | +0.3 [-2.0, 2.6] |

“No card taken” counts B trials where the acting player’s deck count did not decrease during the setup card. It includes searches without a result and Generator misses. It does not establish that the play had no effect. For instance, a shuffle or discard can still change what happens next.

- **Energy Search** gained 16 net wins in 460 validation pairs, all with Iono Fan. Its interval excluded zero in this secondary slice. Discovery had five spots in three games with zero net gain. The gate applied to the pooled policy. This observation is exploratory and receives no rule.
- **Nest Ball** accounted for 143 validation comparisons and 27 net losses. The pattern varied by deck. Djin lost 32 net wins over 103 decisions and Peter gained five over 40. At seed 852008, turn 15, Landorus used Gaia Crush into Xerneas. Playing Nest Ball first changed 20/20 wins to 9/20. At 852079, turn 5, Dragonite’s Dragon Pulse into Tornadus went from 8/20 to 20/20.
- **Ultra Ball** gained only six net wins over 2,000 pairs. Its result also depended on timing. At 852047, turn 2, using it before Abra’s Psyshot moved 11/20 to 3/20. At 852037, turn 13, using it before ending the turn moved 3/20 to 14/20. These are illustrative positions selected after analysis.
- **Clavel** had nine validation positions from six games. That is too little evidence to infer a general rule from the December Iono recording. Generator failed to reduce the deck count in nine of its 17 validation positions.

### Validation by original action, deck and style

The rows below are overlapping slices of the primary 280 decisions. A knockout attack and a different attack are separate groups. The style comparisons and individual card estimates have no multiple-testing adjustment.

| Comparison | Decisions | Openings | Pairs | A wins | B wins | Gains / losses | B − A, pp [95% CI] |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Other attack | 73 | 39 | 1460 | 933 | 907 | 125 / 151 | -1.8 [-5.3, 1.8] |
| KO attack | 165 | 58 | 3300 | 2367 | 2381 | 228 / 214 | +0.4 [-1.4, 2.2] |
| end | 42 | 25 | 840 | 317 | 320 | 72 / 69 | +0.4 [-3.7, 4.4] |
| Iono Fan | 55 | 24 | 1100 | 607 | 611 | 84 / 80 | +0.4 [-2.4, 3.1] |
| 4 Seasons Djin | 103 | 25 | 2060 | 1509 | 1477 | 139 / 171 | -1.6 [-3.9, 0.8] |
| Psy Zoo | 55 | 19 | 1100 | 657 | 662 | 92 / 87 | +0.5 [-2.9, 3.8] |
| Peter Dragonite | 46 | 16 | 920 | 544 | 555 | 91 / 80 | +1.2 [-4.1, 6.5] |
| Hisui Legends | 21 | 12 | 420 | 300 | 303 | 19 / 16 | +0.7 [-3.8, 5.2] |
| balanced | 100 | 24 | 2000 | 1245 | 1207 | 102 / 140 | -1.9 [-3.7, -0.1] |
| control | 86 | 22 | 1720 | 1106 | 1099 | 136 / 143 | -0.4 [-2.9, 2.1] |
| aggro | 94 | 22 | 1880 | 1266 | 1302 | 187 / 151 | +1.9 [-1.7, 5.6] |

An independent replay check repeated the first two B moves in all 8,240 setup trials, including secondary cards. The checker verifies that the setup card left hand, that the saved move was issued exactly and that the attack or end turn resolved. This covers an implicit Active attacker and an explicit Benched attacker. Discovery seed 851008, turn 6, used Ultra Ball while Mr. Mime was Active and then attacked with Alakazam ex’s Dimensional Hand from the Bench. The first version of the offline checker assumed an explicit Active ID. It was corrected before completing the trials. No position was removed to resolve that harness error.

## 2 · Peter Dragonite and Rare Candy

The 20 new Peter games produced **25 natural Dragonair evolutions**. Just one also offered a legal Rare Candy acceleration. The offline comparison used Stage 4’s attack improvement, remaining HP and Peter development terms. It doubled Active attack improvement, used 3d’s visible reply and prize exposure penalties, deducted the existing three-point hand resource value for Candy, and credited available Evolutionary Guidance with the engine’s keep score for its ranked search result. It rejected reductions in a ready Active attack. A tie retains Dragonair. Bench rescue and winning attacks are unaffected because this test only activates at an actual Dratini → Dragonair decision.

At **853015, turn 4**, Peter had an Active Dratini without Energy against Mr. Mime. The comparator scored Dragonair at 118 versus 217 for Rare Candy into Dragonite on the same Dratini. Guidance was unavailable. A won 17/20 and B won 19/20, with two gains and no losses. That is +10.0 pp in one opening, with **no estimable opening-clustered 95% interval**.

**Drop the proposed rule.** One opening cannot replicate the earlier finding. This result is insufficient to infer either a general advantage or a disadvantage. Stage 4’s broader +4.2 pp estimate came from 42 legal Candy holds. Its five Dragonair comparisons were a post-hoc subset. Neither is pooled into this test.

## 3 · Three card checks on 60 fresh games

Peter Dragonite and Psy Zoo faced each other with 30 games per seat and ten per seat and style. Hatterene V and Pokémon Catcher were measured for Psy Zoo. Lucky Ice Pop was measured for Peter. Each B arm plays the held card with the Stage 4 legal target selector and resumes normal play. Catcher and Ice Pop keep their real coin flips. These checks allow Yami to choose its next move freely after B.

| Comparison | Decisions | Openings | Pairs | A wins | B wins | Gains / losses | B − A, pp [95% CI] |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Hatterene V | 306 | 30 | 6120 | 3387 | 3268 | 341 / 460 | -1.9 [-4.2, 0.4] |
| Lucky Ice Pop | 359 | 42 | 7180 | 3467 | 3498 | 485 / 454 | +0.4 [-0.6, 1.5] |
| Pokémon Catcher | 634 | 55 | 12680 | 6825 | 6785 | 1094 / 1134 | -0.3 [-2.2, 1.6] |

| Card | Stage 4, pp [95% CI] | Stage 5, pp [95% CI] | First hold each turn, pp [95% CI] | Most common non-play reason |
| --- | --- | --- | --- | --- |
| Hatterene V | +1.9 [−5.0, +8.9] | -1.9 [-4.2, 0.4] | -1.5 [-4.9, 1.8] | NO_RULE × 168 |
| Lucky Ice Pop | +3.9 [−3.1, +10.8] | +0.4 [-0.6, 1.5] | +1.1 [-0.2, 2.4] | OUTRANKED × 257 |
| Pokémon Catcher | +2.7 [+0.2, +5.2] | -0.3 [-2.2, 1.6] | -0.9 [-2.9, 1.2] | OUTRANKED × 419 |

Catcher’s earlier positive Psy Zoo interval did not repeat. Its Stage 4 comparison covered different opponents. This new sample estimates Psy Zoo against Peter specifically. Hatterene V frequently had no firing rule, yet forcing it lost 119 net wins. Lucky Ice Pop gained 31 net wins, with uncertainty extending below zero. All three first-hold-per-turn sensitivity intervals also include zero. **No rule qualifies.**

## 4 · Verification and review boundary

- All 390 review tests passed with zero skips. Seven new tests cover sampling, setup priority, eligibility and thresholds, the Benched attack, end turn, Candy and plain-text review exports.
- The extracted standalone 3d preview matched the packaged build, loaded five ready deck lists and produced a Master recording with the full 97cfb00 hash and planner flag in the browser test harness. No new browser build was needed.
- The review code changes are offline only. No changes were made to production, difficulty tiers, card behavior, the planner, database or tags. The conditional mirror seeds 855001–855020 remain unused. See the [promotion checklist](https://raw.githubusercontent.com/ElTomiHub/tomtom-tcg-playmat/yami-phase-2b-stage-1/docs/yami-promotion-checklist.txt) for the remaining release checks.

## Reproduce

From a clean review checkout with Node and a fresh stage5 directory, run the following. Worker count affects throughput only. The scripts pin the 3d engine blob, verify saved actions and check snapshot identities. Resume only with the same engine and scripts.

```sh
node scripts/yami-stage5-collect.cjs 9
node scripts/yami-stage5-trials.cjs 12
node scripts/yami-stage5-verify.cjs
node scripts/yami-stage5-report.cjs
node --test tests/*.test.cjs
```

Each CSV row identifies the panel, opening seed, ordered pairing, style, deck, turn, decision and first continuation seed. Pairing codes H, I, Z, D and P denote Hisui, Iono, Psy Zoo, Djin and Peter. The first continuation seed is 610000000 + 20 × (1000 × zero-based game index + snapshot index). Priority 1 identifies the primary setup choice. Columns a and b are wins out of 20. The repeated and fromBench fields count verified repetitions. A resolver target means no specific target had to be supplied before the engine applied that card’s normal selection procedure.

**Review stop.** Keep the current build and review these results before any promotion.
