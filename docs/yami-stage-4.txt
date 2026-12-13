# Yami Stage 4 · Which unused cards were worth playing?

13 December 2026 · [3d engine 97cfb00](https://github.com/ElTomiHub/tomtom-tcg-playmat/commit/97cfb006081970fd09973f5abc37f671ed023510) · [Claude review packet](https://raw.githubusercontent.com/ElTomiHub/tomtom-tcg-playmat/yami-phase-2b-stage-1/docs/yami-review-latest.txt) · [Decision CSV](https://raw.githubusercontent.com/ElTomiHub/tomtom-tcg-playmat/yami-phase-2b-stage-1/docs/yami-stage-4-decisions.csv)

**Rare Candy was the only likely miss under the requested card-level test.** Playing it immediately in Peter Dragonite gained 35 wins in 840 paired trials, **+4.2 percentage points** with a game-clustered 95% interval of **+1.0 to +7.3**. The evidence comes from nine games, and a stricter first-opportunity check includes zero. Treat it as a candidate for a targeted test. No Stage 4 gameplay changes have been made.

The frozen planner passed its separate [3d regression](yami-stage-3d.md). The recorded Djin turn 15 still completes. In the new Iono game, Gapejaw Bog changed damage and some later results. It did not change the four tested first actions. [The replay section](#four-december-13-recordings) separates card legality, turn priorities and modeled wins.

## Results by card

The audit found **2,085 distinct decision positions** in 60 Master games. Holding more than one card produced 2,711 card comparisons and **54,220 matched pairs**. A is Yami’s actual action. B is immediate use of the held card. Each row’s denominator for each arm is 20 × spots. Positive differences favor B. Gains and losses count paired changes in the acting player’s win status.

| Card | Spots | Games | A wins | B wins | Gains/losses | B − A, pp [95% CI] | Top reason | Assessment |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Hatterene V | 113 | 12 | 1488 | 1532 | 244/200 | +1.9 [-5.0, 8.9] | NO_RULE × 59 | Inconclusive |
| Super Rod | 116 | 18 | 577 | 541 | 134/170 | -1.6 [-7.1, 4.0] | OUTRANKED × 88 | Justified hold |
| Jacinthe | 46 | 11 | 704 | 722 | 56/38 | +2.0 [-4.4, 8.3] | OUTRANKED × 40 | Inconclusive |
| Rare Candy | 42 | 9 | 378 | 413 | 82/47 | +4.2 [1.0, 7.3] | OUTRANKED × 38 | Likely miss |
| Brave Bangle | 137 | 18 | 1111 | 1115 | 106/102 | +0.1 [-1.8, 2.1] | OUTRANKED × 119 | Inconclusive |
| Lucky Ice Pop | 119 | 13 | 1242 | 1334 | 253/161 | +3.9 [-3.1, 10.8] | OUTRANKED × 96 | Inconclusive |
| Energy Switch | 575 | 51 | 4267 | 4238 | 1186/1215 | -0.3 [-3.6, 3.1] | OUTRANKED × 401 | Justified hold |
| Switch M6A | 850 | 52 | 11475 | 11257 | 1509/1727 | -1.3 [-4.3, 1.7] | OUTRANKED × 563 | Justified hold |
| Perrin | 49 | 17 | 852 | 770 | 53/135 | -8.4 [-13.9, -2.9] | OUTRANKED × 34 | Justified hold |
| Mega Dragonite ex | 17 | 9 | 145 | 114 | 19/50 | -9.1 [-24.6, 6.3] | OUTRANKED × 15 | Untestable |
| Tatsugiri | 49 | 9 | 672 | 643 | 68/97 | -3.0 [-8.7, 2.8] | OUTRANKED × 28 | Justified hold |
| Pokémon Catcher | 598 | 35 | 5669 | 5876 | 1084/877 | +1.7 [-0.1, 3.6] | OUTRANKED × 394 | Inconclusive |

The decision-weighted analysis has one likely miss, five justified holds, five inconclusive results and one sparse card. The 95,920 distinct continuation runs include one shared A per decision per seed and one B per card per seed. There were zero draws or transaction rollbacks. In 2,080 pairs neither arm needed further randomness. All 116 Super Rod comparisons were checked using ranked recovery targets and the same baseline win counts.

### The only proposed rule · Compare Rare Candy with Dragonair

In Peter Dragonite, when the existing policy wants to evolve Dratini into Dragonair, also score legal Rare Candy evolutions from eligible Dratini before committing. Compare the resulting Active and Bench, immediate attack, survival, prizes and the value of Dragonair’s Evolutionary Guidance. Prefer Candy only on a strict improvement. Preserve Bench rescue and a guaranteed winning attack. Leave the current move in place on ties. Validate on new openings before adoption.

- Five decisions chose Dragonair while holding legal Candy. Across those 100 pairs, A won 56 and B won 79. That accounts for 23 of the 35 net wins. This subset was identified after looking at the results.
- At seed 751507, T4, decision 20016, Yami evolved a Benched Dratini while an Active Dratini with one Energy faced Mr. Mime. Immediate Rare Candy into Mega Dragonite ex won 10/20 versus 0/20. At 751513, T11, decision 38019, Candy into Dragonite won 10/20 versus 5/20 for Dragonair.
- At 751514, T4, decision 41000, the Bench was empty. Playing Tatsugiri first won 12/20, while forcing Candy won 7/20. At the four Bench-safety decisions together, forcing Candy lost six net wins.
- Two openings supplied 27 of the 42 decisions. Dropping each opening individually left the point estimate between +3.0 and +4.9 pp, with seven of nine intervals still above zero. Keeping only the first legal hold each turn left 22 decisions and **+3.6 pp [−1.7, +9.0]**. This sensitivity check and the 12 unadjusted card comparisons limit confidence.

### What the other results mean

- **Perrin and Switch M6A.** Forcing Perrin early lost 82 net wins and its entire interval was negative. Switch had 850 legal holds, but forcing it lost 110 net wins. Djin accounted for 168 net losses, partly offset by gains elsewhere. A rise in the unused rate alone gives no reason to force either card.
- **Energy Switch.** The pooled change was −0.3 pp. Iono’s positive estimate and the negative estimates for Djin and Peter all include zero. The recorded Chain Bolt remains a useful specific example of a successful transfer.
- **Pokémon Catcher.** The overall lower bound was −0.1 pp. Psy Zoo alone showed +2.7 [+0.2, +5.2], while Peter showed −1.0 [−5.3, +3.4]. These are exploratory deck splits. Catcher misses the pooled test and receives no rule proposal.
- **Hatterene V, Jacinthe, Brave Bangle and Lucky Ice Pop.** All four have positive point estimates with intervals spanning zero. Hatterene is the only card for which NO_RULE was the most frequent explanation. Lucky Ice Pop’s +3.9 pp comes with a wide −3.1 to +10.8 interval.
- **Peter’s other Pokémon.** Mega Dragonite ex had 128 illegal observations and just 17 legal holds. Its negative estimate is too sparse to classify. Tatsugiri lost 29 net wins when forced, while the existing rescue still chose it in the recording.

## Why the cards were held

OUTRANKED means another priority ran first. NO_RULE means no relevant selection predicate fired. GATED means a policy excluded it. NOT_GENERATED means the AI made no eligible candidate. SCORED_LOW means a scored alternative lost. These are decision-level counts. Illegal observations never enter the A/B panel.

| Card | Chosen | Legal hold | Illegal | Non-play counts when legal |
| --- | --- | --- | --- | --- |
| Hatterene V | 2 | 113 | 20 | NO_RULE × 59, OUTRANKED × 54 |
| Super Rod | 7 | 116 | 94 | OUTRANKED × 88, NO_RULE × 28 |
| Jacinthe | 2 | 46 | 147 | OUTRANKED × 40, SCORED_LOW × 6 |
| Rare Candy | 6 | 42 | 172 | OUTRANKED × 38, GATED × 4 |
| Brave Bangle | 16 | 137 | 0 | OUTRANKED × 119, NO_RULE × 18 |
| Lucky Ice Pop | 19 | 119 | 0 | OUTRANKED × 96, NO_RULE × 23 |
| Energy Switch | 17 | 575 | 120 | OUTRANKED × 401, NO_RULE × 122, NOT_GENERATED × 52 |
| Switch M6A | 78 | 850 | 40 | OUTRANKED × 563, GATED × 163, NO_RULE × 124 |
| Perrin | 11 | 49 | 168 | OUTRANKED × 34, SCORED_LOW × 15 |
| Mega Dragonite ex | 3 | 17 | 128 | OUTRANKED × 15, NO_RULE × 2 |
| Tatsugiri | 16 | 49 | 0 | OUTRANKED × 28, NO_RULE × 21 |
| Pokémon Catcher | 36 | 598 | 39 | OUTRANKED × 394, GATED × 137, NOT_GENERATED × 67 |

## Results by deck

| Card | Spots | Games | A wins | B wins | Gains/losses | B − A, pp [95% CI] | Top reason |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Psy Zoo · Hatterene V | 113 | 12 | 1488 | 1532 | 244/200 | +1.9 [-5.0, 8.9] | NO_RULE × 59 |
| Iono Fan · Super Rod | 28 | 7 | 102 | 104 | 42/40 | +0.4 [-5.4, 6.1] | OUTRANKED × 28 |
| 4 Seasons Djin · Super Rod | 88 | 11 | 475 | 437 | 92/130 | -2.2 [-9.8, 5.5] | OUTRANKED × 60 |
| Psy Zoo · Jacinthe | 46 | 11 | 704 | 722 | 56/38 | +2.0 [-4.4, 8.3] | OUTRANKED × 40 |
| Peter Dragonite · Rare Candy | 42 | 9 | 378 | 413 | 82/47 | +4.2 [1.0, 7.3] | OUTRANKED × 38 |
| 4 Seasons Djin · Brave Bangle | 137 | 18 | 1111 | 1115 | 106/102 | +0.1 [-1.8, 2.1] | OUTRANKED × 119 |
| Peter Dragonite · Lucky Ice Pop | 119 | 13 | 1242 | 1334 | 253/161 | +3.9 [-3.1, 10.8] | OUTRANKED × 96 |
| Iono Fan · Energy Switch | 205 | 19 | 1117 | 1200 | 477/394 | +2.0 [-3.9, 7.9] | OUTRANKED × 160 |
| 4 Seasons Djin · Energy Switch | 196 | 21 | 1460 | 1411 | 321/370 | -1.3 [-6.5, 4.0] | OUTRANKED × 121 |
| Peter Dragonite · Energy Switch | 174 | 16 | 1690 | 1627 | 388/451 | -1.8 [-8.9, 5.3] | OUTRANKED × 120 |
| Hisui Legends · Switch M6A | 356 | 24 | 6515 | 6409 | 375/481 | -1.5 [-5.2, 2.2] | OUTRANKED × 232 |
| Psy Zoo · Switch M6A | 341 | 24 | 3926 | 3982 | 992/936 | +0.8 [-6.3, 7.9] | OUTRANKED × 223 |
| 4 Seasons Djin · Switch M6A | 153 | 22 | 1034 | 866 | 142/310 | -5.5 [-10.7, -0.3] | OUTRANKED × 108 |
| Hisui Legends · Perrin | 49 | 17 | 852 | 770 | 53/135 | -8.4 [-13.9, -2.9] | OUTRANKED × 34 |
| Peter Dragonite · Mega Dragonite ex | 17 | 9 | 145 | 114 | 19/50 | -9.1 [-24.6, 6.3] | OUTRANKED × 15 |
| Peter Dragonite · Tatsugiri | 49 | 9 | 672 | 643 | 68/97 | -3.0 [-8.7, 2.8] | OUTRANKED × 28 |
| Psy Zoo · Pokémon Catcher | 416 | 25 | 4630 | 4856 | 842/616 | +2.7 [0.2, 5.2] | OUTRANKED × 282 |
| 4 Seasons Djin · Pokémon Catcher | 78 | 14 | 281 | 282 | 68/67 | +0.1 [-1.7, 1.8] | OUTRANKED × 38 |
| Peter Dragonite · Pokémon Catcher | 104 | 12 | 758 | 738 | 174/194 | -1.0 [-5.3, 3.4] | OUTRANKED × 74 |

## Four December 13 recordings

All four have the 3c stamp `ae24725` and Master difficulty. Steps below are zero-based. [Replay evidence](yami-stage-4-replays.json) contains aggregate arm counts, reasons and sampled seed ranges. Original match files remain private.

The tables show **wins out of 20** for the recorded side. A takes the recorded first action. Each B column immediately plays that card instead, then both sides use 3d at Master in the recorded style. A dash means the card was absent or there was no legal unchosen comparison. Each opening is one match, so these 920 extra pairs across 46 comparisons cannot support a clustered population estimate. They are excluded from the main audit.

The replay starts from visible boards, hands and printed card identities. It holds later unambiguous prize clues fixed and resamples unknown deck and prize slots without replacement within each side. Both arms get the same sample and future random seed. Starting at 550000000, each position uses its own block of 100, offsets 0–19 for hidden slots and 40–59 for future draws and coins. Recovering transient flags and internal IDs is approximate. A human opponent becomes a Master bot. A modeled win therefore need not match the original result.

### Hisui Legends vs Iono Fan · Control

**Gapejaw Bog does damage, but it does not explain the repeated holds in the positions tested.** At steps 69, 105, 112 and 113, removing the Stadium entirely for a first-action probe left the same selections. In a second check the card remained visible, with only that copy’s damage disabled for both players. The opening action stayed the same in all paired samples. Removing damage can change the later match for either deck, including Hisui’s benefit from a damaged Bench.

| Turn / step | Stadium | A action | A | Clavel | Ultra Ball | Generator | Voltorb |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 10 / 69 | Gapejaw Bog | Levincia | 5 | 12 | 0 | — | — |
| 10 / 69 | Bog, damage off | Levincia | 5 | 12 | 0 | — | — |
| 10 / 77 | Levincia | Thunderous Bolt | 8 | 9 | 12 | — | — |
| 12 / 91 | Levincia | Electrical Streamer | 17 | 17 | 20 | — | — |
| 12 / 96 | Levincia | Chain Bolt | 17 | 17 | 17 | — | — |
| 14 / 105 | Gapejaw Bog | Chain Bolt | 20 | 20 | 20 | 20 | — |
| 14 / 105 | Bog, damage off | Chain Bolt | 20 | 20 | 20 | 20 | — |
| 16 / 112 | Gapejaw Bog | Electrical Streamer | 13 | 13 | 15 | 13 | 13 |
| 16 / 112 | Bog, damage off | Electrical Streamer | 19 | 17 | 20 | 17 | 19 |
| 16 / 113 | Gapejaw Bog | Thunderous Bolt | 14 | 13 | 17 | 14 | 14 |
| 16 / 113 | Bog, damage off | Thunderous Bolt | 18 | 18 | 20 | 17 | 18 |

- **Turn 10.** Iono replaced Bog with Levincia immediately. At #69, Clavel improved the sample by seven wins, with eight gains and one loss. Ultra Ball lost five. At #77, just before Thunderous Bolt, Ultra Ball improved by four. This reversal matters for the interpretation of an unused card.
- **Turn 12.** Levincia was already in play. The recording used Electrical Streamer on Voltorb at #91. Reconstructing that step naturally selected a regular Lightning attachment in all 20 samples. A therefore explicitly replays the recorded ability and target. The later Chain Bolt took a knockout.
- **Turn 14.** The Voltorb already in the Active Spot took a knockout with Chain Bolt. All arms won all 20 modeled continuations. This position has no room for a measured gain.
- **Turn 16.** The Bench was down to two. The extra Voltorb in hand took 20 damage every time it was forced onto the Bench under Bog. It changed zero paired wins or losses at either step, with or without damage. With damage enabled, Ultra Ball gained two wins before Electrical Streamer and three immediately before Thunderous Bolt. Generator had no net gain. Disabling Bog improved the baseline itself by six and four wins, respectively.
- All 19 legal holds in the seven original positions were **OUTRANKED**. The winning rules were Stadium setup, pre-prize setup, or a projected knockout. Four successive attacks took prizes. The observed issue is a lack of development alongside those attacks.

### Hisui Legends vs Peter Dragonite · Balanced

| Turn / step | A action | A | Mega Dragonite ex | Rare Candy | Tatsugiri | Catcher |
| --- | --- | --- | --- | --- | --- | --- |
| 3 / 15 | Nemona | — | Illegal | — | — | — |
| 5 / 36 | Evolutionary Guidance | 11 | 13 | — | — | 15 |
| 7 / 45 | Lightning Energy | 11 | Illegal | — | — | 7 |
| 9 / 54 | Lucky Ice Pop | 10 | Illegal | — | 9 | — |
| 11 / 64 | Dragonair | 13 | Illegal | — | 10 | — |
| 13 / 75 | Wing Attack | 1 | 2 | Illegal | 4 | — |
| 15 / 84 | Water Energy | 0 | 0 | Illegal | 0 | — |
| 17 / 95 | Water Energy | 8 | 0 | Illegal | 9 | — |
| 19 / 104 | Water Energy | 20 | Illegal | Illegal | 20 | 20 |
| 21 / 113 | Tatsugiri | — | Illegal | Illegal | Chosen | Illegal |
| 23 / 123 | Outrage | 20 | Illegal | 20 | — | Illegal |

- Dragonair was available for a normal Mega evolution at #36, #75, #84 and #95. It gained two wins at #36 and one at #75, tied at #84 and lost eight at #95. At #64, the base was still a Dratini. Yami evolved it into Dragonair and could not evolve it a second time that turn.
- Rare Candy needs an eligible Basic in play with the right Stage 2 in hand. Dragonair alone does not qualify. Candy was illegal at the sampled starts on turns 13–21. At #123 it could put Mega Dragonite ex on Dratini, but both that line and Outrage won 20/20.
- Tatsugiri had no consistent advantage when forced early. Bench safety played it at #113. Catcher had opposing targets at #36, #45 and #104, with differences of +4, −4 and 0 wins. There was no opposing Bench to target on turns 21 or 23. The table retains the coin flip.
- The replay uses #36 and #84 after the rewinds or duplicate board frames. Earlier identical states are not independent observations.

### The other two recordings

- **4 Seasons Djin vs Iono Fan, Aggro.** At T14 #100, the existing Aggro prize rule moves Lightning Energy to Voltorb. Chain Bolt at #101 deals 180 to Landorus and takes the knockout. A scenario test executes both actions and checks the damage.
- **4 Seasons Djin vs Hisui Legends, Control.** The second duplicated log at #115 is covered by an undo test. At T16 #120, Hisui still attaches Leftovers. The late deck composition matters here because there are no remaining evolution targets for Arezu.

## How to interpret the comparison

[Decision CSV](https://raw.githubusercontent.com/ElTomiHub/tomtom-tcg-playmat/yami-phase-2b-stage-1/docs/yami-stage-4-decisions.csv) · [Recorded positions](yami-stage-4-replays.json) · [Frozen planner](yami-stage-3d.md) · [Offline code](https://github.com/ElTomiHub/tomtom-tcg-playmat/commit/40aaf6d1823ff03166a6b9564c01fbfafb150eb2)

- The sample consists of 60 fresh Master games, 20 Hisui–Iono (751301–751320), 20 Psy Zoo–Djin (751401–751420) and 20 Peter versus rotating opponents (751501–751520). Seats alternate and styles cycle. This panel covers all five fixture decks. Its matchups and style distribution can differ from the older 3c unused-rate panel.
- We captured every decision in those games with one of the 12 requested cards in hand. An opportunity is one distinct card name at one decision, including holds that are played later that turn. Switch is restricted to **M6A**. The two spellings of Pokémon Catcher are combined. Selected cards and illegal cards are counted separately. A high hold count alone does not show that a card went unused for a whole game.
- **A** executes the actual 3d decision. It must match the saved action, card ID, targets, attack and costs, where applicable. **B** immediately plays the held card through the normal engine. It pays costs, uses the Supporter slot when applicable and retains coin flips. The two arms then resume 3d play from matched starting deck orders, prizes, pivot history and action budgets. Wins are credited to the player holding the card. Shared A trajectories for multiple held cards at one decision are identical. A draw counts as a non-win.
- Each decision gets 20 fresh paired streams starting at `400000000 + 20 × (1000 × zero-based game + zero-based snapshot)`. Different actions can consume the same random stream at different rates. Some continuations are effectively deterministic. Each group of repeated decisions in the same game remains **one** independent opening for uncertainty.
- The reported effect is the mean paired change in win probability in percentage points, weighted equally per card-decision. The standard error sums squared game totals of centered effects, multiplies by K/(K−1), takes the square root and divides by the number of decisions. The 95% interval uses Student t with K−1 degrees of freedom for K distinct games. Degenerate estimates show n/a. These are per-card exploratory intervals without multiple-testing correction. Deck splits are descriptive.
- I used at least **20 decisions from eight openings** as the minimum for a card-level label. This is a reporting choice. Below it the result is **untestable**. With enough data, a nonpositive estimate is a **justified hold** by the requested rule. A lower bound above zero is a **likely miss**. Positive estimates without a positive lower bound are **inconclusive**. That extra label avoids implying certainty in either direction. Only likely misses qualify for a rule proposal.
- Diagnostics reproduced the plain action traces and winners on all 60 openings. The fast continuation harness suppresses UI work, stops on rollback and checks the first action in each arm. All 383 review tests passed. The production app does not import the audit scripts.

### How B chooses a legal target

The audit uses a deterministic ranking at the decision point. It never looks at continuation wins to choose a target. This measures a specific playable alternative, with no claim that the ranking is globally optimal.

| Card | Target rule in B |
| --- | --- |
| Hatterene V, Tatsugiri | Use a legal open Bench slot. |
| Mega Dragonite ex, Rare Candy | Rank eligible evolution pairs by attack change, remaining HP and the deck’s development score. Active attack changes get double weight. |
| Energy Switch | Rank legal Basic Energy transfers by resulting ready attack scores, with the Active weighted twice and placement breaking ties. |
| Switch M6A, Pokémon Catcher | Maximize the immediate attack score after the swap. Use higher remaining HP for an own pivot and lower HP for a gust as tie-breakers. |
| Brave Bangle | Compare legal Tool targets by attack improvement, emphasizing the Active. |
| Jacinthe, Lucky Ice Pop | Heal the most recoverable Psychic damage, capped at 150, or use Ice Pop on the Active with its return flip. |
| Super Rod | Prefer Djin’s missing species and Energy needs. Where that yields nothing, rank eligible recovery cards using the engine’s keep values and duplicate penalty, requiring at least one target. The audit replaces the ordinary first-cards fallback for this intervention only. |
| Perrin | Use the existing low-keep-value exchange and deck-specific search ranking. |
| Clavel, Ultra Ball, Electric Generator | In the recording panel, use the card’s existing search, discard and Energy assignment logic. A legal search can miss. |

In the CSV, `action` is A’s first move. `target` names B’s target or says `resolver` when none is supplied up front. `a` and `b` count wins in 20 trials. `gain` and `loss` count pairs that changed win status. `draw` counts drawn arms, and `random` counts pairs that requested randomness. Diagnostic line numbers refer to historical rule IDs, so the accompanying reason text is the better guide to current code.

## Reproduction

Run from the review root with a fresh `stage4` directory. Existing per-decision files allow an interrupted run to resume. Use the same engine and script versions when resuming. Worker counts only affect throughput.

```sh
node scripts/yami-stage4-collect.cjs 5
node scripts/yami-stage4-trials.cjs 10
node scripts/yami-stage4-report.cjs
node scripts/yami-stage4-recordings.cjs HI.json HP.json DI.json DH.json
```

The last command takes the private December 13 recordings in the order Hisui vs Iono, Hisui vs Peter, Djin vs Iono, Djin vs Hisui. The two aggregate evidence files can be inspected without those inputs. H, I, P, Z and D mean Hisui Legends, Iono Fan, Peter Dragonite, Psy Zoo and 4 Seasons Djin.

**Review stop.** No Stage 4 card rule, tier setting or production deployment was applied.
