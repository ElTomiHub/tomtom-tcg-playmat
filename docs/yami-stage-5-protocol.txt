# Stage 5 protocol · frozen before sampling

13 December 2026 · Review branch only · Baseline cb72a72b79e46664b9e99f6faa163323710aa969 · Yami 3d engine 97cfb006081970fd09973f5abc37f671ed023510

## Fixed samples

Use the five Stage 4 fixtures H (Hisui Legends), I (Iono Fan), Z (Psy Zoo), D (4 Seasons Djin), P (Peter Dragonite). Both sides play Master. Rotate aggro, balanced and control. Alternate seats. Use each opening seed once.

| Panel | New seed range | Design |
| --- | --- | --- |
| Setup discovery | 851001–851030 | Six rounds of HI, IZ, ZD, DP, PH |
| Setup validation | 852001–852090 | Eighteen rounds of the same pairs, 36 games per deck |
| Dragonair vs Rare Candy | 853001–853020 | Peter against H, I, Z, D five times each |
| Card extensions | 854001–854060 | Peter vs Psy Zoo, 60 games, 30 seats each |
| Conditional mirrors | 855001–855020 | Only if setup qualifies. Reuse each opening across five decks, three styles, two seats and both builds for each tier pair. |

Do not tune the decision logic on either panel. Keep the discovery and validation estimates separate. Collect using the 3d decision pipeline, then compare traces and winners with diagnostics off. Use 20 matched future streams per eligible comparison, indexed from 610000000 by (global opening index × 1000 + within-game snapshot index) × 20. Preserve deck order, prizes, perspective, turn budget and no-undo history. Reuse A only within the same decision. An illegal action, mismatched baseline or rollback is a data integrity error to investigate before reporting.

## Before an attack or end turn

For each actual attack (including KOs), immediate knockout action or explicit end turn, consider each distinct legal named setup card. An earlier setup step toward a possible future KO does not itself count as a knockout. Reserve any Supporter slot and cards required for A. Require room for both actions in the engine budget. A executes the saved decision. B uses one eligible card through the real resolver and immediately repeats A, with the same attacker, attack index and payments or the same end turn. Preserve the move even on a whiff. Resume ordinary 3d policy after that. Never insert another setup action between those moves.

The primary pool represents one implementable choice per decision. Take the first eligible card in the fixed order Nest Ball, Electric Generator, Energy Search, Great Ball, Clavel, Ultra Ball. This ordering puts direct development first and pays a Supporter slot or two discards last. Test all other eligible cards independently against the same A as secondary comparisons. Report both the one-per-decision and all-card pools. No selection by simulated outcome.

**Adoption requires a validation lower two-sided 95% confidence bound strictly above zero, at least 20 distinct decisions and eight independent opening games in the primary pool.** Only on success, implement the locked order for Master on the review branch and compare against 3d over 600 paired games per tier matchup, using swapped seats. Otherwise leave gameplay and tiers untouched and skip the conditional mirrors.

## Rare Candy and card extensions

- Evaluate only legal Candy alternatives when the actual Peter action is a normal Dratini → Dragonair evolution. Keep higher priorities including Bench rescue and guaranteed prizes. Rank legal accelerations using the Stage 4 attack, HP and Peter development comparison, accounting for prize exposure, the extra card spent and available Evolutionary Guidance. Require strict improvement over the actual Dragonair target. Do not force an unrelated Candy play. Record no-op and trigger counts. Retire the proposal unless the independent triggered comparison has a positive lower 95% bound across multiple openings. No trigger or one opening cannot establish replication.
- Separately test Hatterene V and Pokémon Catcher for Psy Zoo and Lucky Ice Pop for Peter. Use the Stage 4 legal-hold definition and targets. B plays the card immediately and then resumes normal policy. Preserve flips. Evaluate the 60 new games alone. No proposal without a positive lower 95% bound. Report Stage 4 alongside, without pooling old trials into a new estimate.

## Inference and release

Measure the original actor’s win indicator, with draws a non-win. Compute B minus A per decision over the 20 pairs. Use the Stage 4 cluster estimator, grouping all repeats within an opening seed and using Student t with K−1 degrees of freedom. A missing or degenerate interval cannot pass. Report sample sizes, wins, paired gains and losses, confidence intervals, diagnostics parity and rollbacks. Secondary comparisons are descriptive. Publish the checklist and review evidence. Stop before any production promotion.
