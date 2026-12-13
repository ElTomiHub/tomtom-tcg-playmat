# Yami Stage 3c • Preregistered evaluation

2026-12-13 · Review branch only. This protocol is frozen before any Stage 3c games or decision continuations. The implementation starts from Stage 3 engine 67063aa (HTML blob 069828419b5653a6309cdbb3e455f1d5738d1aec). Stage 3b supplies evidence and tooling only.

## Policy

Retain the existing fallback, safety floor, deck priorities, all-tier no-undo protection, depth, reply check and candidate budgets. Casual still has no planner. Filter candidates before choosing the best. Only Energy Switch transfers and projected knockout lines can override the normal action. Exclude all planner search overrides and the bare retreat → attack pattern, including bare retreat into a KO. Longer lines with a transfer can include retreat. Use Stage 3's own KO projection, including its existing coin-gust discount. Require the original strict improvement over fallback, with no added margin or deck restriction. No tuning from the old 36-game panel.

## Independent panels

All mirrors use Iono Fan, Hisui Legends, Psy Zoo, 4 Seasons Djin and Peter Dragonite. Use Aggro, Balanced and Control with both tier assignments on identical seats and seed. Pairs are Master/Competitor, Competitor/Casual and Master/Casual. Twenty opening seeds give 600 games per pair.

1. **Decision test** — 630701–630720. Capture every accepted planner proposal in 1,800 Stage 3c mirrors. Compare changed first actions only. Count same-action proposals as separate controls. Group transfers including transfer KOs together, and all remaining projected KOs separately. Also report their union. For every proposal use 20 paired continuations per arm from the same snapshot, including the same hidden cards, pivot history and action count. A substitutes the actual fallback for one decision. B dispatches the proposed move. Both then use Stage 3c with normal replanning. Future RNG seed = 300000000 + 20000 × zero-based game index + 20 × zero-based intervention index + replicate 0–19. Count a win for the acting side as 1 and anything else as 0. Equal-weight decision means are the units, clustered by original seed.
2. **Whole-game test** — 630801–630820. Compare 3c against Stage 2.5 dcef148 on identical fresh openings. Include Stage 3 as a descriptive comparison. Report higher-tier wins, length, Energy Switch selections, and deck by style results for each pairing.
3. **Iono Fan vs Hisui Legends** — 631201–631300, both Master, three styles and both deck orders. Report Iono wins on the same 600 fresh games per engine. Descriptive only.
4. **Historical audit** — replay 480801–480820 solely to reconcile the Stage 3 and 3b Energy Switch counts of 267 and 175. Recheck the fixed 216 Master diagnostics games. Neither historical panel is an acceptance test.

## Decision rule

For each estimate take a two-sided 95% Student t interval using opening-seed clusters. Keep both seats, all styles, decks, tier pairings and continuations from a seed together. For N rows, K represented seeds and mean m, compute each seed's sum of row outcomes minus m times its row count. Standard error is the square root of K/(K−1) times the sum of squares of these totals, divided by N. Use K−1 degrees of freedom. Apply this to within-pair differences for contrasts. Report no estimable interval for fewer than two independent seeds or zero between-seed variation.

- Decision acceptance requires the B minus A lower bound strictly above zero for each of the two disjoint families and their union. Missing or inconclusive evidence fails to establish acceptance.
- Whole-game acceptance requires that no higher-tier win-rate difference versus 2.5 has a 95% upper bound below zero. A zero effect on every matched outcome is a tie. This is a regression screen, not proof of equivalence.
- Use the unrounded bounds without multiplicity correction. No post-hoc exclusions, tuning or seed replacement. Report failed checks and stop for review. The review build must pass scenario tests and diagnostics parity. Do not change production or difficulty.
