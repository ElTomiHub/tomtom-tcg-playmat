# Yami AI · Stage 3 bounded planner

**December 13, 2026 · Review branch only**  
[Stage 2.5 baseline](https://github.com/ElTomiHub/tomtom-tcg-playmat/tree/759e909a505edadfdf5adedbe1f2c75cf8ca0680) · [Engine 67063aa](https://github.com/ElTomiHub/tomtom-tcg-playmat/commit/67063aaae8c40e330bca4d40b5509d486f17eae4) · [Code changes](https://github.com/ElTomiHub/tomtom-tcg-playmat/compare/759e909a505edadfdf5adedbe1f2c75cf8ca0680...67063aaae8c40e330bca4d40b5509d486f17eae4) · [Changelog](yami-phase-2b.md) · [Plain text for Claude](https://raw.githubusercontent.com/ElTomiHub/tomtom-tcg-playmat/yami-phase-2b-stage-1/docs/yami-review-latest.txt)

## Decision

**Keep this build on the review branch. The strength target is only partly met.** The recorded Djin pass and Hisui Switch loop are fixed. Competitor beats Casual in 359 of 600 games (59.8%, 95% CI 55.6%–64.0%). Master beats Competitor in 315 of 600 (52.5%, 49.1%–55.9%). The lower bound clears 55% for only one of the two required comparisons.

| First tier vs second | Stage 2.5 → Stage 3 | Losses turned into wins | Wins turned into losses | Paired change with 95% CI |
| --- | --- | ---: | ---: | --- |
| Master vs Competitor | 51.8% → 52.5% | 60 | 56 | +0.67 pp (−2.86 to +4.20) |
| Competitor vs Casual | 61.3% → 59.8% | 36 | 45 | −1.50 pp (−3.85 to +0.85) |
| Master vs Casual | 65.0% → 63.7% | 42 | 50 | −1.33 pp (−4.12 to +1.46) |

The paired intervals use the same 20 seed groups as the win-rate table. All three include zero. Competitor already cleared its target on these openings before Stage 3. Master gained four net wins, with its strongest result on Iono Fan (73/120) and only 59/120 each on Hisui and Peter. Mean game length went from 18.19 to 18.33 turns. Energy Switch rose from 103 to 204 selections across the same 1,800 games.

## What the ablations show

1. **Review Energy and movement first.** In Master vs Competitor, enabling this pattern turned 50 losses into wins and 45 wins into losses. It accounted for 103 additional Energy Switch selections compared with the otherwise identical no-Energy build, yet the net gain was only five wins. Removing it improved Competitor vs Casual by four wins. The pattern also includes attachment, retreat and Switch, so these numbers cannot be attributed to Energy Switch alone.
2. **Review the cost of changing the search target.** With search enabled, Master won 21 previously lost mirrors against Competitor and lost 23 previous wins. Competitor gave up four net wins against Casual. A larger evolved Bench does not guarantee a better attacker.
3. **Measure overlap before expanding gust.** The new gust fallback won zero mirror decisions and changed zero mirror traces. Existing rules still play gust cards. In the 216 Master games, one Boss’s Command came from the new planner and 125 came from existing rules. All 121 Catcher selections came from existing rules. The positive gust scenario confirms the new code is reachable.
4. **Separate shared improvements from Master strength.** Both higher tiers can plan two steps. The small net gain and overlapping intervals do not establish a distinct Master advantage. The current ablations separate patterns, not the independent effects of reply checking, four-step depth or the common no-undo rule.

Two examples show why counting a new action is insufficient. These comparisons change one pattern for the entire game, so a changed result cannot be assigned to the first different action alone.

| Iono Fan mirror | First proposal of the tested pattern | Outcome with the pattern |
| --- | --- | --- |
| 371906, Aggro, Master in human seat | Competitor T8 proposes retreat from Bellibolt ex into Tadbulb for Tiny Charge instead of passing. | Master wins, reversing a loss without Energy planning. |
| 371920, Control, Master in human seat | Master T2 proposes retreat from Wattrel into Tadbulb for Tiny Charge instead of Quick Attack. | Master loses, reversing a win without Energy planning. |

## Regression to review before promotion

The 216 Master games flag **Iono Fan against Hisui**. Iono fell from 8/36 to 2/36, even as it rose from 22/36 to 27/36 against Peter Dragonite. In the Hisui pairing, eight Iono wins became losses and two losses became wins. In seeds 2 Balanced and Control, the first divergence was a different Iono Lightning attachment aimed at Quick Attack. In seed 10 Balanced, Iono replaced a direct attack with a proposed Energy Switch, retreat and Chain Bolt. Hisui also changed decisions, so these are investigation points for both sides.

| Iono wins vs Hisui | Stage 2.5 | Full | Without Energy | Without search | Without gust |
| --- | ---: | ---: | ---: | ---: | ---: |
| Same 36 Master games | 8 | 2 | 8 | 4 | 2 |

Playing without Energy planning restored the baseline win count, with four of the 36 individual outcomes still different. The Energy pattern is the strongest lead on this small sample. These are matched results with reused seeds and styles. They do not establish a population win rate. The next review should weigh the value of keeping an attacker powered against the damage gained now. No post-acceptance tuning was applied.

To repeat this extra check, run the following from the repository root after generating the batches. Both tiers must be set to Master. The before and full winners matched the audited games.

```js
const {prepare,game,variants}=require('./scripts/yami-stage3-study.cjs');
const {jobs}=require('./scripts/yami-batch.cjs');
(async()=>{
  for(const variant of variants){
    const build=prepare(variant);
    let wins=0;
    for(const j of jobs().filter(j=>['HI','IH'].includes(j.pair))){
      const r=await game(build,{...j,tiers:{human:'master',ai:'master'}});
      if(r.winner!=='draw' && j.pair[r.winner==='you'?0:1]==='I')wins++;
    }
    console.log(variant,wins);
  }
})();
```

## What changed

The planner runs after the existing safety, setup, prize and deck rules. It compares the projected result with the existing fallback, keeps the original action on ties, and dispatches just the first step through the normal engine. Yami evaluates the new position again after each action. A proposed line is a prediction, so later priority rules and coin flips can still change the continuation.

| Tier | Maximum steps | Projected candidate boards | Reply check | Recording field |
| --- | ---: | ---: | --- | --- |
| Master | 4 | 64 (51 Energy, 8 search, 5 gust) | Public threats | `planner: true` |
| Competitor | 2 | 20 (12 Energy, 3 search, 5 gust) | None | `planner: true` |
| Casual | 0 | 0 | None | `planner: false` |

The recording flag indicates whether the planner is enabled for that tier. The v2.0 label, style, difficulty and engine commit remain available. Casual still takes the first reasonable candidate where Stage 2.5 did. There is no extra random error. The same-turn reversal check applies to all tiers.

- **Energy and movement.** A line can attach once, transfer one attached Basic Energy, pivot by Switch or a payable retreat, and attack. Stages may be skipped. The search considers up to four distinct hand Energy names and six distinct donor and Energy combinations in stable order. It rejects spending the same Energy on both transfer and retreat.
- **Search and development.** When an eligible full-deck search has already passed the normal Item gates, the planner compares its usual target with eligible alternatives. It can direct a Nest Ball, Ultra Ball or one-card Evolution Incense search into a legal Bench or evolution play in the supported profiles. It does not invent a missing search, inspect an unrevealed seven-card window, or evolve a newly Benched Basic without the engine's same-turn exception. Hisui's discard and target thresholds stay intact.
- **Gust for a KO.** Boss’s Command or a Control Catcher needs a legal slot and lethal damage against the new defender. Catcher uses the current target restriction and a 50% heads branch. A hit resisted down to zero against the current Active can still KO a different defender. Existing prize lines often choose the gust earlier.
- **Same-turn returns.** Yami records a departure only after an actual Switch or retreat. A return has to beat both the previous position and the current one on attack readiness, attached Energy and remaining hand resources. The history is ephemeral and keyed by match and turn. A resumption from a mid-turn snapshot does not recover previous departures.
- **Evaluation.** The comparison includes damage capped at remaining HP, prizes, finishing the match, retaliation, Bench size, Energy retained on backups and costs paid. Master tests a public counterattack after removing a knocked-out defender. The existing threat estimator considers visible attackers and a possible attachment of a publicly observed Basic Energy type. It estimates one reply. It cannot predict a hidden draw or the opponent’s exact move.
- **Scope.** No changes to card text, difficulty checks in the legacy strategy, the Bench floor, production Pages or Supabase. The planner uses the existing effect matcher with a decision-local set index and cache. The offline replay helper now initializes runtime fields for modeled hidden cards so newly drawn and Benched Pokémon can take subsequent actions.

## Recorded decisions

The [scenarios](../tests/yami-stage3.test.cjs) model visible boards using public fixtures. Separately, the offline replay tool restored each original recording at the indicated step with reconstruction seed 1 and then executed the turn. The recording format omits hidden order, some transient state and internal card IDs. Names below describe the verified replay, not knowledge of the original hidden cards.

| Recording and step | Result |
| --- | --- |
| Dec 10 Djin T15, 96 | Stage 2.5 passed. Stage 3 attaches Fighting to Tornadus, transfers Landorus’s Fighting with Energy Switch, then executes Corkscrew Dive for 70. The replay draws one card. The test asserts the actual payment and damage. |
| Dec 13 Hisui T3, 18 | Ultra Ball supplies Hisuian Growlithe. Yami benches it, evolves Qwilfish and uses Sharp Poison. Stage 2.5 already protected this board. The old recording went straight to evolution with no backup. |
| Dec 13 Hisui T13, 80–86 | After the Qwilfish Bench play, the old engine spent two Switches, attached Reversal Energy and discarded it to retreat. The new line uses one Switch into Arcanine, attaches Reversal to the Benched Zoroark and takes the same KO with Proud Fangs. The second Switch stays in hand. The damaged Bench provides the bonus. |
| Dec 13 Hisui T21, 130–132 | Great Ball can legally take nothing, followed by Spell of Failure. In the reconstructed pool, two Pokémon remain across ten deck slots and two Prizes. Both could be outside the seven. The modeled Zoroark and Arcanine score 95 and 67. The recorded step never lists the seven, so a targeting bug is unproven. Reversing the test deck changes the resolution, while the decision to play the Ball stays fixed. |
| Dec 9 Hisui T19, 127 | Ultra Ball and Zorua before later setup. The empty-Bench rule still has priority. |
| Dec 12 Casual Iono T8, 58 | Tadbulb evolves into Bellibolt ex before Thunderous Bolt. The test throws if Casual calls the planner. |
| Dec 9 Hisui T21 and T23, 139 and 148 | Lillie’s Determination is still the first action on both turns. |
| Dec 10 Djin T11, 74 | Crispin, a manual Lightning attachment to Thundurus, then the guaranteed Corkscrew Dive KO. |

**Djin restriction for review.** The dedicated Djin pivot rule can still choose Switch. The planner cannot substitute a generic Switch for it. That restricts the four-step Enamorus route and also rules out proposing a paid retreat when the deck would immediately prefer Switch. A development probe found a third route through Landorus, moving Psychic from Enamorus and using Gaia Crush for 110. The final policy keeps the verified Tornadus route. A future experiment could let the deck approve the projected pivot explicitly and compare the lost donor Energy and opponent reply. No exclusion was removed.

## How to read the results

- Seeds **371901–371920** were reserved after the resistance test exposed a gust issue in the pilot on 310701–310720. No policy or score changes followed the final seed selection. Each build has 20 seeds × five decks × three styles × two seat assignments × three tier pairs. Both players use the same deck and style. As in Stage 2.5, setup is fixed at Master and the assigned tiers take over for the playing turns.
- The first named tier gets one point per win. Draws remain in the denominator and earn no wins. Mean length is in individual player turns. The four saved deck lists, Pokégear print alias and English Peter Dragonite comparison list are unchanged.
- The primary 95% intervals use the mean of the 20 independent seed groups with Student’s t, 19 degrees of freedom. All paired seats, decks and styles for a seed stay together within each row. A second pooled calculation uses 100 deck-and-seed groups for comparison with the Stage 2.5 method. A dagger indicates an all-equal cluster sample with a conservative Hoeffding bound. Subgroup intervals are exploratory and have no multiple-testing correction.
- In the ablation table, each rate is the result **without** that pattern. The signed count is full wins minus ablated wins. All variants retain the no-undo rule. Each pattern has independent candidate slots. If the removed pattern never won a decision, the same deterministic path can be reused. The runner actually replays all affected games and independently checks every seventeenth unaffected index against the full trace. Overlapping effects need not add up.
- Energy Switch totals count dispatched cards for both seats. Each tier plays in 1,200 of the 1,800 mirrors. Pattern counts measure selected first steps, so multiple steps can belong to one turn, including cases that recommend the same initial action as the fallback.
- The separate Master regression batch uses the 216 historical games, seeds 1–12, six pairings and the same three styles as before. Each game runs with diagnostics on and off. The card table combines both top twenties. The denominator counts distinct card copies seen, including starting cards, draws and cards entering play. It does not count repeated hands as new draws.

### Seat-swapped mirrors

| Pair | 2.5 wins | 95% CI | Stage 3 wins | 95% CI | Draws 2.5 / 3 | Turns 2.5 / 3 |
| --- | --- | --- | --- | --- | --- | --- |
| Master vs Competitor | 311/600 (51.8%) | 48.9%–54.8% | 315/600 (52.5%) | 49.1%–55.9% | 0 / 0 | 17.25 / 17.49 |
| Competitor vs Casual | 368/600 (61.3%) | 57.1%–65.5% | 359/600 (59.8%) | 55.6%–64.0% | 0 / 0 | 18.91 / 18.98 |
| Master vs Casual | 390/600 (65.0%) | 60.8%–69.2% | 382/600 (63.7%) | 58.9%–68.4% | 0 / 0 | 18.43 / 18.52 |

### Check using the previous deck and seed clusters

| Pair | 2.5 CI | Stage 3 CI |
| --- | --- | --- |
| Master vs Competitor | 48.8%–54.8% | 49.1%–55.9% |
| Competitor vs Casual | 57.3%–65.4% | 55.6%–64.0% |
| Master vs Casual | 61.0%–69.0% | 59.3%–68.0% |

### Master vs Competitor

| Group | 2.5 wins | 95% CI | Stage 3 wins | 95% CI | Draws 2.5 / 3 | Turns 2.5 / 3 |
| --- | --- | --- | --- | --- | --- | --- |
| Hisui Legends | 61/120 (50.8%) | 45.5%–56.2% | 59/120 (49.2%) | 41.8%–56.5% | 0 / 0 | 16.73 / 17.04 |
| 4 Seasons Djin | 57/120 (47.5%) | 40.2%–54.8% | 62/120 (51.7%) | 42.6%–60.8% | 0 / 0 | 21.39 / 21.48 |
| Iono Fan | 73/120 (60.8%) | 52.7%–68.9% | 73/120 (60.8%) | 50.9%–70.7% | 0 / 0 | 15.19 / 15.32 |
| Peter Dragonite | 61/120 (50.8%) | 42.6%–59.0% | 59/120 (49.2%) | 42.7%–55.6% | 0 / 0 | 15.09 / 15.74 |
| Psy Zoo | 59/120 (49.2%) | 44.4%–53.9% | 62/120 (51.7%) | 46.1%–57.3% | 0 / 0 | 17.82 / 17.85 |
| Aggro | 112/200 (56.0%) | 51.1%–60.9% | 111/200 (55.5%) | 51.1%–59.9% | 0 / 0 | 17.00 / 17.36 |
| Balanced | 98/200 (49.0%) | 43.5%–54.5% | 105/200 (52.5%) | 45.6%–59.4% | 0 / 0 | 17.17 / 17.19 |
| Control | 101/200 (50.5%) | 46.1%–54.9% | 99/200 (49.5%) | 43.3%–55.7% | 0 / 0 | 17.56 / 17.92 |

### Competitor vs Casual

| Group | 2.5 wins | 95% CI | Stage 3 wins | 95% CI | Draws 2.5 / 3 | Turns 2.5 / 3 |
| --- | --- | --- | --- | --- | --- | --- |
| Hisui Legends | 75/120 (62.5%) | 52.7%–72.3% | 83/120 (69.2%) | 58.6%–79.7% | 0 / 0 | 17.76 / 18.02 |
| 4 Seasons Djin | 71/120 (59.2%) | 51.8%–66.5% | 70/120 (58.3%) | 51.4%–65.3% | 0 / 0 | 21.51 / 21.58 |
| Iono Fan | 70/120 (58.3%) | 46.6%–70.1% | 69/120 (57.5%) | 46.9%–68.1% | 0 / 0 | 17.28 / 17.06 |
| Peter Dragonite | 77/120 (64.2%) | 54.9%–73.4% | 71/120 (59.2%) | 48.6%–69.7% | 0 / 0 | 18.01 / 18.49 |
| Psy Zoo | 75/120 (62.5%) | 52.7%–72.3% | 66/120 (55.0%) | 44.8%–65.2% | 0 / 0 | 19.98 / 19.73 |
| Aggro | 119/200 (59.5%) | 53.7%–65.3% | 113/200 (56.5%) | 51.4%–61.6% | 0 / 0 | 18.62 / 18.84 |
| Balanced | 128/200 (64.0%) | 55.8%–72.2% | 125/200 (62.5%) | 55.1%–69.9% | 0 / 0 | 18.54 / 18.61 |
| Control | 121/200 (60.5%) | 54.3%–66.7% | 121/200 (60.5%) | 54.2%–66.8% | 0 / 0 | 19.57 / 19.48 |

### Master vs Casual

| Group | 2.5 wins | 95% CI | Stage 3 wins | 95% CI | Draws 2.5 / 3 | Turns 2.5 / 3 |
| --- | --- | --- | --- | --- | --- | --- |
| Hisui Legends | 81/120 (67.5%) | 57.5%–77.5% | 86/120 (71.7%) | 63.2%–80.1% | 0 / 0 | 17.38 / 17.13 |
| 4 Seasons Djin | 74/120 (61.7%) | 54.5%–68.9% | 77/120 (64.2%) | 56.1%–72.3% | 0 / 0 | 21.50 / 21.41 |
| Iono Fan | 89/120 (74.2%) | 63.9%–84.4% | 85/120 (70.8%) | 60.1%–81.5% | 0 / 0 | 16.07 / 15.93 |
| Peter Dragonite | 74/120 (61.7%) | 53.6%–69.7% | 71/120 (59.2%) | 49.2%–69.1% | 0 / 0 | 17.08 / 18.01 |
| Psy Zoo | 72/120 (60.0%) | 49.1%–70.9% | 63/120 (52.5%) | 40.8%–64.2% | 0 / 0 | 20.10 / 20.14 |
| Aggro | 131/200 (65.5%) | 59.0%–72.0% | 126/200 (63.0%) | 57.5%–68.5% | 0 / 0 | 18.07 / 18.27 |
| Balanced | 134/200 (67.0%) | 61.1%–72.9% | 130/200 (65.0%) | 58.3%–71.7% | 0 / 0 | 17.91 / 18.12 |
| Control | 125/200 (62.5%) | 55.1%–69.9% | 126/200 (63.0%) | 55.7%–70.3% | 0 / 0 | 19.29 / 19.18 |

### Stage 3 by deck and style

| Deck | Style | Master vs Competitor | Competitor vs Casual | Master vs Casual |
| --- | --- | --- | --- | --- |
| Hisui Legends | Aggro | 22/40 (55.0%) · 44.5%–65.5% | 28/40 (70.0%) · 58.2%–81.8% | 28/40 (70.0%) · 56.0%–84.0% |
| Hisui Legends | Balanced | 18/40 (45.0%) · 37.8%–52.2% | 26/40 (65.0%) · 49.6%–80.4% | 29/40 (72.5%) · 60.6%–84.4% |
| Hisui Legends | Control | 19/40 (47.5%) · 31.4%–63.6% | 29/40 (72.5%) · 56.4%–88.6% | 29/40 (72.5%) · 56.4%–88.6% |
| 4 Seasons Djin | Aggro | 21/40 (52.5%) · 40.6%–64.4% | 22/40 (55.0%) · 44.5%–65.5% | 24/40 (60.0%) · 47.8%–72.2% |
| 4 Seasons Djin | Balanced | 21/40 (52.5%) · 36.4%–68.6% | 24/40 (60.0%) · 45.6%–74.4% | 26/40 (65.0%) · 49.6%–80.4% |
| 4 Seasons Djin | Control | 20/40 (50.0%) · 39.3%–60.7% | 24/40 (60.0%) · 45.6%–74.4% | 27/40 (67.5%) · 53.8%–81.2% |
| Iono Fan | Aggro | 24/40 (60.0%) · 47.8%–72.2% | 24/40 (60.0%) · 45.6%–74.4% | 31/40 (77.5%) · 63.3%–91.7% |
| Iono Fan | Balanced | 27/40 (67.5%) · 51.8%–83.2% | 23/40 (57.5%) · 41.8%–73.2% | 27/40 (67.5%) · 50.1%–84.9% |
| Iono Fan | Control | 22/40 (55.0%) · 44.5%–65.5% | 22/40 (55.0%) · 40.0%–70.0% | 27/40 (67.5%) · 53.8%–81.2% |
| Peter Dragonite | Aggro | 19/40 (47.5%) · 38.3%–56.7% | 22/40 (55.0%) · 40.0%–70.0% | 25/40 (62.5%) · 49.6%–75.4% |
| Peter Dragonite | Balanced | 23/40 (57.5%) · 43.8%–71.2% | 25/40 (62.5%) · 49.6%–75.4% | 25/40 (62.5%) · 49.6%–75.4% |
| Peter Dragonite | Control | 17/40 (42.5%) · 31.0%–54.0% | 24/40 (60.0%) · 45.6%–74.4% | 21/40 (52.5%) · 36.4%–68.6% |
| Psy Zoo | Aggro | 25/40 (62.5%) · 52.1%–72.9% | 17/40 (42.5%) · 31.0%–54.0% | 18/40 (45.0%) · 34.5%–55.5% |
| Psy Zoo | Balanced | 16/40 (40.0%) · 30.4%–49.6% | 27/40 (67.5%) · 50.1%–84.9% | 23/40 (57.5%) · 40.1%–74.9% |
| Psy Zoo | Control | 21/40 (52.5%) · 47.3%–57.7% | 22/40 (55.0%) · 40.0%–70.0% | 22/40 (55.0%) · 38.2%–71.8% |

### Energy Switch selections

| Tier | 2.5 | Stage 3 | Change |
| --- | --- | --- | --- |
| Master | 71 | 143 | +72 |
| Competitor | 32 | 61 | +29 |
| Casual | 0 | 0 | 0 |
| Total | 103 | 204 | +101 |

### Pattern ablation

| Removed | Selected steps | Replayed | Unchanged checks | Changed traces | Energy Switch | Master vs Competitor | Competitor vs Casual | Master vs Casual |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Energy | 1820 | 915 | 48 | 855 | 101 | 310/600 (51.7%) · +5 | 363/600 (60.5%) · -4 | 385/600 (64.2%) · -3 |
| Search | 389 | 413 | 80 | 333 | 190 | 317/600 (52.8%) · -2 | 363/600 (60.5%) · -4 | 385/600 (64.2%) · -3 |
| Gust | 0 | 106 | 106 | 0 | 204 | 315/600 (52.5%) · 0 | 359/600 (59.8%) · 0 | 382/600 (63.7%) · 0 |

### Planner calls during the Node study

| Tier | Calls | Mean ms | Max ms | Energy | Search | Gust |
| --- | --- | --- | --- | --- | --- | --- |
| Master | 15261 | 2.206 | 316.03 | 1061 | 204 | 0 |
| Competitor | 16919 | 1.006 | 15.98 | 759 | 185 | 0 |

### Master regression batch

| Build | Games | Turns/game | Decisions | Failed resolutions | Illegal | Forced stops | Energy Switch |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 2.5 | 216 | 16.33 | 14566 | 0 | 0 | 0 | 23 |
| 3 | 216 | 16.82 | 15073 | 0 | 0 | 0 | 43 |

### Master matchups

| First deck vs second | 2.5 wins | Stage 3 wins | Net wins |
| --- | --- | --- | --- |
| Psy Zoo vs Hisui Legends | 10/36 (27.8%) | 12/36 (33.3%) | +2 |
| Hisui Legends vs 4 Seasons Djin | 21/36 (58.3%) | 19/36 (52.8%) | -2 |
| Iono Fan vs Peter Dragonite | 22/36 (61.1%) | 27/36 (75.0%) | +5 |
| 4 Seasons Djin vs Iono Fan | 29/36 (80.6%) | 30/36 (83.3%) | +1 |
| Peter Dragonite vs Psy Zoo | 18/36 (50.0%) | 21/36 (58.3%) | +3 |
| Hisui Legends vs Iono Fan | 28/36 (77.8%) | 34/36 (94.4%) | +6 |

### Drawn but unused

| Print | 2.5 rank | Unused / seen | Stage 3 rank | Unused / seen |
| --- | --- | --- | --- | --- |
| Energy Switch M5 103 ja | 1 | 222/237 (93.7%) | 1 | 229/254 (90.2%) |
| Energy Switch MEG 115 en | 2 | 66/74 (89.2%) | 4 | 67/83 (80.7%) |
| Hatterene V S12A 65 ja | 3 | 34/39 (87.2%) | 7 | 25/32 (78.1%) |
| Rare Candy MEG 125 en | 4 | 81/95 (85.3%) | 3 | 84/102 (82.4%) |
| Brave Bangle MP 74 ja | 5 | 60/71 (84.5%) | 5 | 58/73 (79.5%) |
| Jacinthe M3 108 ja | 6 | 36/43 (83.7%) | 2 | 42/50 (84.0%) |
| Lucky Ice Pop EVS 150 en | 7 | 62/77 (80.5%) | 6 | 59/75 (78.7%) |
| Super Rod SVG 32 ja | 8 | 30/38 (78.9%) | 9 | 30/41 (73.2%) |
| Mega Dragonite ex ASC 152 en | 9 | 26/35 (74.3%) | 13 | 23/37 (62.2%) |
| Dragonite SIT 131 en | 10 | 19/28 (67.9%) | 8 | 22/30 (73.3%) |
| Switch M6A 103 ja | 11 | 384/569 (67.5%) | 25 | 287/592 (48.5%) |
| Superior Energy Retrieval SVJP 10 ja | 12 | 34/53 (64.2%) | 20 | 31/56 (55.4%) |
| Dragonite MEW 149 en | 13 | 16/25 (64.0%) | 10 | 18/27 (66.7%) |
| Perrin SV5A 92 ja | 14 | 94/147 (63.9%) | 21 | 82/149 (55.0%) |
| Arezu S10A 86 ja | 15 | 92/146 (63.0%) | 12 | 93/148 (62.8%) |
| Switch MEG 130 en | 16 | 40/64 (62.5%) | 17 | 38/66 (57.6%) |
| Pokemon Catcher M6 98 ja | 17 | 143/231 (61.9%) | 11 | 153/241 (63.5%) |
| Zisu S10D 79 ja | 18 | 79/131 (60.3%) | 15 | 76/123 (61.8%) |
| Ancient Cemetery S6K 68 ja | 19 | 96/163 (58.9%) | 16 | 101/165 (61.2%) |
| Iono PAF 80 en | 20 | 21/39 (53.8%) | 30 | 20/46 (43.5%) |
| Energy Retrieval M4 104 ja | 29 | 14/31 (45.2%) | 14 | 18/29 (62.1%) |
| Judge SV4A 342 ja | 22 | 105/197 (53.3%) | 18 | 111/195 (56.9%) |
| Pokémon Catcher POR 82 en | 33 | 27/64 (42.2%) | 19 | 33/59 (55.9%) |

## Performance and checks

The pre-tuning browser budget was **5 ms mean and 25 ms maximum** per planner decision, with 64 and 20 candidate-board slots. The initial Node stress probe showed expensive repeated card matching. Caching exact lookups within a decision, indexing by set and avoiding redundant Djin pivots kept the same work limits. The limits are deterministic. There is no wall-clock abort that would make the chosen move depend on CPU load. The measured maximum is not a guaranteed deadline.

| Runtime | Tier | Timed calls | Mean ms | Max ms | Max during warm-up ms |
| --- | --- | ---: | ---: | ---: | ---: |
| Edge 159.0.4402.55 | Master | 120 | 4.23 | 14.50 | 16.00 |
| Edge 159.0.4402.55 | Competitor | 120 | 0.93 | 2.70 | 3.70 |
| Node 24.22.3 | Master | 120 | 6.46 | 23.86 | 23.24 |
| Node 24.22.3 | Competitor | 120 | 1.33 | 3.54 | 9.26 |

These samples use the production inline script from the review branch in [the benchmark](../scripts/yami-stage3-benchmark.cjs) with a stubbed UI and four repeated positions per tier. It runs Djin step 96, a wider field with multiple Energy types, a search and a gust. Three warm-up rounds precede 30 measured rounds per position. The wider field produced the longest warm call. Chrome exited at startup on this machine, so the browser run used a fresh headless Microsoft Edge profile. The browser sample met both targets. The isolated Node Master mean exceeded 5 ms. Under concurrent simulation the Master wall-clock maximum was **316.03 ms**, well above 25 ms. That measurement includes host scheduling, and the harness uses the faster study matcher. It should be treated as a latency risk. Neither benchmark includes rendering, the legacy strategy or effect resolution. Casual has zero planner calls.

- All **12 Stage 3 checks passed**, including both original failures, a four-step generic route, the deck restriction, depth limits, reply isolation, no-undo, a live search, the resisted gust and scheduling. Before the planner, the Djin and loop tests failed. The protected Bench, Great Ball and Casual checks already passed. The additional zero-damage gust test failed during development and passed after the correction.
- The two 216-game batches verified diagnostic-on/off trace parity. There were zero observed transaction rollbacks, illegal selections, resolution failures or forced stops in those batches. All fresh mirror builds and ablation replays completed without a rollback. No recording JSON is committed.
- The broader branch-compatible test selection passed **358/359**. The opening UI status test in [playmat-flow](../tests/playmat-flow.test.cjs) still sees “Play Trainer” on turn 1. The same assertion failed on the unmodified Stage 2.5 HTML and matching fixtures. No unrelated UI or card work is included.

## Reproduction

Use Node 24.22.3, the committed fixtures and the Stage 2.5 HTML blob `844ba956705e05e8dc381036b5ca8da303fd5995`. Commands below use a POSIX shell at the repository root. The simulation uses local files only. The trace study aborts on a rollback, cancellation, incomplete match or mismatched check.

```sh
mkdir -p stage3
git show 759e909a505edadfdf5adedbe1f2c75cf8ca0680:index.html > stage3/stage25.html
node scripts/yami-stage3-study.cjs before 5
node scripts/yami-stage3-study.cjs all 6
node scripts/yami-batch.cjs stage3/final 4 12
mkdir -p stage3/control
git archive 759e909a505edadfdf5adedbe1f2c75cf8ca0680 index.html tests scripts assets/starter-library.js assets/hub-build.js | tar -x -C stage3/control
(cd stage3/control && node scripts/yami-batch.cjs ../before 4 12)
node scripts/yami-stage3-report.cjs > stage3/tables.md
node --test tests/yami-stage3.test.cjs tests/yami-stage2.test.cjs tests/yami-stage25.test.cjs tests/yami-audit.test.cjs
node scripts/yami-stage3-benchmark.cjs "/path/to/msedge" 30
```

For reviewers, the [latest plain text export](https://raw.githubusercontent.com/ElTomiHub/tomtom-tcg-playmat/yami-phase-2b-stage-1/docs/yami-review-latest.txt) contains the newest changelog entry, complete report and unified code diff. Attach that single text file if a reviewer cannot open a URL. It contains no private recording files. For future review checkpoints, regenerate it after committing the engine and writing the report and stamp, then include the export in the documentation commit.

```sh
node scripts/yami-review.cjs 759e909a505edadfdf5adedbe1f2c75cf8ca0680 docs/yami-stage-3.md 67063aaae8c40e330bca4d40b5509d486f17eae4
```
