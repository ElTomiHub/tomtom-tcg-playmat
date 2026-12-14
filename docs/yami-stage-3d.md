# Yami 3d · Planner freeze and recording repair

13 December 2026 · [Review engine 97cfb00](https://github.com/ElTomiHub/tomtom-tcg-playmat/commit/97cfb006081970fd09973f5abc37f671ed023510) · [Stage 4 audit](yami-stage-4.md) · [Download preview](https://raw.githubusercontent.com/ElTomiHub/tomtom-tcg-playmat/yami-phase-2b-stage-1/docs/Yami-3d.zip) · [Claude review packet](https://raw.githubusercontent.com/ElTomiHub/tomtom-tcg-playmat/yami-phase-2b-stage-1/docs/yami-review-latest.txt)

**The regression check passed. Djin turn 15 still works.** Narrowing the planner changed 20 higher-tier outcomes in 1,800 matched games. No tier pair had a statistically significant drop. Master versus Competitor remains close at 54.7%, so the previous goal for clear tier separation remains open. The freeze makes no changes to difficulty, deck overrides, card text or effect rules.

## What changed

- Starting from the [3c engine ae24725](https://github.com/ElTomiHub/tomtom-tcg-playmat/commit/ae24725d67d486da9c4831bf152f2034cb523488), retain the existing projected knockouts, including transfers. The only remaining non-KO planner line starts with a hand attachment, moves an Energy with Energy Switch and attacks without pivoting. The existing bare retreat exclusion and all-tier guard against undoing a pivot remain. No search override, deck gate or new score margin.
- The game decides again after each action. A successful attachment in that specific sequence now remembers the exact Item, donor, Energy, recipient and attack for the next decision. The next step still checks legality, earlier priorities and final score. Inspection leaves that permission intact. A different actual step, turn or game cannot reuse it. Standalone non-KO transfers from the ordinary strategy can still occur.
- Undo used to remove the newest log entry and cause the recorder to copy earlier messages again. This happened at Iono step 62 (128 messages) and Djin versus Hisui step 115 (205). The recorder now compares the chronological prefix of time and message pairs. An undo can save a changed board with zero new messages. Repeated identical entries retain their multiplicity. This applies to new recordings. The source files have not been rewritten.

## One paired regression

The first tier named is the measured side. Each comparison uses opening seeds 741101–741120, five deck mirrors, three styles and both seats. Both engines saw the same 600 games per pair, for 3,600 completed games. The paired difference uses opening-seed clusters and Student t with 19 degrees of freedom. A pair fails if the entire 95% interval falls below zero. A passing result leaves room for small losses. No separate 3d decision study was run.

| Pair | 3c wins | 3d wins | 3d rate [95% CI] | Change, pp [95% CI] | Gains/losses | Mean turns | Energy Switch plays |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Master / Competitor | 326 | 328 | 54.7% [51.0, 58.4] | +0.3 [−0.9, +1.6] | 5 / 3 | 17.40 → 17.35 | 109 → 69 |
| Competitor / Casual | 353 | 354 | 59.0% [54.5, 63.5] | +0.2 [−0.4, +0.8] | 3 / 2 | 18.36 → 18.33 | 45 → 22 |
| Master / Casual | 371 | 368 | 61.3% [56.8, 65.8] | −0.5 [−1.3, +0.3] | 2 / 5 | 18.08 → 18.04 | 90 → 58 |

Energy Switch plays across both seats fell from **244 to 149**. Transaction rollbacks totaled zero. Only Iono Fan and Peter Dragonite mirrors changed higher-tier outcomes. The counts below are slices of that single run. Each cell shows 3c → 3d wins.

| Slice | Games per pair | Master / Competitor | Competitor / Casual | Master / Casual |
| --- | --- | --- | --- | --- |
| Iono Fan | 120 | 65 → 66 | 64 → 63 | 73 → 71 |
| 4 Seasons Djin | 120 | 77 → 77 | 80 → 80 | 84 → 84 |
| Peter Dragonite | 120 | 61 → 62 | 64 → 66 | 69 → 68 |
| Psy Zoo | 120 | 62 → 62 | 74 → 74 | 68 → 68 |
| Hisui Legends | 120 | 61 → 61 | 71 → 71 | 77 → 77 |
| aggro | 200 | 113 → 112 | 121 → 122 | 124 → 124 |
| balanced | 200 | 113 → 116 | 115 → 114 | 123 → 122 |
| control | 200 | 100 → 100 | 117 → 118 | 124 → 122 |

## Recorded positions

Steps use zero-based indices. These are replays of known boards with reconstructed hidden cards. The [Stage 4 report](yami-stage-4.md) covers the four additional matches in detail.

| Match and position | Result on the review engine |
| --- | --- |
| Djin T11 #74 | Crispin, Lightning to Thundurus, Corkscrew Dive. |
| Djin T15 #96 | **Selected.** Fighting to Tornadus → Energy Switch from Landorus → Corkscrew Dive for 70 and a card. The exact sequence survives the new filter. |
| Hisui vs Psy Zoo T19 #127 | Ultra Ball supplies Hisuian Zorua, followed by a Bench play. |
| Hisui T21 #139 and T23 #148 | Lillie’s Determination is first both times. |
| Hisui vs Djin T3 #18 | Ultra Ball supplies a backup Growlithe. |
| Hisui vs Djin T13 #81–86 | One Switch, Reversal Energy to Zoroark, Proud Fangs. No second Switch or reverse retreat. |
| Hisui vs Djin T21 #130 | The deck still chooses Great Ball. The test takes an eligible Zoroark when present and whiffs when the seven contain no Pokémon. The recording cannot establish the original top seven. |
| Casual Iono T8 #58 | Evolves Tadbulb to Bellibolt ex before Thunderous Bolt. |
| Iono vs Djin T14 #100–101 | Energy Switch enables Chain Bolt for 180. The Aggro prize rule chooses it independently of the narrow planner. |
| Djin vs Hisui #115 and T16 #120 | Undo no longer emits the earlier log. Hisui uses Leftovers on the following turn. |

## Play and verify

1. Download [Yami-3d.zip](https://raw.githubusercontent.com/ElTomiHub/tomtom-tcg-playmat/yami-phase-2b-stage-1/docs/Yami-3d.zip), extract it and open **Yami-3d.html** in a browser. The local preview provides five decks with sync off. Optional artwork may need a connection.
2. Look for **Yami 3d · 97cfb00 · Build verified** on setup. A mismatch blocks startup. Exported recordings carry the full commit, build label, difficulty, style and planner flag.
3. The ZIP SHA-256 is `6E2521C5D3677E5F8474D10BEDA8F1D8ABD4DA67C9625D1D959E81C46E44BE93`. The verification checks the engine stamp. It provides no cryptographic signature.

The extracted file matched the stamped build byte for byte. A browser test harness opened all five deck definitions, checked readiness, started a match and matched its recording to the full SHA. A mismatched last hash digit failed both the packaging and startup checks. No graphical browser session was used to verify the layout.

## Reproduction

From a clean review checkout with Node, use the following commands. The original HTML is the 3c control. The 3d runner accepts it only with the expected Git blob hash. The source file of the preview builder keeps its historical 3c filename.

```sh
node -e "const fs=require('node:fs'),cp=require('node:child_process');fs.mkdirSync('stage3d/original',{recursive:true});fs.writeFileSync('stage3d/original/index.html',cp.execFileSync('git',['show','ae24725:index.html'],{maxBuffer:8000000}))"
node scripts/yami-3d-check.cjs 3c 5
node scripts/yami-3d-check.cjs 3d 6
node scripts/yami-3d-check.cjs report
node scripts/stamp-hub-build.cjs --check
node scripts/yami-3c-preview.cjs Yami-3d.html
node scripts/yami-3d-verify.cjs Yami-3d.html 97cfb006081970fd09973f5abc37f671ed023510
node --test tests/*.test.cjs
```

The complete review suite passed 383 tests with no skips or failures. Stage 4 adds offline probes and fixtures on top of this engine.
