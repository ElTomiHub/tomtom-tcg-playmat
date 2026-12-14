# Yami AI · Phase 2B Stage 2.5

**December 13, 2026 · Review checkpoint**  
[Stage 2 baseline](https://github.com/ElTomiHub/tomtom-tcg-playmat/blob/de8c1c2894d4fb57731d6b4ac98fc768dc939e59/docs/yami-stage-2.md) · [Stage 2.5 engine](https://github.com/ElTomiHub/tomtom-tcg-playmat/commit/dcef1488ebbe425b691b4706fb66deacf53af33a) · [Scenarios](../tests/yami-stage25.test.cjs) · [Changelog](yami-phase-2b.md)

## Recommendation

**Keep these tier changes for review and leave Bench protection intact.** On the same fresh openings, Competitor gained 32 net wins in 300 games against Casual and Master gained 19. The Master vs Competitor result did not change by a single recorded action. No planner was added. Stage 3 is pending review.

The new ordering is encouraging, but the adjacent tiers do **not** yet meet the proposed Stage 3 target. The lower 95% bounds are **52.7%** for Master vs Competitor and **51.4%** for Competitor vs Casual. Both must exceed 55%. Master vs Casual clears that number but cannot substitute for either adjacent comparison.

## Fresh seat-swapped mirrors

### Pooled mirrors

| Group | Stage 2 wins | 95% CI | Stage 2.5 wins | 95% CI | Draws 2 / 2.5 | Turns 2 / 2.5 |
| --- | --- | --- | --- | --- | --- | --- |
| Master vs Competitor | 170/300 (56.7%) | 52.7%–60.6% | 170/300 (56.7%) | 52.7%–60.6% | 0 / 0 | 18.13 / 18.13 |
| Competitor vs Casual | 140/300 (46.7%) | 42.4%–50.9% | 172/300 (57.3%) | 51.4%–63.2% | 0 / 0 | 19.29 / 19.09 |
| Master vs Casual | 168/300 (56.0%) | 51.5%–60.5% | 187/300 (62.3%) | 56.4%–68.2% | 0 / 0 | 18.56 / 18.56 |

### Across both opponents

| Tier | Stage 2 wins | Stage 2.5 wins |
| --- | --- | --- |
| Master | 338/600 (56.3%) | 357/600 (59.5%) |
| Competitor | 270/600 (45.0%) | 302/600 (50.3%) |
| Casual | 292/600 (48.7%) | 241/600 (40.2%) |

### Matched changes

| First tier vs second | Changed traces | Gained wins | Lost wins | Paired change in pp | 95% CI in pp |
| --- | --- | --- | --- | --- | --- |
| Master vs Competitor | 0 | 0 | 0 | 0.0 | 0.0 to 0.0 |
| Competitor vs Casual | 284 | 66 | 34 | 10.7 | 4.9 to 16.5 |
| Master vs Casual | 282 | 53 | 34 | 6.3 | 0.3 to 12.4 |

Each win column shows wins for the first named tier. Each turns column gives mean total turns, first Stage 2 and then Stage 2.5. The full 900-game averages were 18.66 and 18.59. All matches finished with a winner. A changed trace means the action sequence, tracked hand IDs or damage differed. It can still lead to the same winner.

The published [Stage 2 results](yami-stage-2.md) used seeds 1–10. Here we reran the **unchanged** Stage 2 build and the new build on seeds **252601–252610**. For example, Master vs Competitor went from 52.0% in the historical report to 56.7% with the new openings **before** any tier changes. Measuring against that historical 52.0% would misattribute the difference.

- **Competitor vs Casual** improved by 10.7 percentage points, with a paired interval of +4.9 to +16.5. Balanced gained the most, from 44 to 60 wins in 100. Iono Fan remains the most uncertain matchup for this pair at 29/60, with an interval spanning 50%.
- **Master vs Casual** improved by 6.3 points, with a paired interval of +0.3 to +12.4. Hisui was close at 31/60. The evidence for improvement is weaker here than for Competitor vs Casual.
- **Master vs Competitor** remains the cleanest test of any future planner change. The identical 300 traces rule out a contribution from these tier changes on the tested positions. Use a new seed set for Stage 3 acceptance.

## What changed

| Decision | Casual | Competitor | Master |
| --- | --- | --- | --- |
| Live hand | Legal evolutions on the current board, one use per parent. Current attachment, Supporter and Stadium capacity. No assumed future parent. | Existing one-to-two-turn parent, fetch and attachment estimate | Same as Competitor |
| Reserve before a reset | No extra reserve deduction | Existing 6 points per distinct resource class, maximum 24 | Same as Competitor |
| Deliberate preparation before a hand reset | Skip the attachment and Generator preference, including the separate Control attachment route | Retain both routes | Retain both routes |
| General Supporter choice | First legal, eligible, positive-scoring candidate in hand order | Best positive score | Best positive score |
| Optional Pokémon searches | First acceptable candidate in the affected searches, keeping duplicate checks and negative-target rejection | Existing ranked choices | Existing ranked choices |
| Guaranteed-prize setup | No new lookahead | Existing rules | Existing protected setup before a guaranteed attack or non-attack prize step |

The simple Casual hand count uses the present board and does not simulate fetching a Basic to make a future evolution live. A remaining manual attachment is one usable Energy opportunity. This is a heuristic and does not enumerate every Energy acceleration ability. Search availability checks prevent a generic positive search bonus from making an empty target pool look useful, including Clavel with no eligible Basic.

The first-choice rule applies to general Supporter selection and optional searches in the stage-two deck profiles, Peter, Iono Fan, Ethan, Chien-Pao and Skeledirge. Earlier deck strategies, immediate KO rules, mandatory payments, evolution legality, existing narrow Skeledirge checks and Bench emergency priorities stay in place. Earlier setup actions can still occur before a reset for their own reasons. All tiers retain the Bellibolt evolution exception and the visible one-backup threat check. There are no new random errors or tuned score cutoffs. The only reserve change is the Casual gate from up to 24 points to zero.

These changes were tested as one package. The comparison isolates the package against Stage 2. It does not estimate the contribution of each gate. Diagnostics now distinguish a positive candidate losing to an earlier Casual candidate from losing on score.

## Why Stage 2 games lasted longer

This investigation used the original 216 matched Master games **before changing the tier logic**. The [offline experiment](../scripts/yami-stage25-study.cjs) disabled only the Stage 2 Bench predicate for both players, which removes the emergency priority and its search-target overrides. It retained the other Stage 2 decisions. The normal run reproduced all 216 simulated winners and turn counts. The review build keeps the existing safety priorities.

| Controlled comparison | Total turns | Mean turns | Difference |
| --- | --- | --- | --- |
| Historical Stage 1b | 3,390 | 15.69 | Reference |
| Stage 2 with Bench protection disabled in the study | 3,328 | 15.41 | −62 turns vs 1b |
| Stage 2 with protection | 3,528 | 16.33 | +200 turns vs disabled, +138 vs 1b |

The measured **+0.64 turns** decomposes into **+0.93** with protection on the Stage 2 engine and **−0.29** from the remaining changes relative to 1b along this comparison path. Other interactions are possible. Safety lengthened 71 games, shortened 54 and left 91 unchanged in length. Peter vs Psy Zoo accounts for 63 of the 200 extra turns. This comparison does not isolate which action extended each game or prove that longer play is worse.

Mean extra turns with safety on were 0.926 with a paired 95% interval of 0.15 to 1.70.

### Bench protection in the Stage 2 engine

| First deck vs second | Mean turns off | Mean turns on | Longer / shorter | Changed winners | Safety actions | Ahead | Supporters |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Psy Zoo vs Hisui Legends | 17.83 | 17.97 | 11 / 13 | 13 | 166 | 3 | 25 |
| Hisui Legends vs 4 Seasons Djin | 15.61 | 16.83 | 14 / 8 | 6 | 135 | 1 | 14 |
| Iono Fan vs Peter Dragonite | 14.86 | 16.03 | 13 / 9 | 8 | 169 | 13 | 35 |
| 4 Seasons Djin vs Iono Fan | 13.86 | 14.33 | 7 / 4 | 5 | 180 | 0 | 38 |
| Peter Dragonite vs Psy Zoo | 16.06 | 17.81 | 12 / 10 | 7 | 165 | 23 | 28 |
| Hisui Legends vs Iono Fan | 14.22 | 15.03 | 14 / 10 | 10 | 181 | 2 | 24 |
| All | 15.41 | 16.33 | 71 / 54 | 49 | 996 | 42 | 164 |

### Prize position at the decision

| Prizes | Safety / all decisions | Empty / one backup | Distinct turns | Supporters | Other legal Supporter | Higher positive score |
| --- | --- | --- | --- | --- | --- | --- |
| ahead | 42/3524 (1.2%) | 23 / 19 | 28 | 4 | 1 | 0 |
| tied | 586/6246 (9.4%) | 505 / 81 | 318 | 97 | 64 | 31 |
| behind | 368/4796 (7.7%) | 187 / 181 | 221 | 63 | 25 | 11 |
| all | 996/14566 (6.8%) | 715 / 281 | 567 | 164 | 90 | 42 |

### Single-decision substitutions

| Prizes | Other plays tried | Highest scored gains / losses / same | Any winning replacement | Any losing replacement |
| --- | --- | --- | --- | --- |
| ahead | 1 | 0 / 0 / 0 | 0 | 1 |
| tied | 112 | 7 / 6 / 18 | 14 | 23 |
| behind | 47 | 1 / 2 / 8 | 4 | 2 |
| all | 160 | 8 / 8 / 26 | 18 | 26 |

**Ahead** means the acting player had fewer remaining prize cards. Safety fired while ahead on **42 of 996 decisions (4.2%)**, across 28 distinct turns. It fired in 1.2% of the 3,524 decisions taken while ahead. The two denominators answer different questions. A search and the subsequent Bench action are separate decisions on one turn. Overall, 201 of 216 matches had at least one safety action.

### Was a better Supporter available?

Safety spent **164 of 1,841 Supporter slots used (8.9%)**. The rule selected a Supporter 132 times with no backup and 32 times with one threatened backup. Only four of the 164 selections occurred while ahead. None of those four had a higher positive Supporter score.

1. **At decision time**, a different legal Supporter was available 90 times. In **42/164 (25.6%)** cases the best distinct candidate had a strictly higher positive `aiSupporterScore`. The rate was 28/132 with an empty Bench and 14/32 with one threatened backup. These are the common diagnostic estimates before optional targeting bonuses. They do not compare a Supporter directly to every Item, attack or ability.
2. **When replayed**, independently replacing just that choice with the highest-scoring alternative produced eight gains, eight losses and 26 unchanged winners for the acting player. A gain is a recorded loss becoming a win. A loss is the reverse. Each trial verified the unchanged action prefix and card payment, then returned to the normal policy.
3. **With hindsight**, we also tested every other distinct legal Supporter name, including lower-scoring choices. Across 160 one-choice trials, **18/164 (11.0%)** decisions had some alternative that converted a loss to a win. At 26 decisions some alternative converted a win to a loss. No claim is made about untested non-Supporter lines. The results are conditional on the seed, and different actions may consume randomness in a different order. Multiple substitutions from one game are independent restarts and cannot be added up as a new policy win rate.

| Stage 2 position | Safety play → alternative | Effect for the player choosing |
| --- | --- | --- |
| Djin vs Iono, Balanced seed 1, T3, empty Bench, 6–6 prizes | Canari 4 → Iono 6 | Win became loss |
| Peter vs Iono, Balanced seed 2, T3, empty Bench, 6–6 prizes | Canari 4 → Iono 12 | Loss became win |
| Psy Zoo vs Hisui, Aggro seed 3, T9, one backup, 6–5 prizes remaining | Perrin 15 → Boss’s Command 1030 | Loss became win |
| Hisui vs Djin, Control seed 5, T16, one backup, 3–1 prizes remaining | Perrin 15 → Lillie’s Determination 30 | Win became loss |

**Recommendation.** Preserve the safety floor on every tier. The data give no net gain from always taking the higher-scoring alternative in the flagged cases. Review the conflict between immediate prize opportunities and a second backup separately. It is most relevant in the threatened one-backup cases. No new exception was introduced.

## Deck and style details

### Master vs Competitor by deck and style

| Group | Stage 2 wins | 95% CI | Stage 2.5 wins | 95% CI | Draws 2 / 2.5 | Turns 2 / 2.5 |
| --- | --- | --- | --- | --- | --- | --- |
| Hisui Legends | 32/60 (53.3%) | 45.8%–60.9% | 32/60 (53.3%) | 45.8%–60.9% | 0 / 0 | 17.95 / 17.95 |
| 4 Seasons Djin | 35/60 (58.3%) | 52.0%–64.6% | 35/60 (58.3%) | 52.0%–64.6% | 0 / 0 | 20.98 / 20.98 |
| Iono Fan | 34/60 (56.7%) | 41.6%–71.7% | 34/60 (56.7%) | 41.6%–71.7% | 0 / 0 | 17.97 / 17.97 |
| Peter Dragonite | 33/60 (55.0%) | 43.7%–66.3% | 33/60 (55.0%) | 43.7%–66.3% | 0 / 0 | 15.85 / 15.85 |
| Psy Zoo | 36/60 (60.0%) | 51.7%–68.3% | 36/60 (60.0%) | 51.7%–68.3% | 0 / 0 | 17.90 / 17.90 |
| Aggro | 61/100 (61.0%) | 52.7%–69.3% | 61/100 (61.0%) | 52.7%–69.3% | 0 / 0 | 18.25 / 18.25 |
| Balanced | 54/100 (54.0%) | 47.1%–60.9% | 54/100 (54.0%) | 47.1%–60.9% | 0 / 0 | 18.52 / 18.52 |
| Control | 55/100 (55.0%) | 49.1%–60.9% | 55/100 (55.0%) | 49.1%–60.9% | 0 / 0 | 17.62 / 17.62 |

### Competitor vs Casual by deck and style

| Group | Stage 2 wins | 95% CI | Stage 2.5 wins | 95% CI | Draws 2 / 2.5 | Turns 2 / 2.5 |
| --- | --- | --- | --- | --- | --- | --- |
| Hisui Legends | 26/60 (43.3%) | 35.0%–51.7% | 34/60 (56.7%) | 42.7%–70.7% | 0 / 0 | 17.87 / 17.27 |
| 4 Seasons Djin | 30/60 (50.0%) | 37.4%–62.6% | 34/60 (56.7%) | 42.7%–70.7% | 0 / 0 | 22.73 / 22.87 |
| Iono Fan | 28/60 (46.7%) | 32.0%–61.3% | 29/60 (48.3%) | 34.1%–62.6% | 0 / 0 | 19.93 / 19.18 |
| Peter Dragonite | 31/60 (51.7%) | 44.9%–58.4% | 40/60 (66.7%) | 48.9%–84.4% | 0 / 0 | 17.32 / 16.27 |
| Psy Zoo | 25/60 (41.7%) | 31.5%–51.8% | 35/60 (58.3%) | 44.3%–72.4% | 0 / 0 | 18.62 / 19.88 |
| Aggro | 47/100 (47.0%) | 39.2%–54.8% | 54/100 (54.0%) | 44.5%–63.5% | 0 / 0 | 19.91 / 18.71 |
| Balanced | 44/100 (44.0%) | 37.8%–50.2% | 60/100 (60.0%) | 51.4%–68.6% | 0 / 0 | 19.38 / 19.44 |
| Control | 49/100 (49.0%) | 42.3%–55.7% | 58/100 (58.0%) | 48.3%–67.7% | 0 / 0 | 18.59 / 19.13 |

### Master vs Casual by deck and style

| Group | Stage 2 wins | 95% CI | Stage 2.5 wins | 95% CI | Draws 2 / 2.5 | Turns 2 / 2.5 |
| --- | --- | --- | --- | --- | --- | --- |
| Hisui Legends | 27/60 (45.0%) | 35.2%–54.8% | 31/60 (51.7%) | 35.3%–68.0% | 0 / 0 | 18.32 / 17.55 |
| 4 Seasons Djin | 38/60 (63.3%) | 53.9%–72.7% | 41/60 (68.3%) | 56.5%–80.2% | 0 / 0 | 21.67 / 21.65 |
| Iono Fan | 38/60 (63.3%) | 53.9%–72.7% | 39/60 (65.0%) | 54.6%–75.4% | 0 / 0 | 17.60 / 18.22 |
| Peter Dragonite | 37/60 (61.7%) | 49.0%–74.3% | 40/60 (66.7%) | 48.0%–85.3% | 0 / 0 | 16.88 / 16.03 |
| Psy Zoo | 28/60 (46.7%) | 39.1%–54.2% | 36/60 (60.0%) | 44.9%–75.1% | 0 / 0 | 18.33 / 19.33 |
| Aggro | 57/100 (57.0%) | 49.4%–64.6% | 61/100 (61.0%) | 52.2%–69.8% | 0 / 0 | 18.33 / 18.10 |
| Balanced | 56/100 (56.0%) | 47.6%–64.4% | 63/100 (63.0%) | 55.5%–70.5% | 0 / 0 | 19.28 / 18.72 |
| Control | 55/100 (55.0%) | 47.8%–62.2% | 63/100 (63.0%) | 53.1%–72.9% | 0 / 0 | 18.07 / 18.85 |

## How to read the intervals

Five [deck fixtures](../scripts/yami-profiles.cjs) × ten fresh seeds × three styles × two seat assignments give 300 games per tier pair in each build. The four saved Hub lists are unchanged, with the same Pokégear print alias and the English Peter comparison deck. Both seats use the same deck and style. The existing runner uses fixed Master setup for both players, then applies the assigned difficulty on each acting turn. This measures the decision policy after setup. Swapping seats does not create a new independent opening.

The approximate 95% intervals use Student t intervals over deck-and-seed means. All six games from one opening stay together for pooled and deck rows. A style row groups the two seat assignments. Pooled and style rows have 50 clusters, deck and deck-within-style rows have ten. Paired differences use within-cluster changes. The length comparison uses 72 matchup-and-seed clusters of three styles. The deck and style estimates are exploratory, with no correction for multiple comparisons.

† Both seats split the wins at all ten seeds in two Stage 2 detail cells. A t interval would have zero width. Those cells use the conservative two-sided Hoeffding bound on ten bounded cluster means. The observed 0.0-point paired change in Master vs Competitor reflects identical traces.

### Master vs Competitor by deck within each style

| Group | Stage 2 wins | 95% CI | Stage 2.5 wins | 95% CI | Draws 2 / 2.5 | Turns 2 / 2.5 |
| --- | --- | --- | --- | --- | --- | --- |
| Hisui Legends · Aggro | 12/20 (60.0%) | 37.4%–82.6% | 12/20 (60.0%) | 37.4%–82.6% | 0 / 0 | 17.30 / 17.30 |
| Hisui Legends · Balanced | 9/20 (45.0%) | 33.7%–56.3% | 9/20 (45.0%) | 33.7%–56.3% | 0 / 0 | 18.25 / 18.25 |
| Hisui Legends · Control | 11/20 (55.0%) | 34.7%–75.3% | 11/20 (55.0%) | 34.7%–75.3% | 0 / 0 | 18.30 / 18.30 |
| 4 Seasons Djin · Aggro | 14/20 (70.0%) | 51.5%–88.5% | 14/20 (70.0%) | 51.5%–88.5% | 0 / 0 | 21.10 / 21.10 |
| 4 Seasons Djin · Balanced | 10/20 (50.0%) | 33.1%–66.9% | 10/20 (50.0%) | 33.1%–66.9% | 0 / 0 | 20.80 / 20.80 |
| 4 Seasons Djin · Control | 11/20 (55.0%) | 43.7%–66.3% | 11/20 (55.0%) | 43.7%–66.3% | 0 / 0 | 21.05 / 21.05 |
| Iono Fan · Aggro | 10/20 (50.0%) | 26.2%–73.8% | 10/20 (50.0%) | 26.2%–73.8% | 0 / 0 | 18.30 / 18.30 |
| Iono Fan · Balanced | 12/20 (60.0%) | 31.8%–88.2% | 12/20 (60.0%) | 31.8%–88.2% | 0 / 0 | 18.20 / 18.20 |
| Iono Fan · Control | 12/20 (60.0%) | 44.9%–75.1% | 12/20 (60.0%) | 44.9%–75.1% | 0 / 0 | 17.40 / 17.40 |
| Peter Dragonite · Aggro | 11/20 (55.0%) | 34.7%–75.3% | 11/20 (55.0%) | 34.7%–75.3% | 0 / 0 | 17.05 / 17.05 |
| Peter Dragonite · Balanced | 12/20 (60.0%) | 44.9%–75.1% | 12/20 (60.0%) | 44.9%–75.1% | 0 / 0 | 16.40 / 16.40 |
| Peter Dragonite · Control | 10/20 (50.0%) | 33.1%–66.9% | 10/20 (50.0%) | 33.1%–66.9% | 0 / 0 | 14.10 / 14.10 |
| Psy Zoo · Aggro | 14/20 (70.0%) | 51.5%–88.5% | 14/20 (70.0%) | 51.5%–88.5% | 0 / 0 | 17.50 / 17.50 |
| Psy Zoo · Balanced | 11/20 (55.0%) | 43.7%–66.3% | 11/20 (55.0%) | 43.7%–66.3% | 0 / 0 | 18.95 / 18.95 |
| Psy Zoo · Control | 11/20 (55.0%) | 43.7%–66.3% | 11/20 (55.0%) | 43.7%–66.3% | 0 / 0 | 17.25 / 17.25 |

### Competitor vs Casual by deck within each style

| Group | Stage 2 wins | 95% CI | Stage 2.5 wins | 95% CI | Draws 2 / 2.5 | Turns 2 / 2.5 |
| --- | --- | --- | --- | --- | --- | --- |
| Hisui Legends · Aggro | 8/20 (40.0%) | 24.9%–55.1% | 8/20 (40.0%) | 17.4%–62.6% | 0 / 0 | 17.20 / 17.15 |
| Hisui Legends · Balanced | 8/20 (40.0%) | 17.4%–62.6% | 12/20 (60.0%) | 44.9%–75.1% | 0 / 0 | 18.20 / 17.40 |
| Hisui Legends · Control | 10/20 (50.0%) | 33.1%–66.9% | 14/20 (70.0%) | 45.0%–95.0% | 0 / 0 | 18.20 / 17.25 |
| 4 Seasons Djin · Aggro | 10/20 (50.0%) | 26.2%–73.8% | 10/20 (50.0%) | 26.2%–73.8% | 0 / 0 | 24.50 / 22.80 |
| 4 Seasons Djin · Balanced | 10/20 (50.0%) | 7.1%–92.9% † | 11/20 (55.0%) | 28.6%–81.4% | 0 / 0 | 21.90 / 23.25 |
| 4 Seasons Djin · Control | 10/20 (50.0%) | 26.2%–73.8% | 13/20 (65.0%) | 47.7%–82.3% | 0 / 0 | 21.80 / 22.55 |
| Iono Fan · Aggro | 9/20 (45.0%) | 18.6%–71.4% | 10/20 (50.0%) | 26.2%–73.8% | 0 / 0 | 20.75 / 18.30 |
| Iono Fan · Balanced | 10/20 (50.0%) | 33.1%–66.9% | 10/20 (50.0%) | 26.2%–73.8% | 0 / 0 | 19.70 / 20.00 |
| Iono Fan · Control | 9/20 (45.0%) | 24.7%–65.3% | 9/20 (45.0%) | 18.6%–71.4% | 0 / 0 | 19.35 / 19.25 |
| Peter Dragonite · Aggro | 12/20 (60.0%) | 44.9%–75.1% | 14/20 (70.0%) | 45.0%–95.0% | 0 / 0 | 18.90 / 15.50 |
| Peter Dragonite · Balanced | 9/20 (45.0%) | 33.7%–56.3% | 14/20 (70.0%) | 51.5%–88.5% | 0 / 0 | 17.75 / 17.10 |
| Peter Dragonite · Control | 10/20 (50.0%) | 7.1%–92.9% † | 12/20 (60.0%) | 37.4%–82.6% | 0 / 0 | 15.30 / 16.20 |
| Psy Zoo · Aggro | 8/20 (40.0%) | 24.9%–55.1% | 12/20 (60.0%) | 37.4%–82.6% | 0 / 0 | 18.20 / 19.80 |
| Psy Zoo · Balanced | 7/20 (35.0%) | 17.7%–52.3% | 13/20 (65.0%) | 40.9%–89.1% | 0 / 0 | 19.35 / 19.45 |
| Psy Zoo · Control | 10/20 (50.0%) | 33.1%–66.9% | 10/20 (50.0%) | 20.8%–79.2% | 0 / 0 | 18.30 / 20.40 |

### Master vs Casual by deck within each style

| Group | Stage 2 wins | 95% CI | Stage 2.5 wins | 95% CI | Draws 2 / 2.5 | Turns 2 / 2.5 |
| --- | --- | --- | --- | --- | --- | --- |
| Hisui Legends · Aggro | 9/20 (45.0%) | 18.6%–71.4% | 8/20 (40.0%) | 17.4%–62.6% | 0 / 0 | 17.95 / 17.55 |
| Hisui Legends · Balanced | 8/20 (40.0%) | 17.4%–62.6% | 10/20 (50.0%) | 33.1%–66.9% | 0 / 0 | 18.70 / 17.55 |
| Hisui Legends · Control | 10/20 (50.0%) | 33.1%–66.9% | 13/20 (65.0%) | 35.6%–94.4% | 0 / 0 | 18.30 / 17.55 |
| 4 Seasons Djin · Aggro | 12/20 (60.0%) | 37.4%–82.6% | 13/20 (65.0%) | 47.7%–82.3% | 0 / 0 | 21.50 / 21.35 |
| 4 Seasons Djin · Balanced | 12/20 (60.0%) | 37.4%–82.6% | 14/20 (70.0%) | 51.5%–88.5% | 0 / 0 | 21.50 / 21.70 |
| 4 Seasons Djin · Control | 14/20 (70.0%) | 51.5%–88.5% | 14/20 (70.0%) | 51.5%–88.5% | 0 / 0 | 22.00 / 21.90 |
| Iono Fan · Aggro | 13/20 (65.0%) | 47.7%–82.3% | 14/20 (70.0%) | 51.5%–88.5% | 0 / 0 | 17.85 / 17.00 |
| Iono Fan · Balanced | 14/20 (70.0%) | 51.5%–88.5% | 13/20 (65.0%) | 47.7%–82.3% | 0 / 0 | 18.20 / 18.45 |
| Iono Fan · Control | 11/20 (55.0%) | 34.7%–75.3% | 12/20 (60.0%) | 37.4%–82.6% | 0 / 0 | 16.75 / 19.20 |
| Peter Dragonite · Aggro | 12/20 (60.0%) | 44.9%–75.1% | 14/20 (70.0%) | 45.0%–95.0% | 0 / 0 | 16.90 / 15.40 |
| Peter Dragonite · Balanced | 14/20 (70.0%) | 51.5%–88.5% | 14/20 (70.0%) | 51.5%–88.5% | 0 / 0 | 18.50 / 16.60 |
| Peter Dragonite · Control | 11/20 (55.0%) | 34.7%–75.3% | 12/20 (60.0%) | 31.8%–88.2% | 0 / 0 | 15.25 / 16.10 |
| Psy Zoo · Aggro | 11/20 (55.0%) | 43.7%–66.3% | 12/20 (60.0%) | 37.4%–82.6% | 0 / 0 | 17.45 / 19.20 |
| Psy Zoo · Balanced | 8/20 (40.0%) | 24.9%–55.1% | 12/20 (60.0%) | 37.4%–82.6% | 0 / 0 | 19.50 / 19.30 |
| Psy Zoo · Control | 9/20 (45.0%) | 33.7%–56.3% | 12/20 (60.0%) | 31.8%–88.2% | 0 / 0 | 18.05 / 19.50 |

Mirror action caps in Stage 2 and Stage 2.5 were 0 and 0.

## Historical Master regression check

216 of 216 full Master game records matched.

### Master regression

| Build | Turns | Mean turns | Decisions | Failures | Illegal | Action caps |
| --- | --- | --- | --- | --- | --- | --- |
| 2 | 3528 | 16.33 | 14566 | 0 | 0 | 0 |
| 2.5 | 3528 | 16.33 | 14566 | 0 | 0 | 0 |

### Master win rates for the first deck

| Pair | Stage 2 | Stage 2.5 |
| --- | --- | --- |
| Psy Zoo vs Hisui Legends | 10/36 (27.8%) | 10/36 (27.8%) |
| Hisui Legends vs 4 Seasons Djin | 21/36 (58.3%) | 21/36 (58.3%) |
| Iono Fan vs Peter Dragonite | 22/36 (61.1%) | 22/36 (61.1%) |
| 4 Seasons Djin vs Iono Fan | 29/36 (80.6%) | 29/36 (80.6%) |
| Peter Dragonite vs Psy Zoo | 18/36 (50.0%) | 18/36 (50.0%) |
| Hisui Legends vs Iono Fan | 28/36 (77.8%) | 28/36 (77.8%) |

### Drawn but unused in the Master batch

| Print | Stage 2 rank | Unused / seen | Stage 2.5 rank | Unused / seen |
| --- | --- | --- | --- | --- |
| Energy Switch M5 103 ja | 1 | 222/237 (93.7%) | 1 | 222/237 (93.7%) |
| Energy Switch MEG 115 en | 2 | 66/74 (89.2%) | 2 | 66/74 (89.2%) |
| Hatterene V S12A 65 ja | 3 | 34/39 (87.2%) | 3 | 34/39 (87.2%) |
| Rare Candy MEG 125 en | 4 | 81/95 (85.3%) | 4 | 81/95 (85.3%) |
| Brave Bangle MP 74 ja | 5 | 60/71 (84.5%) | 5 | 60/71 (84.5%) |
| Jacinthe M3 108 ja | 6 | 36/43 (83.7%) | 6 | 36/43 (83.7%) |
| Lucky Ice Pop EVS 150 en | 7 | 62/77 (80.5%) | 7 | 62/77 (80.5%) |
| Super Rod SVG 32 ja | 8 | 30/38 (78.9%) | 8 | 30/38 (78.9%) |
| Mega Dragonite ex ASC 152 en | 9 | 26/35 (74.3%) | 9 | 26/35 (74.3%) |
| Dragonite SIT 131 en | 10 | 19/28 (67.9%) | 10 | 19/28 (67.9%) |
| Switch M6A 103 ja | 11 | 384/569 (67.5%) | 11 | 384/569 (67.5%) |
| Superior Energy Retrieval SVJP 10 ja | 12 | 34/53 (64.2%) | 12 | 34/53 (64.2%) |
| Dragonite MEW 149 en | 13 | 16/25 (64.0%) | 13 | 16/25 (64.0%) |
| Perrin SV5A 92 ja | 14 | 94/147 (63.9%) | 14 | 94/147 (63.9%) |
| Arezu S10A 86 ja | 15 | 92/146 (63.0%) | 15 | 92/146 (63.0%) |
| Switch MEG 130 en | 16 | 40/64 (62.5%) | 16 | 40/64 (62.5%) |
| Pokemon Catcher M6 98 ja | 17 | 143/231 (61.9%) | 17 | 143/231 (61.9%) |
| Zisu S10D 79 ja | 18 | 79/131 (60.3%) | 18 | 79/131 (60.3%) |
| Ancient Cemetery S6K 68 ja | 19 | 96/163 (58.9%) | 19 | 96/163 (58.9%) |
| Iono PAF 80 en | 20 | 21/39 (53.8%) | 20 | 21/39 (53.8%) |

The top 20 follow the existing [per-print counting method](../scripts/yami-summary.cjs). A distinct observed physical card is counted once per seat per game. Entering play or being played counts as use. High unused rates alone cannot distinguish a missed opportunity from an appropriate hold.

## Verification and reproduction

- **314 tests passed.** Eight behavior checks failed against Stage 2 before the gates. Other new tests cover mirror scheduling, the Casual diagnostic explanation and on/off parity. The [full Stage 2 scenarios](../tests/yami-stage2.test.cjs) still pass.
- All 216 Stage 2.5 Master matches matched uninstrumented replays and the previous 216 complete Master records. Each mirror build also repeated the first fresh seed across decks, styles and both assignments, for 90 extra trace comparisons per build. Zero observed transaction rollbacks. No illegal selections or action caps in the Master audit.
- The original recordings were checked again. December 9 T19 benches Zorua, T21 and T23 play Lillie. December 10 T11 uses Crispin, a manual attachment and the guaranteed KO. December 12 T8 evolves Bellibolt ex and uses Electrical Streamer twice from step 58. **Djin T15 step 96 still passes.** The Stage 3 sequence test, planner timing and acceptance experiment remain pending.
- New v2.0 recordings carry engine commit `dcef1488ebbe425b691b4706fb66deacf53af33a` and `planner: false`. The parent engine is `0efdcfb`, packaged at `de8c1c2`. The static stamp identifies the last index.html commit. Only the review branch was updated.

Use Node 24 with a clean checkout of the report revision and its Git history. The commands below rebuild the original Master audit if the previous output is unavailable. The seed schedule lives in the [study runner](../scripts/yami-stage25-study.cjs). The [table generator](../scripts/yami-stage25-report.cjs) checks the engine identifiers and scheduled games. No recording files, live service or credentials are required.

```sh
mkdir -p stage25/base/tests stage2
git show de8c1c2:index.html > stage25/stage2.html
cp stage25/stage2.html stage25/base/index.html
cp -R scripts assets stage25/base/
cp -R tests/fixtures stage25/base/tests/
cp tests/integration-harness.cjs stage25/base/tests/
node stage25/base/scripts/yami-batch.cjs stage2/final 4 12
node scripts/yami-stage25-study.cjs safety 4
node scripts/yami-stage25-study.cjs baseline 4
node scripts/yami-stage25-study.cjs gated 4
node scripts/yami-batch.cjs stage25/master 4 12
node scripts/yami-stage25-report.cjs
node --test --test-concurrency=4 tests/*.test.cjs
node scripts/stamp-hub-build.cjs --check
```

**Stop for review.** Reserve another unseen seed set for Stage 3. Neither the earlier development seeds nor 252601–252610 should be reused for acceptance.
