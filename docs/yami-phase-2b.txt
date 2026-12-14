# Yami AI changes • Phase 2B

## 2026-12-14 · Yami 3d release finishing

**Draft [PR #1](https://github.com/ElTomiHub/tomtom-tcg-playmat/pull/1) remains unmerged.** [Failure triage](https://raw.githubusercontent.com/ElTomiHub/tomtom-tcg-playmat/yami-phase-2b-stage-1/docs/yami-release-finishing.txt) · [Review ZIP](https://raw.githubusercontent.com/ElTomiHub/tomtom-tcg-playmat/yami-phase-2b-stage-1/docs/Yami-3d.zip) · [Runtime diff](https://raw.githubusercontent.com/ElTomiHub/tomtom-tcg-playmat/yami-phase-2b-stage-1/docs/yami-3d-runtime.diff.txt)

- Restored the static tab title to Tomtom TCG Hub. The header keeps v2.0 and Yami 3d. New exports use 163765d, the title-only index.html commit. The gameplay revision 97cfb00 remains in history.
- Stamp check, 141 focused tests and six Chrome exports passed. Full suite 1,777/1,803. The 26 shared failures split into 12 obsolete tests and 14 fixture issues. No new failures.
- An adjacent passing test accepts Youngster as the last hand card with an empty deck. The rules forbid this play. The engine issue remains open. No corresponding position occurred in the 2,085 saved Stage 4 snapshots.
- A merge commit after approval preserves both revisions. Fresh and cached checks plus an exported recording are required after deployment. No main push, merge, deployment or remote tag change.

## 2026-12-14 · Yami 3d release preparation

**Review only.** [Draft PR #1](https://github.com/ElTomiHub/tomtom-tcg-playmat/pull/1) · [Release checklist results](https://raw.githubusercontent.com/ElTomiHub/tomtom-tcg-playmat/yami-phase-2b-stage-1/docs/yami-release-prep.txt) · [Browser timings](https://raw.githubusercontent.com/ElTomiHub/tomtom-tcg-playmat/yami-phase-2b-stage-1/docs/yami-rollout-feasibility.txt) · [Runtime changes](https://raw.githubusercontent.com/ElTomiHub/tomtom-tcg-playmat/yami-phase-2b-stage-1/docs/yami-3d-runtime.diff.txt)

- Verified GitHub Pages serves 0aa882a and prepared the annotated rollback tag locally. No release, remote tag or database change.
- Six Chrome matches passed with the correct build and tier flags. Undo emitted no old messages. Two older recordings reopened and exported unchanged.
- Reran 200 diagnostics parity checks and 8,240 follow-up checks. All 136 focused tests passed. The complete suite has 26 failures shared with the deployed build and one new static-title failure. Hold for review.
- Thirty full browser rollouts averaged 3.19 seconds. Full-game sampling cannot reliably fit a one-second decision. Engine 97cfb00 remains unchanged.

## 2026-12-14 · Stage 5 · Fresh validation and promotion review

**Review only. Yami 3d remains unchanged.** [Stage 5 report](https://raw.githubusercontent.com/ElTomiHub/tomtom-tcg-playmat/yami-phase-2b-stage-1/docs/yami-stage-5.txt) · [Protocol](https://raw.githubusercontent.com/ElTomiHub/tomtom-tcg-playmat/yami-phase-2b-stage-1/docs/yami-stage-5-protocol.txt) · [Decision CSV](https://raw.githubusercontent.com/ElTomiHub/tomtom-tcg-playmat/yami-phase-2b-stage-1/docs/yami-stage-5-decisions.csv) · [Promotion checklist](https://raw.githubusercontent.com/ElTomiHub/tomtom-tcg-playmat/yami-phase-2b-stage-1/docs/yami-promotion-checklist.txt) · [Offline changes](https://github.com/ElTomiHub/tomtom-tcg-playmat/commit/caac67a4726405a2433005e4d858cf36a525cad8) · [Claude packet](https://raw.githubusercontent.com/ElTomiHub/tomtom-tcg-playmat/yami-phase-2b-stage-1/docs/yami-review-latest.txt)

- The setup policy fell 0.2 pp [−1.7, +1.4] on 280 validation decisions from 68 openings. No Master change or conditional mirror run. All 8,240 setup sequences preserved the same follow-up move.
- Drop the Rare Candy proposal. Only one of 25 Dragonair evolutions offered Candy in 20 fresh Peter games. The 17/20 vs 19/20 result lacks an independent opening interval.
- In 60 additional games, Hatterene V, Lucky Ice Pop and Psy Zoo’s Pokémon Catcher all had intervals crossing zero. No new card rule. Across the study, 200 opening games passed diagnostics parity, 34,240 paired trials completed and 390 review tests passed.
- Published separate plain-text reports for [3d](https://raw.githubusercontent.com/ElTomiHub/tomtom-tcg-playmat/yami-phase-2b-stage-1/docs/yami-stage-3d.txt), [Stage 4](https://raw.githubusercontent.com/ElTomiHub/tomtom-tcg-playmat/yami-phase-2b-stage-1/docs/yami-stage-4.txt) and [Stage 5](https://raw.githubusercontent.com/ElTomiHub/tomtom-tcg-playmat/yami-phase-2b-stage-1/docs/yami-stage-5.txt). The packet builder now exports a text copy for Markdown reports and handles offline-only reviews. Production and tags remain untouched.

## 2026-12-13 · Stage 3d freeze and Stage 4 unused-card audit

**Review only.** [Planner regression](yami-stage-3d.md) · [Unused-card report](yami-stage-4.md) · [Build 97cfb00](https://github.com/ElTomiHub/tomtom-tcg-playmat/commit/97cfb006081970fd09973f5abc37f671ed023510) · [Audit code](https://github.com/ElTomiHub/tomtom-tcg-playmat/commit/40aaf6d1823ff03166a6b9564c01fbfafb150eb2) · [Preview ZIP](https://raw.githubusercontent.com/ElTomiHub/tomtom-tcg-playmat/yami-phase-2b-stage-1/docs/Yami-3d.zip) · [Decision CSV](https://raw.githubusercontent.com/ElTomiHub/tomtom-tcg-playmat/yami-phase-2b-stage-1/docs/yami-stage-4-decisions.csv) · [Claude packet](https://raw.githubusercontent.com/ElTomiHub/tomtom-tcg-playmat/yami-phase-2b-stage-1/docs/yami-review-latest.txt)

- Kept projected knockouts and the exact attachment → Energy Switch → attack continuation. No-undo remains shared. Djin T15 still deals 70 and draws. Iono T14 still uses Energy Switch into Chain Bolt for 180.
- In 1,800 paired fresh mirrors, higher-tier wins changed by +0.3, +0.2 and −0.5 pp. All three intervals include zero. Energy Switch plays fell from 244 to 149. All 383 review tests passed.
- Repaired repeated messages after undo and checked the build stamp when packaging and opening the standalone preview. Recordings carry the full 97cfb00 engine SHA.
- Audited 12 cards in 54,220 matched pairs and replayed four December 13 matches. Rare Candy alone cleared the primary +0 lower-bound test at +4.2 pp [+1.0, +7.3]. Its first-opportunity sensitivity interval includes zero. The Dragonair comparison is a proposal only.

## 2026-12-13 · Stage 3c · Narrow planner

**Review only. The transfer family failed the preregistered decision test.** [Protocol](yami-stage-3c-protocol.md) · [Full report](yami-stage-3c.md) · [Engine ae24725](https://github.com/ElTomiHub/tomtom-tcg-playmat/commit/ae24725d67d486da9c4831bf152f2034cb523488) · [Playable ZIP](https://raw.githubusercontent.com/ElTomiHub/tomtom-tcg-playmat/yami-phase-2b-stage-1/docs/Yami-3c.zip) · [Decision CSV](https://raw.githubusercontent.com/ElTomiHub/tomtom-tcg-playmat/yami-phase-2b-stage-1/docs/yami-stage-3c-decisions.csv) · [Changelog, report and code](https://raw.githubusercontent.com/ElTomiHub/tomtom-tcg-playmat/yami-phase-2b-stage-1/docs/yami-review-latest.txt)

- Started from 67063aa. Allowed Energy Switch transfers or projected knockouts, excluded bare retreat → attack and planner search overrides. No extra score margin, deck restriction or tier change. No-undo remains active on all tiers.
- On 720 fresh changed decisions, B minus A was +6.2 points overall, +10.2 for KO-only and −0.4 for transfers. Only the last interval failed to clear zero.
- All three fresh 600-game mirrors cleared the regression check against 2.5. Iono Fan won 76/600 against Hisui. On the historical audit Energy Switch totals were 267 → 175 → 303.
- Added a downloadable five-deck local preview with a visible recording stamp. All 368 tests passed. All 216 Master games matched with diagnostics on and off and had zero transaction rollbacks.

## 2026-12-13 · Stage 3b · Planner margin and decision replays

**Review only. Hold promotion.** [Full report](yami-stage-3b.md) · [2,209 decisions](yami-stage-3b-decisions.csv) · [Engine b52fabc](https://github.com/ElTomiHub/tomtom-tcg-playmat/commit/b52fabc929623bca7d413fdd4281cc66f2d612d5) · [Opening test f4b62bd](https://github.com/ElTomiHub/tomtom-tcg-playmat/commit/f4b62bd29e1b0ecb4d251f9c2bd44add3ffeadf5) · [Plain-text report and code changes](https://raw.githubusercontent.com/ElTomiHub/tomtom-tcg-playmat/yami-phase-2b-stage-1/docs/yami-review-latest.txt)

- Planner overrides now require at least 40 points over the final fallback and a line type with a positive paired result under normal replanning and full follow-through. Iono and Peter Energy proposals require a projected KO.
- Replayed all 2,209 selections from the original 1,800 games with 20 paired continuation seeds each. Six types passed the screen. Attach → Energy Switch → attack had the clearest gain.
- Iono Fan against Hisui recovered 2 → 8 wins in the original 36 but fell 123 → 94 in 600 fresh games. Balanced accounted for 22 of 29 lost wins.
- Fresh seat-swapped mirrors gave Master 54.5% against Competitor and Competitor 59.8% against Casual. Only the second adjacent pairing cleared the confidence target. No Competitor features were removed.
- Corrected the first-turn Stadium and Supporter test separately. All 366 tests passed. The 216-game Master batch passed trace parity and the independent transaction check with zero rollbacks.

## 2026-12-13 · Stage 3 · Bounded turn planner

**Review only. The Master strength target is still open.** [Full report](yami-stage-3.md) · [Engine 67063aa](https://github.com/ElTomiHub/tomtom-tcg-playmat/commit/67063aaae8c40e330bca4d40b5509d486f17eae4) · [Scenarios](../tests/yami-stage3.test.cjs) · [Latest plain-text report and code changes](https://raw.githubusercontent.com/ElTomiHub/tomtom-tcg-playmat/yami-phase-2b-stage-1/docs/yami-review-latest.txt)

- Master can plan four actions with a visible reply check. Competitor can plan two. Casual stays on the existing rules. The new recording flag is true for the two planning tiers and false for Casual.
- Djin T15 resolves Corkscrew Dive for 70. Hisui T13 takes the knockout using one Switch and keeps Reversal Energy attached. The two empty-Bench checks, the Casual Bellibolt evolution and the earlier Supporter fixes pass.
- Across 600 fresh mirrors per tier pair, Master beat Competitor 52.5% (95% CI 49.1%–55.9%). Competitor beat Casual 59.8% (55.6%–64.0%). Energy Switch use rose from 103 to 204 in 1,800 games. Iono Fan fell from 8/36 to 2/36 against Hisui in the separate Master batch. Removing the Energy pattern restored 8/36.
- Diagnostics parity held in both 216-game batches. No rollbacks were observed. The browser benchmark met the proposed budget. The concurrent Node run had a 316 ms outlier. One pre-existing opening UI assertion still fails.
- Future checkpoints can publish the same reviewer link by running [the plain-text exporter](../scripts/yami-review.cjs) after writing the report. The export includes the complete code diff and can be attached directly when a reviewer cannot open GitHub.

## 2026-12-13 · Stage 2.5 · Tier gating and Bench safety study

**Ready for review. Stage 3 has not started.** [Full report with deck and style intervals](yami-stage-2-5.md) · [Engine dcef148](https://github.com/ElTomiHub/tomtom-tcg-playmat/commit/dcef1488ebbe425b691b4706fb66deacf53af33a) · [Scenario tests](../tests/yami-stage25.test.cjs) · [Offline study](../scripts/yami-stage25-study.cjs)

- Casual counts immediately usable cards and takes the first reasonable general Supporter or optional search target. Competitor and Master retain future fetchability, reserve scoring and deliberate setup before hand resets. Master retains guaranteed-prize protection. Bench safety, legal evolution and negative-target avoidance remain shared.
- On 900 fresh mirrors per build, Master vs Competitor stayed at 170/300 (56.7%) with identical traces. Competitor vs Casual improved from 140/300 to 172/300 (57.3%). Master vs Casual improved from 168/300 to 187/300 (62.3%). The two adjacent lower 95% bounds, 52.7% and 51.4%, remain below the proposed Stage 3 target.
- Stage 2 Bench protection added 0.93 turns in isolation. Other changes offset 0.29 turns. Only 42/996 safety decisions occurred while ahead on prizes. The best higher-scoring Supporter substitution gained eight games and lost eight over 42 isolated trials. No new safety exception.
- **314 tests passed.** All 216 Master game records were identical, including 14,566 decisions and the top 20 unused rates. No observed rollbacks. New recordings carry the updated engine hash with the planner disabled.

## 2026-12-12 · Stage 2 · Bench safety, Master setup and recordings

**Ready for review. Stage 3 has not started.** [Full report and early-return audit](yami-stage-2.md) · [Engine 0efdcfb](https://github.com/ElTomiHub/tomtom-tcg-playmat/commit/0efdcfbcfab7400fe94bb1419a2937c0a6278667) · [Scenario tests](../tests/yami-stage2.test.cjs) · [Reproduction steps](yami-stage-2.md#verification-and-reproduction)

- All tiers prioritize an empty Bench or a lone backup under a visible KO threat. In 216 paired Master games, non-final empty-Bench endings fell from 196 to 137, including **22 → 0 with a legal Basic in hand**. Average length rose from 15.69 to 16.33 turns.
- Master now uses safe setup before guaranteed attacks and non-attack prize steps. The December 10 T11 replay plays Crispin, attaches Lightning to Thundurus and still takes the Corkscrew Dive KO. The December 9 T19, T21 and T23 cases pass.
- December 12 Casual Aggro T8 now evolves Tadbulb, uses Electrical Streamer twice and knocks out Thundurus for 230. The T6 Flash Draw was intentional and paid the correct attached Energy. New recordings carry the v2.0 label, engine commit and AI flags.
- Hisui won 75/108. Giving Perrin or Arezu priority over Lillie when either was the next positive alternative also yielded 75/108. No new Supporter preference or threshold tuning.
- Shared draw improvements added 11/300 Casual wins against Competitor and 3/300 against Master with the opponent fixed. Both paired intervals include zero. In Stage 2 mirrors Master beat Competitor 52.0%, Competitor beat Casual 51.3%, and Master beat Casual 50.0%. **Tier separation remains unresolved.** Higher-tier changes are proposals only.
- 303 tests passed. All 432 before-and-after Master games matched uninstrumented replays. No observed rollbacks, illegal selections or forced turn caps. The report includes the top 20, all matchups, the 3,000-game mirror and Casual study, and the offline Hisui priority experiment.

## 2026-12-12 · Stage 1b · Iono, Ultra Ball and difficulty

**Review requested before Stage 2.** This is a review-branch change against [6183863](https://github.com/ElTomiHub/tomtom-tcg-playmat/commit/6183863293e8cc5e23fa23da2b676c408378ea5f). No difficulty changes, new planner, knockout-rule changes or production deployment. The header also gets a gold **v2.0** next to Tomtom TCG Hub.

### What caused the Iono drop?

**The Stage 1 live-hand formula (B) reproduces the entire drop against Peter.** On the original 36 games, Iono Fan fell from 19 wins to 14. On the expanded 216, it fell from 106 to 99. In every Peter game, the recorded winner, turn count and tracked counters matched between B and ABC, and between off, A and C. Hisui's threshold cannot fire in this matchup. Against Hisui the causes overlap. B alone lost five net wins, C lost four, and the combined change lost six. A alone left total wins unchanged but flipped eight individual outcomes.

**The revision recovers some of the loss.** It reaches 104/216 against Peter and 30/216 against Hisui. Both paired uncertainty intervals include zero. The 20/36 Peter result on the small original sample overstates the evidence for improvement. Hisui remains a difficult matchup for Iono. Each variant changes the engine for both players, so the ablation identifies a rule and does not assign every changed outcome to one seat.

| Code | Meaning |
| --- | --- |
| off | Exact Phase 2A engine at [0aa882a](https://github.com/ElTomiHub/tomtom-tcg-playmat/commit/0aa882af0184a7a2d0ef90e2e51a5b3bbfa71055) |
| A | Only the optional search quota and related target eligibility changes |
| B | Only the original Stage 1 live-hand scoring |
| C | Only Hisui's short-Bench Ultra Ball exception at 66 |
| ABC | Exact Stage 1 engine |
| revised | ABC with the Stage 1b reset valuation and ordering |

Each row uses the same 72 seeds × Aggro, Balanced and Control at Master for both players. Seats alternate by seed following the original IP and HI schedule. Seeds 1–12 are a subset. The [offline build flags](../scripts/yami-study.cjs) compose verified historical engine versions without adding experimental controls to the Hub. All comparisons use the same synced 60-card fixtures described in Stage 1. P = Peter Dragonite, H = Hisui Legends, I = Iono Fan, D = 4 Seasons Djin, Z = Psy Zoo.

| Build | Opponent | Iono wins, seeds 1–12 | Iono wins, seeds 1–72 | Mean turns | Iono / Judge / Ultra Ball plays by Iono Fan |
| --- | --- | --- | --- | --- | --- |
| off | P | 19/36 (52.8%) | 106/216 (49.1%) | 15.87 | 181 / 135 / 185 |
| A | P | 19/36 (52.8%) | 106/216 (49.1%) | 15.87 | 181 / 135 / 185 |
| B | P | 14/36 (38.9%) | 99/216 (45.8%) | 16.25 | 192 / 163 / 167 |
| C | P | 19/36 (52.8%) | 106/216 (49.1%) | 15.87 | 181 / 135 / 185 |
| ABC | P | 14/36 (38.9%) | 99/216 (45.8%) | 16.25 | 192 / 163 / 167 |
| revised | P | 20/36 (55.6%) | 104/216 (48.1%) | 15.71 | 180 / 154 / 176 |
| off | H | 5/36 (13.9%) | 33/216 (15.3%) | 13.97 | 204 / 158 / 161 |
| A | H | 5/36 (13.9%) | 33/216 (15.3%) | 14.20 | 199 / 155 / 164 |
| B | H | 5/36 (13.9%) | 28/216 (13.0%) | 14.07 | 205 / 180 / 164 |
| C | H | 4/36 (11.1%) | 29/216 (13.4%) | 14.15 | 193 / 161 / 163 |
| ABC | H | 5/36 (13.9%) | 27/216 (12.5%) | 14.14 | 206 / 175 / 161 |
| revised | H | 8/36 (22.2%) | 30/216 (13.9%) | 14.73 | 205 / 178 / 165 |

| Opponent | From → to | Wins gained | Wins lost | Net change (pp) | Paired 95% CI (pp) |
| --- | --- | --- | --- | --- | --- |
| P | off → B | 24 | 31 | -3.2 | -11.6 to 5.1 |
| P | ABC → revised | 28 | 23 | 2.3 | -5.3 to 9.9 |
| H | off → B | 6 | 11 | -2.3 | -7.1 to 2.5 |
| H | ABC → revised | 11 | 8 | 1.4 | -3.1 to 5.8 |

Each gain or loss is a matched game that flipped. Percentage-point intervals pair the same seed, seat and style and treat the three styles for a seed as one cluster (72 means, t critical value 1.994). These are exploratory estimates on fixed decks. No independent holdout was used.

### What changed in the draw decision?

- Iono, Judge and Lillie's Determination all use live cards in hand. Lillie compares its printed draw to that count. Iono uses remaining prizes and Judge a fixed draw. Both also value opposing hand disruption. Control and specialist rules can still veto or change the score. Zisu still uses actual hand sizes to estimate how many cards it would draw.
- A reset now loses **6 points per distinct resource category**, previously zero extra, up to 24. Six is half the existing generic 12-point draw unit. It protects an attachable Energy, an evolution with a parent in play, a key Supporter (search or a gust KO) and a Stadium that would improve the board. Multiple copies add no extra premium. Arezu needs a viable target. The estimate does not predict future draws or every possible search result. Existing specialist branches, including Skeledirge's own setup penalty, remain in place.
- A positive hand reset can wait for a useful legal Energy attachment or Iono Fan's Electric Generator with a Lightning Bench. Yami re-evaluates afterward. Earlier evolutions, Bench development, Stadiums, abilities and deck overrides retain precedence. The saved Iono list activates the specialist profile. Its development, placement and Control rules still win where they apply, but it has no universal veto over generic Supporter ranking. A test explicitly checks evolution before a positive reset.
- **Seed 7, turn 2 against Peter** exposed a nine-card hand with Tadbulb and Wattrel on the board, Bellibolt ex, four Lightning Energy, Super Rod, Judge, Iono and Ultra Ball in hand. Five live alternatives made Iono score +12 in Aggro and Balanced. Protecting the evolution and Energy brings it to 0. Control Judge moved from +10 to −2. All three styles now choose Ultra Ball at this decision and won that opening, previously three losses. Aggro still played Iono later that turn. One opening across three styles is a regression test, not three independent confirmations.

| December 9 replay | Revised decision |
| --- | --- |
| Turn 17, step 117 | Ultra Ball, no forced negative Overqwil picks |
| Turn 19, steps 127 and 128 | Boss's Command, then Ultra Ball. The resolution test fetches Zorua. |
| Turns 21 and 23, steps 139 and 148 | Lillie selected at +6 on both, previously +12 in Stage 1 and −60 in Phase 2A. Both scenario tests resolve to six cards. |

### Ultra Ball sensitivity

**Provisional recommendation for review is 66.** Keep the final choice open until the Stage 2 Bench changes are measured. Fifty and 66 produced identical per-game recorded outcomes and counters. Moving to 80 eliminated six Hisui plays, saved one live discard and cost one net win. At 100, Hisui made 81 fewer plays, lost 18 fewer live cards and won six fewer games than at 66. The direction varies by opponent. The 94-point Zorua in the recording is excluded at 100. Sixty-six still admits the lowest-scoring distinct Hisui Basic, with no observed benefit from going lower.

Only Hisui Basics with zero or one Benched ally use the swept threshold. All other targets still require 100 and both discard scores must remain below 13. The revision is held fixed. Each setting has 216 games against Iono and 72 each against Djin and Psy Zoo (seeds 1–24 for those two). The 66 vs Iono row reuses the revised comparison above. The pooled row weights Iono more heavily. Peter has no Ultra Ball in the fixture and was outside the Hisui sweep.

“Live / paid” counts individual discarded cards at payment. The same proxy counts Basics with Bench space, evolutions with a parent on the board, Energy with an eligible target and the last copy of an engine-playable Trainer. It allows an Energy for a later turn and can overstate a Trainer's tactical value. This deliberately stays fixed across builds. No live-cost estimate forces the AI to discard differently.

| Threshold | Opponent | Games | Hisui wins | Hisui Ultra Ball | Hisui live / paid | Opponent wins | Opponent Ultra Ball | Opponent live / paid |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 50 | I | 216 | 186/216 (86.1%) | 216 | 136 / 432 | 30/216 (13.9%) | 165 | 176 / 330 |
| 66 | I | 216 | 186/216 (86.1%) | 216 | 136 / 432 | 30/216 (13.9%) | 165 | 176 / 330 |
| 80 | I | 216 | 185/216 (85.6%) | 211 | 135 / 422 | 31/216 (14.4%) | 165 | 175 / 330 |
| 100 | I | 216 | 180/216 (83.3%) | 160 | 117 / 320 | 36/216 (16.7%) | 163 | 171 / 326 |
| 50 | D | 72 | 43/72 (59.7%) | 65 | 44 / 130 | 29/72 (40.3%) | 0 | 0 / 0 |
| 66 | D | 72 | 43/72 (59.7%) | 65 | 44 / 130 | 29/72 (40.3%) | 0 | 0 / 0 |
| 80 | D | 72 | 43/72 (59.7%) | 64 | 44 / 128 | 29/72 (40.3%) | 0 | 0 / 0 |
| 100 | D | 72 | 41/72 (56.9%) | 48 | 44 / 96 | 31/72 (43.1%) | 0 | 0 / 0 |
| 50 | Z | 72 | 49/72 (68.1%) | 63 | 40 / 126 | 23/72 (31.9%) | 65 | 64 / 130 |
| 66 | Z | 72 | 49/72 (68.1%) | 63 | 40 / 126 | 23/72 (31.9%) | 65 | 64 / 130 |
| 80 | Z | 72 | 49/72 (68.1%) | 63 | 40 / 126 | 23/72 (31.9%) | 66 | 66 / 132 |
| 100 | Z | 72 | 51/72 (70.8%) | 55 | 41 / 110 | 21/72 (29.2%) | 64 | 65 / 128 |
| 50 | all | 360 | 278/360 (77.2%) | 344 | 220 / 688 | 82/360 (22.8%) | 230 | 240 / 460 |
| 66 | all | 360 | 278/360 (77.2%) | 344 | 220 / 688 | 82/360 (22.8%) | 230 | 240 / 460 |
| 80 | all | 360 | 277/360 (76.9%) | 338 | 219 / 676 | 83/360 (23.1%) | 231 | 241 / 462 |
| 100 | all | 360 | 272/360 (75.6%) | 263 | 202 / 526 | 88/360 (24.4%) | 227 | 236 / 454 |

### Difficulty diagnostic

**The flat ordering was present before Stage 1.** All three Phase 2A win intervals include 50%. Only the revised Master vs Casual interval excludes 50%. The adjacent gaps remain unresolved. This experiment does not establish Master > Competitor > Casual by a clear margin. The [parameter inventory](yami-difficulty.md) lists the shared gates, profile-specific weights, choice limits, setup settings and corresponding source checks. No tier rule or value was changed.

| Higher vs lower | Phase 2A wins | Draws | 95% CI | Revised wins | Draws | 95% CI | Paired difference 95% CI (pp) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| master vs competitor | 149/300 (49.7%) | 0 | 45.6% to 53.8% | 151/300 (50.3%) | 2 | 47.0% to 53.7% | -3.6 to 4.9 |
| competitor vs casual | 144/300 (48.0%) | 0 | 43.5% to 52.5% | 160/300 (53.3%) | 1 | 49.3% to 57.4% | -0.2 to 10.9 |
| master vs casual | 154/300 (51.3%) | 0 | 46.5% to 56.2% | 171/300 (57.0%) | 1 | 52.3% to 61.7% | 0.1 to 11.2 |

For each tier comparison and each version, five same-deck mirrors × seeds 1–10 × three styles × both assignments of the tiers give **300 games**. Both assignments have identical Master setup, then the acting seat uses its assigned difficulty from its first action. This controls for openings and measures play after setup. The first named tier's wins are divided by all 300 games. Four revised draws came from simultaneous Pokémon Checkup win conditions in the Hisui seed 4 Control mirror. They count as wins for neither side. The runner now recognizes this terminal state.

The approximate 95% intervals use the mean of 50 deck-and-seed clusters, each averaging all six games across styles and swapped seats. The half-width is 2.010 times the sample standard deviation of those means divided by √50. The last column applies the same method to paired changes in percentage points. The intervals describe this fixed deck mix and do not adjust for multiple comparisons.

### Regression checks and changelog

- Added the [seeded study runner](../scripts/yami-study-batch.cjs), [table generator](../scripts/yami-study-report.cjs), [scenario tests](../tests/yami-stage1b.test.cjs), reset cost and setup preference. The diagnostics label distinguishes setup before a reset from a Supporter selection.
- **255 tests passed.** Six new assertions failed on the unmodified Stage 1 choices before the revision. The existing diagnostics parity test passed. The study completed 5,616 scheduled games with zero detected rollbacks and 249 extra observation-off replays on seed 1. Each game uses fresh state and the real dispatcher. The fast runner indexes the card matcher by name. All 216 overlaps with the independent full audits matched winner and length. A separate seed 7 test compares complete traces between runners.
- Full diagnostics were independently run on and off for every game of the original synced 216-game schedule before and after. All traces matched with zero reported resolution failures, illegal selections or forced cutoffs. Total turns fell from 3,429 to 3,390, a mean change of −0.18 turns per game (15.88 → 15.69, rounded separately). Each pair has only 36 games. The top-20 comparison follows the Stage 1 unique-copy definition and includes the union of both lists.

| First deck vs second | Stage 1 wins | Stage 1b wins |
| --- | --- | --- |
| ZH | 9/36 (25.0%) | 13/36 (36.1%) |
| HD | 19/36 (52.8%) | 23/36 (63.9%) |
| IP | 14/36 (38.9%) | 20/36 (55.6%) |
| DI | 26/36 (72.2%) | 28/36 (77.8%) |
| PZ | 16/36 (44.4%) | 17/36 (47.2%) |
| HI | 31/36 (86.1%) | 28/36 (77.8%) |

| Print | Before rank | Unused / drawn | After rank | Unused / drawn |
| --- | --- | --- | --- | --- |
| Energy Switch MEG 115 en | 1 | 70/75 (93.3%) | 6 | 55/67 (82.1%) |
| Jacinthe M3 108 ja | 2 | 38/41 (92.7%) | 3 | 37/42 (88.1%) |
| Energy Switch M5 103 ja | 3 | 200/219 (91.3%) | 1 | 196/216 (90.7%) |
| Hatterene V S12A 65 ja | 4 | 25/28 (89.3%) | 4 | 21/24 (87.5%) |
| Mega Dragonite ex ASC 152 en | 5 | 26/31 (83.9%) | 2 | 26/29 (89.7%) |
| Super Rod SVG 32 ja | 6 | 26/33 (78.8%) | 7 | 25/32 (78.1%) |
| Rare Candy MEG 125 en | 7 | 71/92 (77.2%) | 5 | 77/93 (82.8%) |
| Pokemon Catcher M6 98 ja | 8 | 155/214 (72.4%) | 13 | 147/216 (68.1%) |
| Lucky Ice Pop EVS 150 en | 9 | 43/60 (71.7%) | 11 | 52/73 (71.2%) |
| Perrin SV5A 92 ja | 10 | 104/147 (70.7%) | 9 | 109/151 (72.2%) |
| Switch MEG 130 en | 11 | 44/63 (69.8%) | 8 | 37/51 (72.5%) |
| Switch M6A 103 ja | 12 | 376/540 (69.6%) | 12 | 367/535 (68.6%) |
| Arezu S10A 86 ja | 13 | 98/144 (68.1%) | 15 | 90/143 (62.9%) |
| Brave Bangle MP 74 ja | 14 | 45/68 (66.2%) | 10 | 40/56 (71.4%) |
| Superior Energy Retrieval SVJP 10 ja | 15 | 31/50 (62.0%) | 23 | 33/59 (55.9%) |
| Youngster SVI 198 en | 16 | 34/55 (61.8%) | 24 | 31/56 (55.4%) |
| Dragonite SIT 131 en | 17 | 17/28 (60.7%) | 14 | 16/24 (66.7%) |
| Ancient Cemetery S6K 68 ja | 18 | 99/165 (60.0%) | 17 | 90/148 (60.8%) |
| Energy Retrieval M4 104 ja | 19 | 19/32 (59.4%) | 19 | 21/36 (58.3%) |
| Shauna S7R 77 ja | 20 | 53/91 (58.2%) | 20 | 48/83 (57.8%) |
| Dragonite ex OBF 159 en | 28 | 13/25 (52.0%) | 16 | 15/24 (62.5%) |
| Super Rod SV2P 66 ja | 24 | 21/39 (53.8%) | 18 | 23/39 (59.0%) |

### Reproduce offline

Use Node 24 and a checkout of this review commit with both ancestors available. Use fresh output directories when changing code. The study can resume an interrupted run by job identifier. The full audit uses an isolated copy with the Stage 1 engine for the before group. Run these shell commands from the repository root.

```sh
mkdir -p study/before/tests
git show 0aa882a:index.html > study/phase2a.html
git show 6183863:index.html > study/stage1.html
cp study/stage1.html study/before/index.html
cp -R scripts assets study/before/
cp -R tests/fixtures study/before/tests/
cp tests/integration-harness.cjs study/before/tests/
node scripts/yami-study-batch.cjs original 8
node scripts/yami-study-batch.cjs revised 8
node study/before/scripts/yami-batch.cjs study/old 2 12
node scripts/yami-batch.cjs study/after 2 12
node scripts/yami-study-report.cjs
node --test --test-concurrency=3 tests/*ai.test.cjs tests/yami*.test.cjs tests/nest-ball.test.cjs tests/revised-dragonite-djinn.test.cjs tests/new-master-decks.test.cjs tests/hisuian-electric-n-cards.test.cjs
```

Recordings and generated game logs stay local. The December 9 replay uses the existing replay CLI with steps `117,127,128,139,148`. The turn 11 Djin knockout, turn 15 planner case, Bench priority and final threshold decision remain open for later review.

## 2026-12-12 · Stage 1 · Search and draw decisions

Compared with [Phase 2A](yami-phase-2a.md) at [0aa882a](https://github.com/ElTomiHub/tomtom-tcg-playmat/commit/0aa882af0184a7a2d0ef90e2e51a5b3bbfa71055). **Review requested before Stage 2.** All six original scenario checks failed on the old chooser and passed with the fixes. The final focused run passed 246 tests, including five more fixture, search and hand-quality checks. An isolated Nest Ball test also needed its existing Stadium helper loaded on the baseline.

### What changed

| Recorded position | Before | Stage 1 |
| --- | --- | --- |
| Turn 17, step 117 | Arezu scored 24 and took two Overqwil rated −5. | Optional searches stop below 0 and reassess each pick. Arezu scored 0. Yami chose Ultra Ball instead. |
| Turn 19, step 128 | Proud Fangs with an empty Bench. Zorua's 94 failed a 100 minimum. | Ultra Ball selected. A resolution test confirms Zorua reached hand and both discard costs were paid. Boss's Command still went first at 127. |
| Turns 21 and 23, steps 139 and 148 | Lillie's Determination scored −60 for a hand of 12. | Five live alternatives instead of 11 raw cards. Score +12, Lillie selected at both steps. Both resolution tests ended with six cards. |

- Optional search selection used to fill available slots. It now accepts scores **≥0** and can stop at zero cards. Negative results no longer cause a default pick for the Ball searches. Required choices and payment counts remain mandatory. The positive Overqwil selections on turns 9 and 13 are still possible.
- For hand replacement, the AI estimates usable cards over the next two turns. It accounts for duplicate Trainers, attachment and Bench capacity, matching evolution parents and available searches. It preserves the legality checks, printed draws, disruption and specialist overrides. This is a heuristic. It does not enumerate all future draws, rare evolution shortcuts or multi-card costs. Lillie plays rose from 183 to 278 on synced lists, including 24 with at least ten cards in hand, up from zero.
- The **100 → 66** threshold applies only to Hisui Basics at zero or one Benched ally. The lowest unpenalized Basic score in this strategy is 66. The original lists had 136 short-Bench rejections among 712 Hisui gates. Synced lists had 95 among 362, with best scores 66 (3), 80 (17) and 94 (75). These are repeated decision observations. Other targets retain 100 and both discards must still score below 13. The new synced run had zero such short-Bench rejections and 38 selections below 100. Hisui Ultra Ball plays rose from 77 to 103. Psy Zoo moved from 57 to 59 and Iono Fan from 80 to 75 without a threshold change. Their game states can change as opponents and draw decisions change.

### Measurement and limitations

[Saved deck fixtures](../tests/fixtures/yami-decks.json) contain four full 60-card lists from the Hub. All tested prints had registered handlers. The only runtime alias is Pokégear PR-SV 247 → SVP 247. Relative to the original lists, Hisui has two fewer Ultra Ball and one more each of Switch and Iscan. Djin replaces one Sonia and Deduction Kit with two Crispin. Psy Zoo matches by print and count. Iono Fan uses the saved Japanese build instead of the English integration list. Peter Dragonite remains the original English opponent. Saved lists can differ from the historical games. Replays still approximate unseen cards.


Each version played 216 Master matches with the synced lists, 216 with the Phase 2A lists and 216 mixed-tier matches. All **1,296** runs matched their uninstrumented replays, with no detected rollbacks, forced turn cutoffs or illegal selections. The checks compare action traces and winners. They cannot detect every incorrect committed effect. The final log wording for empty searches was checked separately. All tests run offline.

### Review before continuing

**Difficulty separation is not established.** Master went from 37 to 35 wins in 72 against Competitor. Competitor beat Casual in 40 of 72 after the changes. The 36 games per deck pair reuse seeds across styles. Small differences are particularly uncertain.

**Balance warning.** In the old English Iono fixture against Hisui, Iono went from 7 wins to 1 in 36. In six of the seven games that flipped from Iono to Hisui, the first observed action difference was Hisui choosing Ultra Ball on turn 2 instead of Evolution Incense or Great Ball. This is an association, not proof of causation. Synced Iono stayed at 5 wins against Hisui, but dropped from 19 wins to 14 against Peter Dragonite. In three flipped losses on seed 7, an early Ultra Ball gave way to Iono or an attachment. Review early resource resets and deck balance before merging. No extra thresholds were tuned to improve the scoreboard.

**Still open.** The turn 11 Djin knockout still preempts Supporters. Djin still passes at step 96. Bench priority, early-return changes, sequence planning and the remaining constraint audit are outside this stage. The global acceptance criteria remain open.

### Measurement tables

Z = Psy Zoo, H = Hisui Legends, D = 4 Seasons Djin, I = Iono Fan, P = Peter Dragonite. The actual and legacy runs use Master on both sides, seeds 1–12, six pairs and three styles. The tier comparisons use two seeds, six pairs, three styles and three difficulty combinations with tiers reversed on the identical opening. Opening setup is shared at Master and the acting tier changes each turn. The offline harness scripts setup, promotions and certain mandatory choices. The top-20 tables include the union of the before and after rankings. One drawn physical copy counts once per game, including opening placements, using the [Phase 2A definitions](yami-phase-2a.md#reproducibility-and-limits).

| Batch | Games each | Turns before | Turns after | Mean before | Mean after | Change | Rollbacks before | Rollbacks after |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| actual | 216 | 3381 | 3429 | 15.65 | 15.88 | 0.22 | 0 | 0 |
| legacy | 216 | 3330 | 3447 | 15.42 | 15.96 | 0.54 | 0 | 0 |
| tiers | 216 | 3245 | 3424 | 15.02 | 15.85 | 0.83 | 0 | 0 |

### Master win rates for the first deck in each pair

| Pair | Synced before | Synced after | Phase 2A lists before | Phase 2A lists after |
| --- | --- | --- | --- | --- |
| ZH | 11/36 (30.6%) | 9/36 (25.0%) | 7/36 (19.4%) | 6/36 (16.7%) |
| HD | 22/36 (61.1%) | 19/36 (52.8%) | 18/36 (50.0%) | 20/36 (55.6%) |
| IP | 19/36 (52.8%) | 14/36 (38.9%) | 9/36 (25.0%) | 11/36 (30.6%) |
| DI | 28/36 (77.8%) | 26/36 (72.2%) | 33/36 (91.7%) | 32/36 (88.9%) |
| PZ | 17/36 (47.2%) | 16/36 (44.4%) | 17/36 (47.2%) | 16/36 (44.4%) |
| HI | 31/36 (86.1%) | 31/36 (86.1%) | 29/36 (80.6%) | 35/36 (97.2%) |

### Head-to-head results on synced lists

| Tier or matchup | Before | After |
| --- | --- | --- |
| master | 78/144 (54.2%) | 76/144 (52.8%) |
| competitor | 77/144 (53.5%) | 77/144 (53.5%) |
| casual | 61/144 (42.4%) | 63/144 (43.8%) |
| master/competitor | 37/72 (51.4%) | 35/72 (48.6%) |
| competitor/casual | 42/72 (58.3%) | 40/72 (55.6%) |
| master/casual | 41/72 (56.9%) | 41/72 (56.9%) |

### Synced decks • top 20 before and after

| Print | Rank before | Unused / drawn before | Rank after | Unused / drawn after |
| --- | --- | --- | --- | --- |
| Energy Switch M5 103 ja | 1 | 203/219 (92.7%) | 3 | 200/219 (91.3%) |
| Hatterene V S12A 65 ja | 2 | 31/34 (91.2%) | 4 | 25/28 (89.3%) |
| Energy Switch MEG 115 en | 3 | 69/76 (90.8%) | 1 | 70/75 (93.3%) |
| Jacinthe M3 108 ja | 4 | 41/46 (89.1%) | 2 | 38/41 (92.7%) |
| Super Rod SVG 32 ja | 5 | 29/35 (82.9%) | 6 | 26/33 (78.8%) |
| Rare Candy MEG 125 en | 6 | 75/94 (79.8%) | 7 | 71/92 (77.2%) |
| Switch MEG 130 en | 7 | 45/58 (77.6%) | 11 | 44/63 (69.8%) |
| Brave Bangle MP 74 ja | 8 | 45/61 (73.8%) | 14 | 45/68 (66.2%) |
| Dragonite MEW 149 en | 9 | 18/26 (69.2%) | 29 | 15/29 (51.7%) |
| Switch M6A 103 ja | 10 | 361/527 (68.5%) | 12 | 376/540 (69.6%) |
| Mega Dragonite ex ASC 152 en | 11 | 23/34 (67.6%) | 5 | 26/31 (83.9%) |
| Pokemon Catcher M6 98 ja | 12 | 141/211 (66.8%) | 8 | 155/214 (72.4%) |
| Youngster SVI 198 en | 13 | 39/59 (66.1%) | 16 | 34/55 (61.8%) |
| Lucky Ice Pop EVS 150 en | 14 | 51/78 (65.4%) | 9 | 43/60 (71.7%) |
| Superior Energy Retrieval SVJP 10 ja | 15 | 30/46 (65.2%) | 15 | 31/50 (62.0%) |
| Dragonite SIT 131 en | 16 | 18/28 (64.3%) | 17 | 17/28 (60.7%) |
| Judge SVI 176 en | 17 | 18/28 (64.3%) | 32 | 14/29 (48.3%) |
| Ancient Cemetery S6K 68 ja | 18 | 98/160 (61.3%) | 18 | 99/165 (60.0%) |
| Zisu S10D 79 ja | 19 | 69/116 (59.5%) | 21 | 70/124 (56.5%) |
| Lillie's Determination M1L 86 ja | 20 | 243/415 (58.6%) | 44 | 178/434 (41.0%) |
| Perrin SV5A 92 ja | 23 | 73/133 (54.9%) | 10 | 104/147 (70.7%) |
| Arezu S10A 86 ja | 28 | 63/127 (49.6%) | 13 | 98/144 (68.1%) |
| Energy Retrieval M4 104 ja | 26 | 15/29 (51.7%) | 19 | 19/32 (59.4%) |
| Shauna S7R 77 ja | 22 | 45/79 (57.0%) | 20 | 53/91 (58.2%) |

### Phase 2A lists • top 20 before and after

| Print | Rank before | Unused / drawn before | Rank after | Unused / drawn after |
| --- | --- | --- | --- | --- |
| Energy Switch M5 103 ja | 1 | 66/69 (95.7%) | 1 | 71/74 (95.9%) |
| Energy Switch MEG 115 en | 2 | 250/265 (94.3%) | 2 | 256/269 (95.2%) |
| Hatterene V S12A 65 ja | 3 | 33/36 (91.7%) | 3 | 29/32 (90.6%) |
| Super Rod SVG 32 ja | 4 | 26/30 (86.7%) | 7 | 28/35 (80.0%) |
| Judge SV4A 342 ja | 5 | 47/56 (83.9%) | 4 | 47/55 (85.5%) |
| Jacinthe M3 108 ja | 6 | 41/49 (83.7%) | 5 | 36/43 (83.7%) |
| Brave Bangle MP 74 ja | 7 | 56/69 (81.2%) | 6 | 56/70 (80.0%) |
| Iono SV2D 96 ja | 8 | 28/35 (80.0%) | 26 | 19/34 (55.9%) |
| Dragonite SIT 131 en | 9 | 22/29 (75.9%) | 22 | 16/27 (59.3%) |
| Rare Candy MEG 125 en | 10 | 67/89 (75.3%) | 9 | 63/85 (74.1%) |
| Energy Retrieval M4 104 ja | 11 | 27/37 (73.0%) | 15 | 23/35 (65.7%) |
| Mega Dragonite ex ASC 152 en | 12 | 26/36 (72.2%) | 8 | 25/32 (78.1%) |
| Switch MEG 130 en | 13 | 116/167 (69.5%) | 10 | 129/175 (73.7%) |
| Shauna S7R 77 ja | 14 | 52/78 (66.7%) | 18 | 49/78 (62.8%) |
| Pokemon Catcher M6 98 ja | 15 | 145/220 (65.9%) | 19 | 138/222 (62.2%) |
| Pokémon Catcher POR 82 en | 16 | 175/266 (65.8%) | 14 | 193/293 (65.9%) |
| Dragonite ex OBF 159 en | 17 | 13/21 (61.9%) | 23 | 15/26 (57.7%) |
| Ancient Cemetery S6K 68 ja | 18 | 92/154 (59.7%) | 20 | 101/165 (61.2%) |
| Switch M6A 103 ja | 19 | 246/414 (59.4%) | 16 | 296/455 (65.1%) |
| Lucky Ice Pop EVS 150 en | 20 | 46/78 (59.0%) | 12 | 45/65 (69.2%) |
| Perrin SV5A 92 ja | 34 | 55/115 (47.8%) | 11 | 93/127 (73.2%) |
| Dragonite MEW 149 en | 35 | 10/21 (47.6%) | 13 | 16/24 (66.7%) |
| Volkner UPR 135 en | 33 | 57/119 (47.9%) | 17 | 88/138 (63.8%) |

### Reproduce offline

Run with Node 24. For the baseline, use a separate checkout of 0aa882a, retain its index.html and yami-audit.cjs, and copy this stage's yami-batch, yami-profiles, yami-playtest, yami-compare and yami-summary scripts plus tests/fixtures/yami-decks.json. Run the first four commands in each checkout with distinct destinations. Use the final command on both statistics files. Exclude raw match logs and recordings from commits.

```sh
node scripts/yami-batch.cjs actual 8 12
node scripts/yami-batch.cjs legacy 8 12 legacy
node scripts/yami-batch.cjs tiers 8 12 duels
node scripts/yami-compare.cjs actual legacy tiers > stats.json
node scripts/yami-compare.cjs compare before-stats.json after-stats.json
node --test tests/yami-stage1.test.cjs tests/yami-audit.test.cjs tests/nest-ball.test.cjs
```

Use [the replay runner](yami-playtest.md) with local recordings at steps 117, 128, 139 and 148 for Hisui and 74, 87 and 96 for Djin. The test suite only requires the checked-in fixtures.
