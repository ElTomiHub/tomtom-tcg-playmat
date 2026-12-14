# Yami AI · Phase 2B Stage 2

**December 12, 2026 · Review checkpoint**  
[Engine 0efdcfb](https://github.com/ElTomiHub/tomtom-tcg-playmat/commit/0efdcfbcfab7400fe94bb1419a2937c0a6278667) · [Stage 1b baseline](https://github.com/ElTomiHub/tomtom-tcg-playmat/commit/bbb0c54c072558cad83f23c4eabdf641190481cd) · [Changelog](yami-phase-2b.md) · [Scenario tests](../tests/yami-stage2.test.cjs)

## Decision for review

**Keep the Bench and evolution fixes. Review how the tiers should differ before starting the planner.** Across 216 matched Master games, Yami ended 22 non-final turns with a legal Basic in hand and an empty Bench before Stage 2. That count is now zero. The December 10 Djin KO survives setup and the December 12 Bellibolt line takes a KO two Yami turns earlier than the first recorded Bellibolt evolution.

**Difficulty separation remains unresolved.** Master won 52.0% against Competitor, Competitor 51.3% against Casual, and Master 50.0% against Casual. The last result fell from 57.0%. These are development seeds. All three intervals include 50%. The proposed Stage 3 target is unmet. No new tier restrictions, new multi-action planner, difficulty tuning or production deployment are included.

## What the recordings show

All steps are zero-based. The December 9, 10 and 12 files are local inputs. Recorded logs establish the historical actions. Replays start separately at each named snapshot with seed 1. Hidden order, remaining prizes and transient flags are reconstructed where unavailable. A replay after a different decision is one possible continuation.

| Recording | Recorded action and cause | Stage 2 verification |
| --- | --- | --- |
| Dec 10 · Hisui vs 4 Seasons Djin · Master Control · T11 step 74 | The immediate guaranteed KO returned before ranking Supporters. Independent scores were Crispin 112, Professor’s Research 36 and Shauna 6. | Crispin resolves. A manual Lightning attachment goes to Thundurus. Tornadus still takes the guaranteed Corkscrew Dive KO on Hisuian Arcanine, leaving four prizes. The last-prize variant takes the win immediately. |
| Dec 9 · Psy Zoo vs Hisui · T19 steps 127–128 | No backup or Basic in hand. The original game skipped Ultra Ball. | At either snapshot Yami pays Ultra Ball, finds Hisuian Zorua and benches it before attacking. The emergency rule can spend two legal discards even when neither is cheap. It cannot waive a missing discard. |
| Same game · T21 step 139 and T23 step 148 | The original raw-hand test suppressed Lillie’s Determination. | Lillie is still the first choice in both cases. The earlier search quota and negative-target tests also pass. |
| Dec 12 · 4 Seasons Djin vs Iono Fan · Casual Aggro · T8 steps 57–59 | Great Ball found Bellibolt ex at 57. At 58 Tadbulb had two Lightning attached, the normal attachment was used and two Lightning were in hand. The evolution filter preserved Tiny Charge for 30 because the evolved attack was not yet paid. | Starting at 57 or 58, Yami evolves before attacking. At 58 Electrical Streamer attaches twice. Thunderous Bolt deals 230 to Thundurus for a KO. The actual game first evolved a Tadbulb on T12, step 82. The fix retains normal evolution timing and the earlier immediate KO priorities. |
| Same game · T6 steps 42–45 | **Intentional Flash Draw.** The hand at 42 was four Lightning. Yami attached one to Active Kilowattrel at 43, paid that attached Basic Lightning at 44 and drew two Lightning plus Electric Generator. At 45 Generator powered the Benched Tadbulb. | The saved SV9 104 ability discards from Kilowattrel and draws to six. Three cards gained met Casual’s minimum of three. The other tiers require two. One Energy did not enable Mach Bolt. A test fixes the three known draws and checks the discarded card’s identity. This validates the cost and choice. The long-term value of the attachment remains open. No Flash Draw change. |
| Dec 10 · Djin · T15 step 96 | A pass with individually unattractive setup actions. | Still passes. The sequence involving Energy Switch belongs to Stage 3. |

The December 12 evolution mistake occurs on **turn 8**. Turn 6 concerns the Energy discard. Tests also reject an evolution on the same turn the Basic entered play.

## Changes and limits

- **Bench protection on all three tiers.** Trigger with zero backups, or one when the opponent's current Active can already pay for a potentially lethal attack against the remaining HP. Use the maximum modeled outcome, including a possible coin result. The test uses visible information. It does not assume a future attachment or switch.
- **Recovery order.** Bench a legal Basic from hand first. Then try an eligible recovery or guaranteed search Item, payable Ultra Ball, limited or coin search, Stadium or ability access, and compatible search Supporters. A Supporter such as Volkner can fetch a payable Ball. With an empty Bench, draw or shuffle is a last resort when enough deck remains. Reassess after every action. Search choices stay inside each effect's eligible pool. Great Ball can miss, a coin can fail, and a locked Supporter stays locked.
- **Existing strategy and priority rules.** The safety check runs before normal deck setup, with existing identified winning prize lines protected. Outside the emergency path, Hisui's short-Bench threshold stays at **66** and the normal score gate stays at **100**. No numeric threshold changed. In emergencies the legal Basic and payment replace the score and cheap-discard gates. Keep 66 provisionally for the remaining one-backup positions without a lethal reply. This stage did not repeat the threshold sweep.
- **Master setup.** Before the two Master returns, rank the legal automatic Supporters and check positive bench Energy placements. Allow supported split-Energy setup and attachments only when recomputation retains the same prize step, card, target and attack guarantee where applicable. Restore the board after probing. Allow selected positive draw effects before fixed attacks with deck reserve. Do not spend an attachment or Supporter required by the pending step. This is deliberately conservative for effects that can change the attack, board or hand. No general sequence enumeration.
- **Non-attack regression case.** Psy Zoo vs Hisui, seed 1 Balanced T18, previously returned the Kadabra evolution immediately. Yami now attaches Psychic to Flutter Mane, then preserves the exact Alakazam ex evolution and target. A separate case protects a prize line that needs its own attachment.
- **Timing matters for recovery.** The old Ethan test expected Nightly Stretcher to recover Fire even with no backup and a Basic in the discard. Two tests now cover both priorities. Get the Basic on an empty Bench and recover Fire for Typhlosion with safe backups. The earlier Fire assertions remain.

## Master batch

Use the same six pairings, seeds 1–12 and three styles, with seat order reversed on even seeds. The same full lists are used with the 2A, 1, 1b and 2 engines. The [synced fixtures](../tests/fixtures/yami-decks.json) contain Hisui Legends, 4 Seasons Djin, Psy Zoo and Iono Fan. Peter Dragonite remains the English comparison deck. The Pokégear alias PR-SV 247 → SVP 247 is unchanged. These are snapshot lists. See the [Stage 1 fixture differences](yami-phase-2b.md) for differences from historical lists.

| Build | Games | Turns | Mean turns | Decisions | Empty / Basic available | Safety / setup | Failure / illegal / cap |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1b | 216 | 3390 | 15.69 | 13779 | 196 / 22 | 0 / 0 | 0 / 0 / 0 |
| 2 | 216 | 3528 | 16.33 | 14566 | 137 / 0 | 996 / 426 | 0 / 0 / 0 |

“Empty” counts turns ending in attack or pass with no backup at that decision, excluding the last logged turn of each match. **59 fewer empty endings**, down 30.1%. Of the 137 remaining, none had a legal Basic in hand. No direct Basic search or draw Supporter remained among the audited legal choices at those endings. Evolution-only searches and shuffling a Pokémon into the deck cannot by themselves supply a backup. Other decks and multi-step combinations may still expose gaps. Mean length rose by **0.64 turns** per game.

The 996 safety decisions comprise 507 Bench actions, 285 Items, 164 Supporters and 40 attachments. The 426 Master preparation decisions comprise 380 attachments and 46 Supporters, including 19 Crispin. Counts are decisions, so a search and the resulting Bench action count separately. The initial safety test missed Drasna before Mighty Meteor in Peter vs Psy Zoo, seed 6 Aggro, turns 8 and 10. The final run includes the coin-draw fallback and the T8 regression test.

| First deck vs second | 2A | 1 | 1b | 2 | 2 vs 1b |
| --- | --- | --- | --- | --- | --- |
| Psy Zoo vs Hisui | 11/36 (30.6%) | 9/36 (25.0%) | 13/36 (36.1%) | 10/36 (27.8%) | -8.3 pp |
| Hisui vs Djin | 22/36 (61.1%) | 19/36 (52.8%) | 23/36 (63.9%) | 21/36 (58.3%) | -5.6 pp |
| Iono vs Peter | 19/36 (52.8%) | 14/36 (38.9%) | 20/36 (55.6%) | 22/36 (61.1%) | 5.6 pp |
| Djin vs Iono | 28/36 (77.8%) | 26/36 (72.2%) | 28/36 (77.8%) | 29/36 (80.6%) | 2.8 pp |
| Peter vs Psy Zoo | 17/36 (47.2%) | 16/36 (44.4%) | 17/36 (47.2%) | 18/36 (50.0%) | 2.8 pp |
| Hisui vs Iono | 31/36 (86.1%) | 31/36 (86.1%) | 28/36 (77.8%) | 28/36 (77.8%) | 0.0 pp |

The first named deck's win rate is shown. The largest shift from 1b is three wins in 36 games for Psy Zoo vs Hisui. Against 2A, the largest movement is also three games. The sample is too small to declare close matchups stable. Watch Psy Zoo vs Hisui and the persistent Djin vs Iono imbalance.

## Do Lillie’s plays crowd out Perrin and Arezu?

**Yes, often. The win-rate evidence is mixed.** With the same lists, Hisui won 78 games at 2A, 74 at 1b and 75 at Stage 2. Stage 2 is down three net games against 2A. The paired interval includes both deterioration and improvement.

| Build | Hisui wins | Change vs 2A, paired 95% CI | Lillie plays / ranked | Perrin plays / unused | Arezu plays / unused |
| --- | --- | --- | --- | --- | --- |
| 2A | 78/108 (72.2%) | — | 115 / 115 | 64 / 73/133 (54.9%) | 68 / 63/127 (49.6%) |
| 1 | 77/108 (71.3%) | -0.9 pp (-11.9 to 10.0) | 192 / 192 | 46 / 104/147 (70.7%) | 50 / 98/144 (68.1%) |
| 1b | 74/108 (68.5%) | -3.7 pp (-12.6 to 5.1) | 191 / 191 | 45 / 109/151 (72.2%) | 55 / 90/143 (62.9%) |
| 2 | 75/108 (69.4%) | -2.8 pp (-16.4 to 10.8) | 200 / 187 | 54 / 94/147 (63.9%) | 62 / 92/146 (63.0%) |

“Ranked” means the normal Supporter sorter supplied a numerical score. The other 13 Stage 2 Lillie plays came through earlier returns. Plays count uses. Unused rates count distinct observed card instances. More draws can increase that denominator.

| Build | Perrin legal / unranked / positive / next | Arezu legal / unranked / positive / next |
| --- | --- | --- |
| 2A | 29 / 0 / 29 / 25 | 21 / 0 / 20 / 19 |
| 1 | 51 / 0 / 51 / 44 | 63 / 0 / 48 / 33 |
| 1b | 51 / 0 / 51 / 43 | 55 / 0 / 38 / 25 |
| 2 | 34 / 0 / 33 / 29 | 46 / 3 / 28 / 20 |

For each Lillie selection, count a named alternative once even with multiple copies. “Legal” includes unranked alternatives. “Positive” requires an observed score greater than zero. “Next” is the first highest positive alternative in the actual ranking after removing all Lillie copies, retaining original hand order on ties. The two positive columns can overlap. The next-choice columns cannot. At 1b, Perrin or Arezu was next on **68 of 191** Lillie plays, up from **44 of 115** at 2A. The absolute count rose while the share fell slightly. Arezu also had 17 legal, nonpositive cases at 1b.

Two 1b examples show the competition directly. On Psy Zoo vs Hisui, seed 1 Balanced T15, with four backups and three prizes, Lillie beat Arezu 42–24. On Hisui vs Djin, seed 1 Aggro T14, with three backups and two prizes, Lillie beat Perrin 36–15.

### What if the next search Supporter took the slot?

The [offline experiment](../scripts/yami-stage2-slots.cjs) changed **only Hisui's generic ranking** when Lillie won and the best positive non-Lillie was Perrin or Arezu. It left emergency actions, all other overrides and the opposing policy intact. Each normal engine reproduced the original winner and game length in all 108 games. The alternative replays the whole game, so subsequent hands, actions and opportunities can change.

| Build | Usual wins | Alternative wins | Gains / losses | Paired change, 95% CI | Lillie / Perrin / Arezu before → alternative |
| --- | --- | --- | --- | --- | --- |
| 1b | 74/108 (68.5%) | 78/108 (72.2%) | 9 / 5 | 3.7 pp (-2.8 to 10.2) | 191 / 45 / 55 → 156 / 90 / 73 |
| 2 | 75/108 (69.4%) | 75/108 (69.4%) | 4 / 4 | 0.0 pp (-7.6 to 7.6) | 200 / 54 / 62 → 178 / 82 / 80 |

Under Stage 2 the alternative gained two games against Psy Zoo and one against Iono, but lost three against Djin. **Keep the current priority for review.** More searches alone did not raise overall wins. A future comparison should distinguish an evolution playable now from a redundant search. The 95% intervals here average three styles within each of 36 matchup-and-seed groups, using a paired t interval with 35 degrees of freedom.

## Casual and the shared draw changes

Hold the opposing policy fixed at Stage 1b. Only Casual's draw evaluation changes. **Raw** uses pre-live hand size. **Live** uses Stage 1 live-card scoring. **Shared** adds 1b's reserve penalty and ordering before a reset. Quota and Hisui rules stay enabled. The last step measures reserve and ordering together. “Resets” counts Casual plays of Iono, Judge, Shauna, Lillie's Determination, Youngster and Drasna.

| Casual vs | Casual logic | Casual wins | Draws | Resets | Turns | Change vs raw, paired 95% CI |
| --- | --- | --- | --- | --- | --- | --- |
| competitor | raw | 128/300 (42.7%) | 1 | 348 | 17.86 | — |
| competitor | live | 136/300 (45.3%) | 1 | 514 | 18.06 | 2.7 pp (-1.8 to 7.1) |
| competitor | shared | 139/300 (46.3%) | 1 | 500 | 17.64 | 3.7 pp (-1.6 to 8.9) |
| master | raw | 125/300 (41.7%) | 1 | 357 | 18.00 | — |
| master | live | 121/300 (40.3%) | 1 | 530 | 18.21 | -1.3 pp (-6.0 to 3.3) |
| master | shared | 128/300 (42.7%) | 1 | 506 | 17.60 | 1.0 pp (-4.1 to 6.1) |

Live scoring added eight wins against Competitor but lost four against Master. Adding the reserve and ordering step recovered three and seven games respectively. Combined gains over raw were **11 and 3 wins**. The intervals include zero. These changes clearly affected how often Casual replaced its hand. They do not establish that sharing the improvements erased the difficulty gap.

### Stage 2 mirrors

| First tier vs second | 1b wins | 1b 95% CI | Stage 2 wins | Stage 2 95% CI | Draws before / after | Turns before / after |
| --- | --- | --- | --- | --- | --- | --- |
| master vs competitor | 151/300 (50.3%) | 47.0% to 53.7% | 156/300 (52.0%) | 47.5% to 56.5% | 2 / 0 | 17.33 / 18.75 |
| competitor vs casual | 160/300 (53.3%) | 49.3% to 57.4% | 154/300 (51.3%) | 47.1% to 55.6% | 1 / 0 | 17.64 / 19.21 |
| master vs casual | 171/300 (57.0%) | 52.3% to 61.7% | 150/300 (50.0%) | 45.4% to 54.6% | 1 / 0 | 17.60 / 19.02 |

Each tier pair uses five same-deck mirrors × ten seeds × three styles × both seat assignments. Opening setup stays fixed at Master for both seats, then each turn uses the assigned tier. Draws are included in the denominator and credited to neither side. Approximate 95% intervals use 50 deck-and-seed means, each covering all six games across styles and seats, with a t multiplier of 2.010. Paired changes use the same groups. All 900 re-run 1b controls matched the earlier winners and turn counts. Here **both** players change from 1b to Stage 2. This comparison cannot identify one rule as the cause of the smaller gap.

**Tier proposal for review only.** Keep legal evolution, visible Bench protection, avoiding clearly dead targets and a simple count of immediately usable cards on every tier. Test the one-to-two-turn fetchability estimate, resource reserve and setup-before-reset ordering only on Competitor and Master. Casual could use the first reasonable candidate without lookahead. Keep guaranteed-prize preservation on Master. No random mistakes or new tier gates were added.

**Stage 3 is pending approval.** The requested profile would apply only to the new planner. Master gets up to four steps and an opponent reply check, Competitor two steps and Casual none. Preserve the other tier checks. Reserve fresh seeds for at least 300 seat-swapped mirrors per tier pair. Require both adjacent lower 95% bounds to exceed 55% and report average and worst planner time per decision. This stage has no new planner time to report.

## Top 20 drawn but unused

Union of the two top 20 lists, sorted by the earlier ranking then new entrants. The existing [summary](../scripts/yami-summary.cjs) tracks a distinct card ID once per seat per game, including opening cards and tracked arrivals. A play or entry into play counts as use. A high rate alone does not prove that a play was worthwhile.

| Card and print | 1b rank | 1b unused | 2 rank | 2 unused |
| --- | --- | --- | --- | --- |
| Energy Switch M5 103 ja | 1 | 196/216 (90.7%) | 1 | 222/237 (93.7%) |
| Mega Dragonite ex ASC 152 en | 2 | 26/29 (89.7%) | 9 | 26/35 (74.3%) |
| Jacinthe M3 108 ja | 3 | 37/42 (88.1%) | 6 | 36/43 (83.7%) |
| Hatterene V S12A 65 ja | 4 | 21/24 (87.5%) | 3 | 34/39 (87.2%) |
| Rare Candy MEG 125 en | 5 | 77/93 (82.8%) | 4 | 81/95 (85.3%) |
| Energy Switch MEG 115 en | 6 | 55/67 (82.1%) | 2 | 66/74 (89.2%) |
| Super Rod SVG 32 ja | 7 | 25/32 (78.1%) | 8 | 30/38 (78.9%) |
| Switch MEG 130 en | 8 | 37/51 (72.5%) | 16 | 40/64 (62.5%) |
| Perrin SV5A 92 ja | 9 | 109/151 (72.2%) | 14 | 94/147 (63.9%) |
| Brave Bangle MP 74 ja | 10 | 40/56 (71.4%) | 5 | 60/71 (84.5%) |
| Lucky Ice Pop EVS 150 en | 11 | 52/73 (71.2%) | 7 | 62/77 (80.5%) |
| Switch M6A 103 ja | 12 | 367/535 (68.6%) | 11 | 384/569 (67.5%) |
| Pokemon Catcher M6 98 ja | 13 | 147/216 (68.1%) | 17 | 143/231 (61.9%) |
| Dragonite SIT 131 en | 14 | 16/24 (66.7%) | 10 | 19/28 (67.9%) |
| Arezu S10A 86 ja | 15 | 90/143 (62.9%) | 15 | 92/146 (63.0%) |
| Dragonite ex OBF 159 en | 16 | 15/24 (62.5%) | 54 | 5/17 (29.4%) |
| Ancient Cemetery S6K 68 ja | 17 | 90/148 (60.8%) | 19 | 96/163 (58.9%) |
| Super Rod SV2P 66 ja | 18 | 23/39 (59.0%) | 24 | 23/45 (51.1%) |
| Energy Retrieval M4 104 ja | 19 | 21/36 (58.3%) | 29 | 14/31 (45.2%) |
| Shauna S7R 77 ja | 20 | 48/83 (57.8%) | 25 | 41/82 (50.0%) |
| Superior Energy Retrieval SVJP 10 ja | 23 | 33/59 (55.9%) | 12 | 34/53 (64.2%) |
| Dragonite MEW 149 en | 29 | 12/24 (50.0%) | 13 | 16/25 (64.0%) |
| Zisu S10D 79 ja | 25 | 65/122 (53.3%) | 18 | 79/131 (60.3%) |
| Iono PAF 80 en | 34 | 19/41 (46.3%) | 20 | 21/39 (53.8%) |

## Early returns and tier scope

This inventory covers every action-return site in [the Stage 1b chooser](https://github.com/ElTomiHub/tomtom-tcg-playmat/blob/bbb0c54c072558cad83f23c4eabdf641190481cd/index.html#L20354-L20770) and the dispatcher gates before and after selection. Rows group adjacent sites with the same scope. A helper returning an ineligible candidate or a number to a sort callback does not end the decision. “All” means Casual, Competitor and Master can reach the site when its style, deck and board conditions hold. The [existing difficulty inventory](yami-difficulty.md) describes the differences within those helpers. Line numbers below refer to the immutable 1b file. The new [Stage 2 checks](https://github.com/ElTomiHub/tomtom-tcg-playmat/blob/0efdcfbcfab7400fe94bb1419a2937c0a6278667/index.html#L20380-L20565) run immediately after constructing the existing prize action.

| Stage 1b lines | Returned action or guard | Eligible tiers and behavior |
| --- | --- | --- |
| 20356 | No Active, end turn | All. No legal normal setup in that state. |
| New, before 20359 | Bench safety | All. Test for a backup before other priorities. Preserve known match-winning prize actions. |
| New, before 20359 | Setup while retaining an existing prize action | Master only. Applies to guaranteed attacks and non-attack steps, including the earlier Aggro route. |
| 20359 | Guaranteed KO attack | Master only. Can end the turn before setup. The new check addresses the recorded case. |
| 20362 | Recover Grant | All, when affordable. Re-evaluate after resolution. |
| 20366, 20377, 20381, 20386, 20390 | Skeledirge, Djin, stage-two profiles, Ethan and Chien-Pao setup or Rare Candy | All in their profiles. A setup action consumes a resource and returns to the chooser. No generic rewrite of these priorities. |
| 20395, 20398 | Discard opening Doll or replace Stadium | All, subject to profile and timing. Stadium replacement respects a flagged match win. |
| 20399 | Aggro prize action | Competitor and Master, plus Casual's limited Skeledirge evaluation. Can pre-empt setup even when the hand contains a Supporter. |
| 20408 | Aggro immediate KO | Casual only, Iono, Peter, Gen and Djin. Keeps the first qualifying KO after safety. |
| 20412 | Non-attack prize step | Master only. An attachment, evolution or similar action returns to the chooser. Preserve its resources and target. |
| 20421 | Aggro Energy to enable an attack | All. Can commit the attachment before evolution. |
| 20426, 20429 | Gen I Buzzap, early Gen II Rare Candy | Buzzap on all tiers. The early Gen II attack-gain test requires Competitor or Master. |
| 20437 | Peter's early Evolutionary Guidance | All for non-Aggro without a prize action. |
| 20453, 20483 | Evolve, bench | All. Bellibolt ex now clears the immediate-attack filter when legal. The emergency Bench path occurs earlier. |
| 20486 | Deferred non-attack prize step | Normally Competitor. Master already returns above. Casual bypasses general prize planning, except the narrow Skeledirge check. |
| 20494, 20498 | Discard attachment, counter movement, top-card selection, Luna Cycle, search, draw or opening Ditto | All despite the variable name `masterDeckAbility`. Casual looks at the top only below four cards in hand. |
| 20501, 20505, 20513, 20517, 20519 | Chien-Pao, Water and Grass setup, last Grass attachment, dance and transfer | All with deck or ability prerequisites. |
| 20521, 20524, 20526, 20531 | Electrical Streamer, Flash Draw, Rumbling Engine and Refinement | All. Flash Draw requires three cards gained on Casual and two on higher tiers. Casual bypasses part of Future's discard protection. |
| 20534, 20537, 20539, 20542, 20548 | Ethan and other Fire songs, Trainer lookup, Guidance, extra draw | All, conditional on abilities and conflict with existing prize actions. |
| 20554, 20558 | Peter and generic Sky Transport | All. Peter's generic route is suppressed with a damaging attack. Unchanged. |
| 20561, 20565 | Stadium play and activation | All, subject to profile and effect. |
| 20576, 20594 | Control attachment, then general Supporter ranking or setup before a reset | All. A Supporter spends the slot. A prior setup step re-ranks on the next decision. |
| 20602, 20609, 20614, 20618, 20622, 20625 | Tools and Technical Machine plays | All with appropriate target, era and deck restrictions. |
| 20629, 20634 | Future pivot and Control Catcher | Competitor and Master. Both helpers reject Casual. Catcher also requires Control and an eligible target. |
| 20637, 20646 | Later Peter or Gen II Rare Candy, Chien-Pao Switch | All. Separate from the early Candy test. |
| 20728, 20731 | First eligible Item, then ranked attachment | All. Gen denial and Peter's healing checks differ by tier. Master considers stacked damage boosts. Item predicate returns only affect eligibility. |
| 20735, 20739, 20745 | Djin or Skeledirge pivot, then generic retreat | All with profile exclusions. Casual can accept paid defensive retreats without the higher-tier survival check. |
| 20747 | Deferred prize attack | Competitor and Master, plus Casual's limited Skeledirge case. Ends the turn. |
| 20755, 20758 | Decline a poor attack or use the ranked attack | All with deck-specific vetoes. Higher tiers optimize selected discard costs, Peter does so on Master. Both paths can end the turn. |
| 20766, 20769 | Low-HP retreat or final pass | All. No new multi-step search in this fallback. |
| 20895–20901 | Dialog, pause, invalid turn, pending promotion/checkup, coin presentation, finish offer, 24-action cap | All. These pause, finish or bound the dispatcher before the chooser. The cap remains in force. |
| 20905, 20909, 20916 | Grant recovery, explicit end or attack execution | All. Grant schedules another decision. End and attack hand control to the engine. |

**What remains.** Aggro and Casual instant KOs can still end setup early. Existing specialist choices can consume a once-per-turn resource. No new global delay was added to these rules. A protected setup check only verifies the existing planned step or guaranteed attack against the projected change. Later randomness, further choices and opponent responses are outside its scope.

## Recording metadata and build identity

New match archives and downloaded JSON keep schema version 1 and the existing top-level `yamiDifficulty` and `yamiStyle` when present. The new fields for a Casual Aggro match look like this.

```json
{
  "hubVersion": "v2.0",
  "commitHash": "0efdcfbcfab7400fe94bb1419a2937c0a6278667",
  "aiFlags": {
    "difficulty": "casual",
    "style": "aggro",
    "planner": false
  }
}
```

**The hash identifies the commit that last changed the engine in index.html.** A second commit packages that exact hash in [the static build stamp](../assets/hub-build.js) alongside the report. This avoids a self-referential hash. The flag means the proposed Stage 3 planner, separate from existing prize heuristics. Difficulty and style use the match settings. Missing settings can be null. Existing recordings stay unchanged. If the asset is absent from an incomplete copy, the hash is null.

After future engine commits, run `node scripts/stamp-hub-build.cjs`, commit the generated asset separately, and run `node scripts/stamp-hub-build.cjs --check` in a checkout with engine history. Re-stamp if squashing or rebasing changes the engine commit. This is a static deployment step. It does not query GitHub or require a network connection during a match.

## Verification and reproduction

**303 tests passed.** Of the 21 Stage 2 scenarios, 14 failed on the 1b engine and seven existing protections already passed. The separate Ethan emergency test and archive metadata assertion also failed on the previous engine. [History tests](../tests/match-history.test.cjs) check both the archived record and downloaded JSON, and wait for the existing simulated forfeit animation before checking the reveal. The [Nest Ball test](../tests/nest-ball.test.cjs) loads the additional helpers in its isolated harness.

Every before and after Master game was replayed with diagnostics disabled. Action traces, results and completion matched in all 432 comparisons. The mirror and draw study checked all 3,000 scheduled results for unique jobs and completion, and repeated the 300 seed-1 jobs without instrumentation. No observed transaction rollbacks, illegal selections or forced action caps in the measured Stage 2 Master batch. The matched Supporter experiment also checks seed-1 alternatives with instrumentation off. A second run reproduced the same 216 paired records byte for byte.

Use Node 24 in a clean checkout of this report revision with the ancestors available. Start with empty study output directories. Preserve the 1b engine as a separate input. The study verifies pinned engine blobs. For subsequent code revisions use a clean output path to prevent mixing stored results.

```sh
mkdir -p study stage2
git show 0aa882a:index.html > study/phase2a.html
git show 6183863:index.html > study/stage1.html
git show bbb0c54:index.html > study/stage1b.html
for rev in phase2a stage1 stage1b
do
  mkdir -p "stage2/$rev/tests"
  cp "study/$rev.html" "stage2/$rev/index.html"
  cp -R scripts assets "stage2/$rev/"
  cp -R tests/fixtures "stage2/$rev/tests/"
  cp tests/integration-harness.cjs "stage2/$rev/tests/"
done
node stage2/phase2a/scripts/yami-batch.cjs stage2/control 4 12
node stage2/stage1/scripts/yami-batch.cjs study/old 4 12
node stage2/stage1b/scripts/yami-batch.cjs stage2/before 4 12
node scripts/yami-batch.cjs stage2/final 4 12
node scripts/yami-casual-study.cjs before 4
node scripts/yami-casual-study.cjs after 4
node scripts/yami-stage2-slots.cjs 4
node scripts/yami-stage2-report.cjs
node --test --test-concurrency=4 tests/*.test.cjs
node scripts/stamp-hub-build.cjs --check
```

For a private recording, run `node scripts/yami-replay.cjs recording.json 42,43,57,58 1 DI` with the December 12 file. Use `74,96 1 HD` with December 10 or `117,127,128,139,148 1 ZH` with December 9. The [replay command](../scripts/yami-replay.cjs) inspects one decision per snapshot. The [regression tests](../tests/yami-stage2.test.cjs) also execute the actions and inspect the resulting board. Recordings, private IDs and raw logs are excluded from the branch.
