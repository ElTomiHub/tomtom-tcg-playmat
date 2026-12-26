# Stage 9 review • Master escapes from Spell of Failure

## Build under review

PR #2 merged at `1aefd1e`, with the exact Stage 8 tree `910631d38be8dc2c4fe07cb385926ed02fd40da2`. The final base `007e6398fcbdf68bce667de9580e76b2bf72d09d` also contains the Fossil Excavation Site implementation and phone search fixes. The annotated rollback tag `pre-yami-stage-9-007e639` points to this base. The earlier `pre-yami-stage-9-1aefd1e` tag preserves the initial merge.

TCG Hub v2.5 uses engine `2026-12-26-yami-marked-defender`. The v2.5 header and recording metadata in `1bfdf868327b21a2b61b2961d1e65ba3803bea68` retain the game logic from the reviewed `933d224` preview. The stamp commit `4ccf9be` embeds the full v2.5 index.html commit hash. The preview and app show `Yami 3d · 1bfdf86`.

## Approval study with production promotions

**Pass.** Defender win rate against Hisui rose from 25.20% to 36.21%, a gain of **11.01 percentage points**. The 95% interval clustered by opening seed was **+8.85 to +13.17 points**. The review criterion was a strictly positive lower endpoint on the pooled comparison.

| Yami deck | Paired games | A wins | B wins | Gains / losses | Change in points | Clustered 95% interval |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 4 Seasons Djin | 252 | 102 | 129 | 29 / 2 | +10.71 | +6.45 to +14.98 |
| Iono Fan | 252 | 21 | 38 | 19 / 2 | +6.75 | +3.16 to +10.33 |
| Peter Dragonite | 252 | 39 | 56 | 18 / 1 | +6.75 | +3.34 to +10.16 |
| Psy Zoo | 252 | 92 | 142 | 53 / 3 | +19.84 | +14.37 to +25.31 |
| All | 1,008 | 254 | 365 | 119 / 8 | +11.01 | +8.85 to +13.17 |

Each pair compares the same opening, seats and styles twice. A disables the override, B enables it for the non-Hisui defender. Both use the same app, Master difficulty and the same Ultra Ball fix. Each deck uses 126 fresh seeds, both seats and 14 seed pairs per style combination. The 2,016 games finished with no draws, forced turns or rollbacks. The 606 overrides affected 372 B games. All 636 games without an override kept identical trace signatures.

The app's `promoteCodexAfterKnockout` runs with the harness promotion choice disabled. A player-side promotion uses that function on a rotated board copy and submits its choice through `promoteSelected`. Other prompts follow the frozen study convention. Of 12,364 promotions, 10,927 had multiple choices and 5,789 chose a non-first card. The 95% interval uses the sample standard error of the mean of the 504 two-seat differences and a two-sided Student critical value. The per-deck intervals use 126 clusters each and are descriptive.

[Paired evidence](yami-stage-9-promotions.csv) includes both arms' outcomes and trace signatures. Pair order is physical player then Codex. The defender column indexes that string from zero. Columns oh and oc are the respective styles. Count, multiple and other refer to promotions, multi-choice promotions and non-first picks. The eight adverse seeds were 926108484, 926114443, 926114847, 926119897, 926123028, 926130401, 926136259 and 926143026.

## Stage 8 equivalence and Random

The archived first-Bench protocol remains independently replayable. Comparing the B arm with validation.csv and triggers.csv matched all 3,024 game traces, 5,255 marked turns and 2,735 exits including targets and retreat payments. The permanent 200-game sample includes all 49 adverse win reversals. The three desired improvements are recorded as TODO assertions for Psy Zoo's Fog Crystal into Psydrive, Iono Fan's premature retreat and Djin's unpowered Landorus.

* The B defender won 1,103 games. The exits were 1,792 retreats, 743 Switch, 131 evolutions and 69 Bird Keeper. Marked retreats discarded 2,280 Energy cards, or 1.27 per retreat and 75.40 per 100 games. Across all 3,474 defender retreats the cost was 4,405 Energy cards. The players took 22,499 Prizes over 51,571 turns, or 0.436 per turn.
* 296 games had three or more overrides. The review identified 55 with consecutive retreats, including 22 alternating the same two Pokémon and seven without attacks in the sequence. On seed 823132017, two Iono's Bellibolt ex traded places six times on turns 5 through 15, discarding 12 Energy. Iono lost. A repetition cap awaits Stage 10.
* The [directional Random matrix](yami-stage-6-matchups.md) carries forward 1,296 no-Spell traces and 864 reverse-direction traces. The Hisui player column uses new Stage 6-design scores. In the mirror Yami scored 105/216 without the override and 136 wins plus one draw for 136.5/216 with it, a gain of 14.58 points. The Stage 9 library inventory at revision 76 found three Hisuian Zoroark (S10a 30) in Hisui Legends, the only one of the 22 saved lists containing that card.

## Independent Ultra Ball bench-rescue fix

Skeleridge EX, Codex seat, seed 35230898, turn 13. The Active was unmarked. After Heat Rotom, the ordinary Master rescue planner chose Ultra Ball from a hand containing Skeledirge ex, Ultra Ball, Fire Energy and Nemona. The Skeleridge payment policy could not offer two acceptable discards. The resolver rolled back, restoring the same choice. Turning off only the payment precheck reproduced 23 rollbacks and a forced end.

The precheck now uses the resolver's discard policy. With it on, Yami evolved into Skeledirge ex, attached Fire Energy and used Luster Burn with zero rollbacks and no forced turns. A standalone regression in `tests/yami-ultra-ball-rescue.test.cjs` checks the unmarked position and whole game. The broader repeated-action guard is isolated on the hygiene branch. Neither this case nor the guard contributes to the promotion study's treatment difference.

## Release checks

* The build stamp check passed locally. Before the Fossil Excavation Site update, Windows Node 24.22.3 gave 1,917 passes and 28 failures on the clean base. The Stage 9 suite had 1,927 passes, 28 failures and three documented TODO cases in 1,958 tests. The same 28 names failed, with no new failures. The Linux baseline of 29 also included the Limitless bridge, which passes here.
* The production dispatcher and recording exporter passed with no engine choice hooks at simulated widths of 1440 and 390. The checks verified Tatsugiri retreating to Dratini for one Energy, Switch moving Alakazam ex to Kadabra, Bird Keeper moving Dragonite ex to Dratini ahead of Drampa and drawing three. All six exported JSON blobs contain the app hash, initial Active, replacement and finished state.
* **Chrome still needs verification.** Those six checks use the integration harness's DOM stub. The installed Chrome exited before rendering a blank page in the sandbox. The connected browser timed out reaching the isolated server. No rendered UI or native download is certified by this run.

## Reproduction

Run the following from the repository root with Node 24. The evidence path is the directory containing the two archived Stage 8 CSVs. Omit `--sample` for the entire panel. The Chrome script accepts `CHROME_PATH` and uses an isolated profile with local fixtures.

```sh
node scripts/stamp-hub-build.cjs --check
node scripts/yami-stage9-verify.cjs path/to/evidence --sample
node scripts/yami-stage9-promotions.cjs 8 > paired.json
node scripts/yami-stage9-chrome.cjs
node --test 'tests/*.test.cjs'
```
