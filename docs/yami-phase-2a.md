# Yami decision investigation • Phase 2A

12 December 2026 · [Reproduction instructions](yami-playtest.md) · Baseline [81db3f5](https://github.com/ElTomiHub/tomtom-tcg-playmat/commit/81db3f5145706dc1293ab0d30d855bdc96d7d777)

**Turn 15 of 4 Seasons Djin demonstrates a missed attack.** Yami passed with two legal ways to build an attack. Both resolved in copies of the recorded position. The Hisui game shows a separate problem with search thresholds. Neither reported zero-Energy attack violated the engine's card text.

This is a measurement report. No changes to the live app, scoring, strategies, printed text, database or battle engine. Phase 2B awaits review.

## Ranked findings

| Rank | Finding | Evidence and confidence |
| --- | --- | --- |
| 1 | Multiple actions are needed to restore an attack when Incarnate Union breaks. | Confirmed on turn 15. The dispatcher passed. Two independent engine replays produced 70 or 100 damage. |
| 2 | The Hisui search threshold excludes useful Basics. | Strong evidence. Ultra Ball requires a target rated at least 100. On an empty Bench, Control rates Zorua 94 and Qwilfish 80. In the batch, 710 of 712 gated Hisui Ultra Ball observations failed the search threshold. A copy can appear more than once per turn. |
| 3 | Search selection fills a quota even when the remaining targets have negative value. | Reproduced with Arezu and two Overqwil rated −5. The Incense choices also favor evolution priorities over readiness on the following turn. |
| 4 | Draw Supporters use hand count, even when cards in hand have little immediate use. | Confirmed for Lillie's Determination. Zisu has a separate legal draw constraint. The win impact of reshuffling a large hand is unknown. |
| 5 | Early returns and style rules make some choices invisible to later evaluation. | Confirmed. They often preserve a knockout or avoid wasting a resource. Skipping a legal option alone does not establish a misplay. |

## How to read the evidence

The two supplied games were both **Master, Control**. Step numbers are zero-based positions in the JSON steps array, not the recording sequence IDs. Each snapshot precedes the decision. The original recordings stay private. Only summarized positions and results are included here.

The replay loads visible prints, hand, Bench, damage, conditions, tools, attached Energy, discards, Stadium, turn flags and pile counts. It models unseen slots with a seeded shuffle, reserving identifiable prizes when a later prize-only change reveals them. At step 107, for example, Arcanine enters hand with the prize for Kadabra. If that copy is incorrectly placed in the deck at step 89, it can score 117 and reverse the Ultra Ball decision. This explains why hidden information matters. Later evidence constrains the reconstructed state only. The AI receives no future log.

Across **37 selected decision snapshots**, the seed 1 choice matched the next recorded action by card, attack or end turn. This does not verify every target, exact internal ID, deck order, transient modifier or historical random choice. A second hidden-card seed also produced the same named actions at steps 62, 89, 117, 128, 139 and 148. See the [decision ledger](#replay-decision-ledger).

## Case 1 • Psy Zoo vs Hisui Legends, December 9

### Ultra Ball and the empty Bench

Ultra Ball first appears in Yami's hand at step 49. No use was recorded. The ledger covers every subsequent Yami decision identified in this game. At 127 Yami had 15 cards, two Ultra Ball, no Basic in hand, an empty Bench and Hisuian Arcanine with 20 damage and no Energy. Boss's Command scored 30, moved Flutter Mane Active and consumed the Supporter allowance. At 128 Ultra Ball remained legal. The stage-two profile named `free_hisui` imposes two additional requirements at index.html lines 20549–50.

- Two other cards must each have a keep score below 13. The replay found 13 such cards.
- A Pokémon in the deck must have a search score of at least 100. The highest modeled score was 94. Even the strongest ordinary Basic in this Control position falls short. Great Ball actually found Zorua on turn 21, corroborating the availability of a Basic.

The result was **GATED**, followed by Proud Fangs for 30. This is a credible missed setup. The same gate and earlier priority returns explain the absence of Ultra Ball across the replay. Yami did play this print 102 times in the modeled Hisui batch. The effect can execute.

Gapejaw Bog scored 0 at 128. There was no Basic in hand and the opponent had at least four Benched Pokémon. After Great Ball brought Zorua into hand on turn 21, Bog's value rose to 6. Yami then replaced Ancient Cemetery and benched Zorua, triggering 20 damage on entry. Holding Bog initially is consistent with the rule at lines 20168–70.

### Four Overqwil searches without Qwilfish in play

| Before → after | Search | Reconstructed selection |
| --- | --- | --- |
| 62 → 63, turn 9 | Evolution Incense | Overqwil 73 beat Zoroark 63. Zorua had just entered play. It was too early for the immediate evolution bonus. |
| 89 → 90, turn 13 | Evolution Incense | Overqwil 73 beat Zoroark 45. Perrin had returned the earlier Overqwil at step 77. |
| 117 → 118, turn 17 | Arezu | Two Overqwil were taken together, both rated −5 because a copy was already in hand. Arezu itself scored 24 for two eligible targets. |

That is **four copies fetched in three searches**. The Control priority list and duplicate adjustment are at lines 17485–17501 and 17595–17601. The selector at 17615–21 takes the highest remaining candidate until it reaches the count or exhausts candidates, even below zero. Evolution Incense can only find evolutions. It cannot fetch the missing Qwilfish. Taking a speculative evolution is legal, but filling the hand with duplicates had no immediate board benefit.

## Case 2 • Hisui Legends vs 4 Seasons Djin, December 10

| Turn and step | Recorded play | Diagnosis |
| --- | --- | --- |
| 11 · 74 | Tornadus attacked immediately, knocked out Arcanine and took a prize. | **OUTRANKED** by the Master guaranteed knockout rule at 20223. Crispin, Professor's Research and Shauna were legal. Diagnostic estimates were 112, 36 and 12. Yami returned before the Supporter ranking ran. A guaranteed prize is defensible. Playing Crispin first remained possible. |
| 13 · 84–87 | Crispin, Pokégear, attachment to Enamorus, pass. | Boss's Command brought up Thundurus at 82. It was knocked out at 83. All three copies were in the discard. Corkscrew Dive required three Colorless again and Tornadus had zero. Enamorus had two Psychic but needed two more Energy. A Switch alone would not enable an attack. |
| 15 · 95–96 | Crispin attached Lightning to Tornadus. Yami then passed. | **Confirmed miss.** One Energy on Tornadus, two on Enamorus and one on Landorus. No regular attachment had been used. A single Switch still gave no attack. The combined lines below worked. |

At 96 the two ordinary attachment estimates were both −1 against the positive placement requirement. No eligible transfer entered the prize planner. The generic Item path excludes Energy Switch and Djinn Switch at 20516 and 20521. The Djinn pivot test at 18992–19010 requires a score gain above 29 in Control. The immediate attack scores for all three Pokémon were zero. The decision log therefore shows **SCORED_LOW**, **NOT_GENERATED** and **GATED** for different pieces of the same missed sequence.

### Turn 15 counterfactuals tested with the engine

These were tested independently after Crispin, before the pass. They use visible cards and actual attachment, Item, switch and attack handlers. The helper does not change the chooser.

| Line | Sequence | Observed result |
| --- | --- | --- |
| Stay with Tornadus | Attach Fighting from hand to Tornadus. Use Energy Switch to move Fighting from Landorus to Tornadus. | Corkscrew Dive dealt **70** to Arcanine and drew one card. |
| Promote Enamorus | Attach Fighting to Enamorus. Move Lightning from Tornadus to Enamorus with Energy Switch. Play Switch. | Rising Heart dealt **100** to Arcanine. |

Neither line knocked out the 130 HP Arcanine. This establishes a missed attack opportunity. It does not establish which line was optimal or whether the outcome of the match would change.

## Case 3 • Hisui draw Supporters on turns 21 and 23

At 139 and 148 Yami held 12 cards before attacking. Lillie's Determination would shuffle 11 other cards away and draw six. Its score was **(6 − 11) × 12 = −60** both times. At 135 it had scored −96. The rule at 19656 uses raw hand size. There is no adjustment for stranded evolutions or redundant Items. A reshuffle could have helped, though it would reduce hand count.

Zisu was **ILLEGAL** under the engine check at 6270–71. After playing it, Yami would still have at least the opponent's hand size plus one. It would not draw. Arezu was absent on turn 21. At 147–148 it scored **0** because the reconstruction had no eligible evolutions left in the deck. Passes on Zisu and Arezu have concrete explanations. Lillie's is the relevant hand-quality case.

## Case 4 • Zero-Energy rules check

- [Hisuian Arcanine SV5a 042](https://www.pokemon-card.com/card-search/details.php/card/45618) has an empty cost for Proud Fangs. At 128 there was no damaged Benched Pokémon. The recorded 30 is correct.
- [Tornadus M6 059](https://www.pokemon-card.com/card-search/details.php/card/50397/regu/all) has three Colorless in its printed cost. Incarnate Union removes those costs when Tornadus, Thundurus, Landorus and Enamorus are all in play. All four were present at step 33, so 70 damage with no attached Energy was legal. At 87 and 96 the same engine returned a three-Energy cost. [Enamorus M6 083](https://www.pokemon-card.com/card-search/details.php/card/50524) likewise needed two Psychic plus two Colorless once the group broke up. See attackCostForPokemon at 12446–58 and canPayAttack at 16079.

## Three Phase 1 leads

The original three Competitor Balanced games give a different picture from Master across three styles. Counts below take the last legal observation per unused physical card or ability source per turn. One copy can recur on later turns. A selection is counted separately by decision.

| Action | Phase 1 reasons, seeds 1–3 | Master reasons, 216 games | Master selections |
| --- | --- | --- | ---: |
| Energy Switch | **NO_RULE 26**, GATED 19, OUTRANKED 4 | **OUTRANKED 313**, NO_RULE 288, NOT_GENERATED 96 | 18 |
| Pokémon Catcher | **GATED 30**, OUTRANKED 6 | **OUTRANKED 457**, GATED 372, NOT_GENERATED 142 | 178 |
| Sky Transport | **NO_RULE 2** | **NO_RULE 21**, OUTRANKED 11 | 21 |

Energy Switch is limited to prize-line transfers for the relevant profiles. Peter requires Master there. A simulated transfer can fail to win a line and the generic Item fallback is excluded. Catcher's specialized selector requires non-Casual Control and a target for a knockout or to strand an unpowered Pokémon with high retreat cost. Sky Transport requires a meaningful switch advantage or a defensive condition. A code records the branch reached, not the strategic quality of the hold.

### Nine board examples from the Master runs

Keys are profile pair, seed, style, turn and decision within turn. HP is remaining HP. H = Hisui proxy, D = 4 Seasons Djin, I = Iono Fan, P = Peter Dragonite, Z = Rafa Psy Zoo. The first letter is the harness human seat, also piloted by Yami.

| Action | Key | Board and assessment |
| --- | --- | --- |
| Energy Switch | HD 1 Control T9.1 | Landorus at 10 HP with one Energy and the full quartet faced Zorua at 60 HP. OUTRANKED by a guaranteed knockout. Taking the prize was defensible. |
| Energy Switch | DI 1 Aggro T11.4 | Kilowattrel at 50 HP held the only Lightning. Two Voltorb were unpowered. Two transfers were tried and no winning line emerged. NO_RULE. Moving the Energy would leave Mach Bolt further away. |
| Energy Switch | ID 2 Aggro T21.1 | Landorus and Tornadus had zero Energy. Enamorus had one Psychic. No Thundurus. NOT_GENERATED. Moving Psychic could not meet Landorus's Fighting requirement. |
| Pokémon Catcher | HD 1 Aggro T17.2 | Thundurus at 70 HP with one Energy and all four in play faced Qwilfish at 80 HP. OUTRANKED. A guaranteed knockout made the coin flip unnecessary. |
| Pokémon Catcher | IP 1 Aggro T6.3 | Bellibolt ex at 190 HP with three Lightning faced Drampa at 170 HP. GATED by style. Thunderous Bolt still needed a fourth Energy. No immediate knockout was lost. |
| Pokémon Catcher | HD 1 Control T15.4 | Tornadus could hit for 70. Opposing Overqwil had 130 HP and the Bench had Overqwil at 130 and Qwilfish at 80. NOT_GENERATED. Neither target gave a knockout. |
| Sky Transport | IP 1 Control T11.6 | Mega Dragonite ex at 370 HP had no Energy. Dratini, Dragonite, another Dratini and Drampa all scored zero. Retreat was free. NO_RULE. No immediate improvement. |
| Sky Transport | IP 1 Control T23.1 | Dragonite ex at 210 HP faced Voltorb at 70 HP. Active attack score 1070, best Bench score 0. OUTRANKED by a knockout. Correct hold. |
| Sky Transport | ZP 6 Aggro T8.2 | Mega Dragonite ex at 310 HP had Water and Lightning, missing another Lightning. Drampa had none. Both attack scores were zero. NO_RULE. Switching would not unlock an attack. |

## Reproducibility and limits

- **216 completed games, 3,330 turns, 13,227 decisions** at Master. Six pairs × twelve seeds × three styles, 72 games per style. Seats reverse on even seeds. Every game was repeated without the observer. All 216 action traces and winners matched. The original 390-decision parity check also passed. The batch caches only primitive string normalizations on both paths. A separate test compares an uncached baseline against an instrumented, cached match.
- The Phase 1 attack and attachment comparison had a same-scale alternative at 1,855 decisions (14.0%). Supporter scores are captured separately. Estimates marked ~ are diagnostic re-evaluations. Different scales cannot be compared. A winning score of zero can mean the strict positive acceptance floor. There is no universal action score.
- Fixtures use public starter lists for Psy Zoo and Djin, the English integration fixture for Iono and Peter, and a reconstructed Hisui list. Across the two recordings 56 Hisui slots could be accounted for by maximum simultaneously visible counts. The extra slots modeled are two Ultra Ball, one Bog and one Reversal Energy. This can inflate Ultra Ball exposure. The public Djin fixture lacks the recorded Crispin. Snapshot replay restores visible copies and flags the discrepancy. These are scenario measurements, not estimates of win rates for private lists.
- The integration harness scripts setup, promotions and some forced choices. The browser is not involved. Each decision includes hand copies, available or blocked board abilities, attack entries and Stadium use. Prize-line simulations are not separate player decisions. Discard-only options or retreat are not hand copies. The UI reminder hid Electric Generator in 14 selections that the engine accepted for zero attachments. The final batch uses the engine check for Trainer legality.
- Codes combine observed return sites, filter hits and reason inference. ILLEGAL means no legal action at that moment, including passive abilities. NOT_GENERATED means no eligible candidate was built at the observed filter. NO_RULE means no selection predicate succeeded. GATED names a strategy, style or difficulty filter. SCORED_LOW records a lower score or a failed cutoff. OUTRANKED records the earlier winning return when no more specific failure was observed. It cannot establish that a later rule would have fired. SELECTED records an action taken. RESOLUTION_FAILED detects rollback or an attempted hand play with neither change nor log. No such failures were detected. Incorrect but committed effects may escape this check.
- The tables below count decision observations, not turns. The top 20 count distinct **physical copies per game** in the opening hand or marked drawn by the engine, including opening placements. Repeated draws of the same copy count once. A play means opening placement, a selected card leaving hand, or a card entering play from hand. Discards alone do not count. The dominant reason is the most frequent hand observation for unused drawn copies, including illegal moments. Rare prints have smaller samples. The JSON summary also contains the full deck-by-print breakdown.

## Decision counts by deck

| Print or deck | ILLEGAL | NOT_GENERATED | NO_RULE | GATED | SCORED_LOW | OUTRANKED | RESOLUTION_FAILED | SELECTED |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 4 Seasons Djin | 8907 | 154 | 704 | 259 | 782 | 4738 | 0 | 1296 |
| Hisui Legends (proxy) | 17744 | 0 | 852 | 712 | 1056 | 9620 | 0 | 3682 |
| Iono Fan | 13195 | 87 | 994 | 201 | 605 | 9680 | 0 | 3344 |
| Peter Dragonite | 7350 | 60 | 972 | 96 | 429 | 5765 | 0 | 1765 |
| Rafa Psy Zoo | 10793 | 118 | 1301 | 1197 | 376 | 7786 | 0 | 1902 |

## Top 20 drawn but unused prints

| Print | Drawn | Unused | Rate | Leading reason |
| --- | ---: | ---: | ---: | --- |
| Energy Switch M5 103 ja | 69 | 66 | 95.7% | OUTRANKED |
| Energy Switch MEG 115 en | 265 | 250 | 94.3% | OUTRANKED |
| Hatterene V S12A 65 ja | 36 | 33 | 91.7% | NO_RULE |
| Super Rod SVG 32 ja | 30 | 26 | 86.7% | ILLEGAL |
| Judge SV4A 342 ja | 56 | 47 | 83.9% | ILLEGAL |
| Jacinthe M3 108 ja | 49 | 41 | 83.7% | ILLEGAL |
| Brave Bangle MP 74 ja | 69 | 56 | 81.2% | OUTRANKED |
| Iono SV2D 96 ja | 35 | 28 | 80.0% | ILLEGAL |
| Dragonite SIT 131 en | 29 | 22 | 75.9% | ILLEGAL |
| Rare Candy MEG 125 en | 89 | 67 | 75.3% | ILLEGAL |
| Energy Retrieval M4 104 ja | 37 | 27 | 73.0% | ILLEGAL |
| Mega Dragonite ex ASC 152 en | 36 | 26 | 72.2% | ILLEGAL |
| Switch MEG 130 en | 167 | 116 | 69.5% | OUTRANKED |
| Shauna S7R 77 ja | 78 | 52 | 66.7% | ILLEGAL |
| Pokemon Catcher M6 98 ja | 220 | 145 | 65.9% | OUTRANKED |
| Pokémon Catcher POR 82 en | 266 | 175 | 65.8% | OUTRANKED |
| Dragonite ex OBF 159 en | 21 | 13 | 61.9% | ILLEGAL |
| Ancient Cemetery S6K 68 ja | 154 | 92 | 59.7% | ILLEGAL |
| Switch M6A 103 ja | 414 | 246 | 59.4% | OUTRANKED |
| Lucky Ice Pop EVS 150 en | 78 | 46 | 59.0% | OUTRANKED |

## Decision counts by print and action

| Print or deck | ILLEGAL | NOT_GENERATED | NO_RULE | GATED | SCORED_LOW | OUTRANKED | RESOLUTION_FAILED | SELECTED |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Abra SV4A 253 ja | 20 | 0 | 26 | 0 | 0 | 79 | 0 | 102 |
| Abra SV4A 253 ja / Psyshot | 80 | 0 | 0 | 0 | 0 | 122 | 0 | 28 |
| Alakazam ex SV2A 203 ja | 746 | 0 | 14 | 0 | 0 | 38 | 0 | 62 |
| Alakazam ex SV2A 203 ja / Dimensional Hand | 111 | 0 | 0 | 0 | 12 | 305 | 0 | 91 |
| Alakazam ex SV2A 203 ja / Mind Jack | 21 | 0 | 0 | 0 | 7 | 100 | 0 | 125 |
| Ancient Cemetery S6K 68 ja | 441 | 0 | 313 | 0 | 0 | 306 | 0 | 63 |
| Ancient Cemetery S6K 68 ja / Stadium | 1727 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Arezu S10A 86 ja | 644 | 0 | 0 | 0 | 130 | 161 | 0 | 75 |
| Boss's Command S2 106 ja | 774 | 0 | 0 | 0 | 242 | 283 | 0 | 95 |
| Brave Bangle MP 74 ja | 1 | 0 | 68 | 0 | 0 | 357 | 0 | 14 |
| Bravery Charm PAL 173 en | 6 | 0 | 0 | 0 | 0 | 120 | 0 | 50 |
| Canari ASC 185 en | 308 | 0 | 0 | 0 | 28 | 202 | 0 | 75 |
| Charm of Courage SVK 27 ja | 0 | 0 | 0 | 0 | 0 | 78 | 0 | 40 |
| Clavell PAL 177 en | 296 | 0 | 0 | 0 | 34 | 254 | 0 | 48 |
| Dawn M2 115 ja | 106 | 0 | 0 | 0 | 10 | 45 | 0 | 34 |
| Deduction Kit MC 645 ja | 0 | 0 | 0 | 0 | 0 | 49 | 0 | 25 |
| Double Dragon Energy ROS 97 en | 22 | 0 | 0 | 0 | 5 | 49 | 0 | 22 |
| Dragonair ASC 151 en | 508 | 0 | 55 | 0 | 0 | 61 | 0 | 105 |
| Dragonair ASC 151 en / Evolutionary Guidance | 468 | 0 | 7 | 0 | 0 | 109 | 0 | 77 |
| Dragonair ASC 151 en / Tail Snap | 52 | 0 | 0 | 0 | 0 | 60 | 0 | 30 |
| Dragonite ex OBF 159 en | 261 | 0 | 0 | 0 | 0 | 33 | 0 | 26 |
| Dragonite ex OBF 159 en / Mighty Meteor | 204 | 0 | 0 | 0 | 0 | 61 | 0 | 67 |
| Dragonite ex OBF 159 en / Wing Attack | 131 | 0 | 0 | 0 | 5 | 121 | 0 | 75 |
| Dragonite MEW 149 en | 368 | 0 | 0 | 0 | 0 | 31 | 0 | 33 |
| Dragonite MEW 149 en / Dragon Pulse | 43 | 0 | 0 | 0 | 0 | 37 | 0 | 70 |
| Dragonite MEW 149 en / Jet Cruise | 327 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Dragonite SIT 131 en | 425 | 0 | 2 | 0 | 0 | 58 | 0 | 11 |
| Dragonite SIT 131 en / Dragon Claw | 50 | 0 | 0 | 0 | 2 | 47 | 0 | 2 |
| Dragonite SIT 131 en / Energy Hurricane | 58 | 0 | 0 | 0 | 0 | 29 | 0 | 14 |
| Drampa OBF 161 en | 0 | 0 | 66 | 0 | 0 | 66 | 0 | 39 |
| Drampa OBF 161 en / Outrage | 253 | 0 | 0 | 0 | 0 | 28 | 0 | 18 |
| Drasna SSP 173 en | 169 | 0 | 0 | 0 | 73 | 146 | 0 | 40 |
| Dratini OBF 157 en | 0 | 0 | 10 | 0 | 0 | 46 | 0 | 64 |
| Dratini OBF 157 en / Tail Snap | 177 | 0 | 0 | 0 | 0 | 323 | 0 | 85 |
| Electric Generator PAF 79 en | 0 | 0 | 0 | 0 | 0 | 375 | 0 | 99 |
| Enamorus M6 83 ja | 0 | 0 | 153 | 0 | 0 | 155 | 0 | 38 |
| Enamorus M6 83 ja / Incarnate Union | 1334 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Enamorus M6 83 ja / Rising Heart | 218 | 0 | 0 | 0 | 0 | 24 | 0 | 22 |
| Energy Retrieval M4 104 ja | 188 | 0 | 18 | 0 | 0 | 48 | 0 | 10 |
| Energy Search POR 72 en | 0 | 0 | 0 | 0 | 0 | 403 | 0 | 124 |
| Energy Switch M5 103 ja | 135 | 124 | 43 | 0 | 0 | 240 | 0 | 3 |
| Energy Switch MEG 115 en | 735 | 18 | 475 | 0 | 0 | 861 | 0 | 15 |
| Evolution Incense SGG 10 ja | 0 | 0 | 0 | 0 | 0 | 545 | 0 | 259 |
| Exp. Share SVI 174 en | 1 | 0 | 0 | 0 | 0 | 79 | 0 | 34 |
| Fighting Energy MEE 14 en | 59 | 0 | 0 | 0 | 54 | 248 | 0 | 70 |
| Flutter Mane SV5K 76 ja | 26 | 0 | 86 | 0 | 0 | 100 | 0 | 53 |
| Flutter Mane SV5K 76 ja / Fluttering of the Night | 1424 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Flutter Mane SV5K 76 ja / Strike and Throw | 314 | 0 | 0 | 0 | 0 | 0 | 0 | 1 |
| Fog Crystal SPD 9 ja | 0 | 0 | 291 | 0 | 0 | 467 | 0 | 90 |
| Gapejaw Bog S12 125 ja | 1101 | 0 | 58 | 0 | 0 | 50 | 0 | 171 |
| Gapejaw Bog S12 125 ja / Stadium | 3917 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Giratina M6 31 ja | 14 | 0 | 78 | 0 | 0 | 91 | 0 | 12 |
| Giratina M6 31 ja / Chaos Crawler | 87 | 0 | 0 | 0 | 0 | 0 | 0 | 7 |
| Gloria S8B 276 ja | 200 | 0 | 0 | 0 | 114 | 184 | 0 | 49 |
| Great Ball PAL 183 en | 0 | 0 | 0 | 0 | 0 | 405 | 0 | 139 |
| Great Ball WCS23 18 ja | 0 | 0 | 0 | 0 | 0 | 598 | 0 | 257 |
| Hatterene V S12A 65 ja | 40 | 0 | 265 | 0 | 0 | 193 | 0 | 0 |
| Hatterene V S12A 65 ja / Horoscope | 17 | 0 | 0 | 0 | 0 | 6 | 0 | 0 |
| Hatterene V S12A 65 ja / Teleportation Burst | 23 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Hisuian Arcanine SV5A 42 ja | 1603 | 0 | 0 | 0 | 0 | 69 | 0 | 194 |
| Hisuian Arcanine SV5A 42 ja / Proud Fangs | 0 | 0 | 0 | 0 | 6 | 920 | 0 | 281 |
| Hisuian Arcanine SV5A 42 ja / Searing Flame | 1138 | 0 | 0 | 0 | 7 | 56 | 0 | 6 |
| Hisuian Growlithe S10A 32 ja | 116 | 0 | 33 | 0 | 0 | 77 | 0 | 177 |
| Hisuian Growlithe S10A 32 ja / Singe | 70 | 0 | 0 | 0 | 0 | 238 | 0 | 0 |
| Hisuian Overqwil S9A 48 ja | 1582 | 0 | 0 | 0 | 0 | 72 | 0 | 184 |
| Hisuian Overqwil S9A 48 ja / Quill Sting | 990 | 0 | 0 | 0 | 10 | 32 | 0 | 10 |
| Hisuian Overqwil S9A 48 ja / Sharp Poison | 0 | 0 | 0 | 0 | 10 | 832 | 0 | 200 |
| Hisuian Qwilfish S9A 47 ja | 156 | 0 | 38 | 0 | 0 | 112 | 0 | 157 |
| Hisuian Qwilfish S9A 47 ja / Spiny Rush | 58 | 0 | 0 | 0 | 0 | 315 | 0 | 43 |
| Hisuian Zoroark S10A 30 ja | 1620 | 0 | 0 | 0 | 0 | 91 | 0 | 179 |
| Hisuian Zoroark S10A 30 ja / Call Home | 684 | 0 | 0 | 0 | 2 | 2 | 0 | 0 |
| Hisuian Zoroark S10A 30 ja / Spell of Failure | 0 | 0 | 0 | 0 | 0 | 536 | 0 | 152 |
| Hisuian Zorua S10A 29 ja | 130 | 0 | 49 | 0 | 0 | 134 | 0 | 189 |
| Hisuian Zorua S10A 29 ja / Collect | 17 | 0 | 0 | 0 | 0 | 80 | 0 | 20 |
| Hisuian Zorua S10A 29 ja / Mumble | 117 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Iono PAF 80 en | 93 | 0 | 0 | 0 | 42 | 72 | 0 | 16 |
| Iono PAL 254 en | 596 | 0 | 0 | 0 | 133 | 572 | 0 | 135 |
| Iono SV2D 96 ja | 91 | 0 | 0 | 0 | 40 | 65 | 0 | 7 |
| Iono's Bellibolt ex ASC 279 en | 753 | 0 | 3 | 0 | 0 | 14 | 0 | 107 |
| Iono's Bellibolt ex ASC 279 en / Electric Streamer | 1442 | 0 | 1 | 0 | 0 | 239 | 0 | 621 |
| Iono's Bellibolt ex ASC 279 en / Thunderous Bolt | 908 | 0 | 0 | 0 | 0 | 26 | 0 | 67 |
| Iono's Kilowattrel ASC 72 en | 725 | 0 | 55 | 0 | 0 | 101 | 0 | 96 |
| Iono's Kilowattrel ASC 72 en / Flashing Draw | 1722 | 0 | 57 | 0 | 0 | 127 | 0 | 104 |
| Iono's Kilowattrel ASC 72 en / Mach Bolt | 550 | 0 | 0 | 0 | 0 | 67 | 0 | 25 |
| Iono's Tadbulb ASC 69 en | 0 | 0 | 27 | 0 | 0 | 68 | 0 | 113 |
| Iono's Tadbulb ASC 69 en / Tiny Charge | 344 | 0 | 0 | 0 | 0 | 29 | 0 | 11 |
| Iono's Voltorb JTG 47 en | 7 | 0 | 132 | 0 | 0 | 136 | 0 | 226 |
| Iono's Voltorb JTG 47 en / Voltaic Chain | 924 | 0 | 0 | 0 | 0 | 322 | 0 | 174 |
| Iono's Wattrel ASC 71 en | 0 | 0 | 22 | 0 | 0 | 110 | 0 | 125 |
| Iono's Wattrel ASC 71 en / Quick Attack | 90 | 0 | 0 | 0 | 0 | 226 | 0 | 51 |
| Iscan S10A 85 ja | 508 | 0 | 0 | 0 | 22 | 180 | 0 | 167 |
| Jacinthe M3 108 ja | 360 | 0 | 0 | 0 | 63 | 104 | 0 | 8 |
| Judge SV4A 342 ja | 219 | 0 | 0 | 0 | 99 | 216 | 0 | 12 |
| Judge SVI 176 en | 602 | 0 | 0 | 0 | 238 | 614 | 0 | 79 |
| Kadabra M1S 37 ja | 513 | 0 | 0 | 0 | 0 | 43 | 0 | 100 |
| Kadabra M1S 37 ja / Psycho Draw | 677 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Kadabra M1S 37 ja / Super Psy Bolt | 5 | 0 | 0 | 0 | 0 | 146 | 0 | 39 |
| Lance SIT 159 en | 63 | 0 | 0 | 0 | 0 | 38 | 0 | 25 |
| Landorus M6 40 ja | 0 | 0 | 71 | 0 | 0 | 125 | 0 | 43 |
| Landorus M6 40 ja / Gaia Crush | 198 | 0 | 0 | 0 | 0 | 117 | 0 | 184 |
| Landorus M6 40 ja / Incarnate Union | 1244 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Leftovers SV2A 160 ja | 29 | 0 | 0 | 0 | 0 | 417 | 0 | 253 |
| Levincia JTG 150 en | 291 | 0 | 155 | 0 | 0 | 96 | 0 | 98 |
| Levincia JTG 150 en / Stadium | 1786 | 0 | 0 | 0 | 0 | 233 | 0 | 246 |
| Lightning Energy MEE 12 en | 81 | 0 | 0 | 0 | 49 | 227 | 0 | 61 |
| Lightning Energy MEE 4 en | 421 | 0 | 0 | 0 | 95 | 1086 | 0 | 164 |
| Lightning Energy SVE 12 en | 552 | 0 | 0 | 0 | 7 | 2381 | 0 | 310 |
| Lillie's Determination M1L 86 ja | 2090 | 0 | 0 | 0 | 745 | 867 | 0 | 199 |
| Lucky Ice Pop EVS 150 en | 0 | 0 | 230 | 0 | 0 | 432 | 0 | 71 |
| Luminous Energy SVK 44 ja | 49 | 0 | 0 | 0 | 34 | 133 | 0 | 34 |
| Mega Dragonite ex ASC 152 en | 336 | 0 | 6 | 0 | 0 | 44 | 0 | 10 |
| Mega Dragonite ex ASC 152 en / Ryuno Glide | 112 | 0 | 0 | 0 | 0 | 1 | 0 | 11 |
| Mega Dragonite ex ASC 152 en / Sky Transport | 67 | 0 | 70 | 0 | 0 | 42 | 0 | 21 |
| Mew M6A 56 ja | 25 | 0 | 30 | 0 | 0 | 40 | 0 | 17 |
| Mew M6A 56 ja / Psychic | 75 | 0 | 0 | 0 | 0 | 5 | 0 | 2 |
| Mewtwo MF 10 ja | 7 | 0 | 95 | 0 | 0 | 113 | 0 | 28 |
| Mewtwo MF 10 ja / Empower | 25 | 0 | 0 | 0 | 11 | 104 | 0 | 27 |
| Mewtwo MF 10 ja / Psydrive | 108 | 0 | 0 | 0 | 2 | 37 | 0 | 20 |
| Mr. Mime SV2A 179 ja | 45 | 0 | 103 | 0 | 0 | 134 | 0 | 51 |
| Mr. Mime SV2A 179 ja / Mimic Barrier | 1380 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Mr. Mime SV2A 179 ja / Psypower | 385 | 0 | 0 | 0 | 2 | 151 | 0 | 51 |
| Nemona SV4A 351 ja | 471 | 0 | 0 | 0 | 24 | 357 | 0 | 205 |
| Nemona SVI 180 en | 122 | 0 | 0 | 0 | 4 | 98 | 0 | 63 |
| Nest Ball PAF 84 en | 0 | 0 | 69 | 0 | 0 | 264 | 0 | 96 |
| Nest Ball SVLS 13 ja | 0 | 0 | 0 | 135 | 0 | 306 | 0 | 77 |
| Perrin SV5A 92 ja | 796 | 0 | 0 | 0 | 109 | 184 | 0 | 72 |
| Pokegear SVP 247 ja | 0 | 0 | 0 | 0 | 0 | 59 | 0 | 17 |
| Pokemon Catcher M6 98 ja | 226 | 148 | 0 | 451 | 0 | 895 | 0 | 79 |
| Pokémon Catcher POR 82 en | 122 | 129 | 0 | 290 | 0 | 1067 | 0 | 99 |
| Professor's Research S8A 29 ja | 140 | 0 | 0 | 0 | 38 | 108 | 0 | 26 |
| Psychic Energy MEE 13 en | 232 | 0 | 0 | 0 | 120 | 731 | 0 | 93 |
| Psychic Energy MEE 5 en | 763 | 0 | 0 | 0 | 18 | 2311 | 0 | 401 |
| Rare Candy MEG 125 en | 696 | 0 | 0 | 7 | 0 | 70 | 0 | 23 |
| Reversal Energy SV2P 71 ja | 38 | 0 | 0 | 0 | 19 | 779 | 0 | 187 |
| Shauna S7R 77 ja | 224 | 0 | 0 | 0 | 124 | 151 | 0 | 27 |
| Sonia S1A 77 ja | 153 | 0 | 0 | 0 | 32 | 119 | 0 | 44 |
| Super Rod SVG 32 ja | 112 | 0 | 61 | 0 | 0 | 95 | 0 | 4 |
| Switch M6A 103 ja | 347 | 0 | 674 | 711 | 0 | 1995 | 0 | 177 |
| Switch MEG 130 en | 127 | 0 | 309 | 0 | 0 | 719 | 0 | 56 |
| Tatsugiri SVI 62 en | 0 | 0 | 86 | 0 | 0 | 113 | 0 | 61 |
| Tatsugiri SVI 62 en / Curl Up | 129 | 0 | 0 | 0 | 12 | 90 | 0 | 31 |
| Tatsugiri SVI 62 en / Mise en Place | 129 | 0 | 0 | 0 | 31 | 90 | 0 | 12 |
| Telepath Psychic Energy M3 79 ja | 46 | 0 | 0 | 0 | 0 | 160 | 0 | 22 |
| Thundurus M6 25 ja | 0 | 0 | 123 | 0 | 0 | 180 | 0 | 41 |
| Thundurus M6 25 ja / Incarnate Union | 1246 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Thundurus M6 25 ja / Thunderous Edge | 223 | 0 | 0 | 0 | 0 | 45 | 0 | 66 |
| Tornadus M6 59 ja | 0 | 0 | 167 | 0 | 0 | 122 | 0 | 48 |
| Tornadus M6 59 ja / Corkscrew Dive | 213 | 0 | 0 | 0 | 0 | 96 | 0 | 96 |
| Tornadus M6 59 ja / Incarnate Union | 1412 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Ultra Ball ASC 213 en | 83 | 0 | 129 | 0 | 0 | 603 | 0 | 107 |
| Ultra Ball M2A 216 ja | 75 | 0 | 0 | 871 | 0 | 1555 | 0 | 153 |
| Volkner UPR 135 en | 250 | 0 | 0 | 0 | 32 | 183 | 0 | 62 |
| Water Energy MEE 3 en | 264 | 0 | 0 | 0 | 19 | 697 | 0 | 148 |
| Xerneas M1S 46 ja | 0 | 0 | 0 | 0 | 0 | 14 | 0 | 40 |
| Xerneas M1S 46 ja / Bright Horns | 178 | 0 | 0 | 0 | 0 | 5 | 0 | 12 |
| Xerneas M1S 46 ja / Geo Gate | 53 | 0 | 0 | 0 | 12 | 114 | 0 | 16 |
| Youngster SVI 198 en | 667 | 0 | 0 | 0 | 274 | 385 | 0 | 90 |
| Zisu S10D 79 ja | 1043 | 0 | 0 | 0 | 47 | 87 | 0 | 79 |

## Replay decision ledger

Each row lists the distinct legal options. Duplicate prints with the same reason and score are collapsed. The replay CLI also outputs illegal options, source IDs, targets, effective costs, hidden-state warnings and board details. Attack and attachment estimates use their own scales.

| Game | Turn | Step | Replay choice | Legal options and outcomes |
| --- | ---: | ---: | --- | --- |
| ZH | 7 | 49 | Spell of Failure | Switch NO_RULE · Ultra Ball GATED · Spell of Failure SELECTED ~80 |
| ZH | 9 | 60 | Perrin | Switch OUTRANKED · Perrin SELECTED 15 · Lillie's Determination SCORED_LOW -48 vs 15 · Ultra Ball OUTRANKED · Perrin OUTRANKED 15 · Evolution Incense OUTRANKED · Spell of Failure OUTRANKED ~80 |
| ZH | 9 | 61 | Hisuian Zorua | Switch OUTRANKED · Ultra Ball OUTRANKED · Evolution Incense OUTRANKED · Hisuian Zorua SELECTED · Spell of Failure OUTRANKED ~80 |
| ZH | 9 | 62 | Evolution Incense | Switch NO_RULE · Ultra Ball GATED · Evolution Incense SELECTED · Ultra Ball OUTRANKED · Spell of Failure OUTRANKED ~80 |
| ZH | 9 | 63 | Spell of Failure | Switch NO_RULE · Ultra Ball GATED · Spell of Failure SELECTED ~80 |
| ZH | 11 | 76 | Perrin | Switch OUTRANKED · Lillie's Determination SCORED_LOW -36 vs 15 · Ultra Ball OUTRANKED · Perrin SELECTED 15 · Proud Fangs OUTRANKED ~90 |
| ZH | 11 | 77 | Hisuian Zoroark | Switch OUTRANKED · Ultra Ball OUTRANKED · Hisuian Zoroark SELECTED · Proud Fangs OUTRANKED ~90 |
| ZH | 11 | 78 | Proud Fangs | Switch NO_RULE · Ultra Ball GATED · Proud Fangs SELECTED ~90 |
| ZH | 13 | 88 | Iscan | Switch OUTRANKED · Lillie's Determination SCORED_LOW -24 vs 56 · Ultra Ball OUTRANKED · Iscan SELECTED 56 · Proud Fangs OUTRANKED ~1090 |
| ZH | 13 | 89 | Evolution Incense | Switch NO_RULE · Ultra Ball GATED · Gapejaw Bog NO_RULE · Reversal Energy OUTRANKED ~10 · Evolution Incense SELECTED · Proud Fangs OUTRANKED ~1090 |
| ZH | 13 | 90 | Reversal Energy | Switch NO_RULE · Ultra Ball GATED · Gapejaw Bog NO_RULE · Reversal Energy SELECTED ~10 · Proud Fangs OUTRANKED ~1090 |
| ZH | 13 | 91 | Proud Fangs | Switch NO_RULE · Ultra Ball GATED · Gapejaw Bog NO_RULE · Proud Fangs SELECTED ~1090 |
| ZH | 15 | 103 | Boss's Command | Switch OUTRANKED · Lillie's Determination SCORED_LOW -84 vs 30 · Ultra Ball OUTRANKED · Gapejaw Bog NO_RULE · Boss's Command SELECTED 30 · Evolution Incense OUTRANKED · Leftovers OUTRANKED · Proud Fangs OUTRANKED ~1090 |
| ZH | 15 | 104 | Leftovers | Switch OUTRANKED · Ultra Ball OUTRANKED · Gapejaw Bog NO_RULE · Evolution Incense OUTRANKED · Leftovers SELECTED · Proud Fangs OUTRANKED ~1080 |
| ZH | 15 | 105 | Evolution Incense | Switch NO_RULE · Ultra Ball GATED · Gapejaw Bog NO_RULE · Evolution Incense SELECTED · Switch OUTRANKED · Proud Fangs OUTRANKED ~1080 |
| ZH | 15 | 106 | Proud Fangs | Switch NO_RULE · Ultra Ball GATED · Gapejaw Bog NO_RULE · Proud Fangs SELECTED ~1080 |
| ZH | 17 | 116 | Hisuian Arcanine | Switch OUTRANKED · Lillie's Determination OUTRANKED ~-84 · Ultra Ball OUTRANKED · Gapejaw Bog OUTRANKED · Hisuian Arcanine SELECTED · Arezu OUTRANKED ~24 · Spell of Failure OUTRANKED ~80 |
| ZH | 17 | 117 | Arezu | Switch OUTRANKED · Lillie's Determination SCORED_LOW -72 vs 24 · Ultra Ball OUTRANKED · Gapejaw Bog NO_RULE · Arezu SELECTED 24 · Spell of Failure OUTRANKED ~80 |
| ZH | 17 | 118 | Spell of Failure | Switch NO_RULE · Ultra Ball GATED · Gapejaw Bog NO_RULE · Spell of Failure SELECTED ~80 |
| ZH | 19 | 127 | Boss's Command | Lillie's Determination SCORED_LOW -96 vs 30 · Ultra Ball OUTRANKED · Gapejaw Bog NO_RULE · Boss's Command SELECTED 30 · Proud Fangs OUTRANKED ~0 |
| ZH | 19 | 128 | Proud Fangs | Ultra Ball GATED · Gapejaw Bog NO_RULE · Proud Fangs SELECTED ~30 |
| ZH | 21 | 135 | Great Ball | Lillie's Determination SCORED_LOW -96 vs 0 · Ultra Ball GATED · Gapejaw Bog NO_RULE · Great Ball SELECTED · Proud Fangs OUTRANKED ~30 |
| ZH | 21 | 136 | Gapejaw Bog | Lillie's Determination OUTRANKED ~-96 · Ultra Ball OUTRANKED · Gapejaw Bog SELECTED · Hisuian Zorua OUTRANKED · Proud Fangs OUTRANKED ~30 |
| ZH | 21 | 137 | Hisuian Zorua | Lillie's Determination OUTRANKED ~-84 · Ultra Ball OUTRANKED · Hisuian Zorua SELECTED · Proud Fangs OUTRANKED ~30 |
| ZH | 21 | 138 | Switch | Switch SELECTED · Switch OUTRANKED · Lillie's Determination SCORED_LOW -72 vs 0 · Ultra Ball OUTRANKED · Proud Fangs OUTRANKED ~1090 |
| ZH | 21 | 139 | Collect | Switch NO_RULE · Lillie's Determination SCORED_LOW -60 vs 0 · Ultra Ball GATED · Collect SELECTED ~12 |
| ZH | 23 | 146 | Hisuian Qwilfish | Lillie's Determination OUTRANKED ~-84 · Ultra Ball OUTRANKED · Arezu OUTRANKED ~0 · Hisuian Qwilfish SELECTED · Proud Fangs OUTRANKED ~30 |
| ZH | 23 | 147 | Switch | Switch SELECTED · Lillie's Determination SCORED_LOW -72 vs 0 · Ultra Ball OUTRANKED · Switch OUTRANKED · Arezu SCORED_LOW 0 vs 0 · Proud Fangs OUTRANKED ~30 |
| ZH | 23 | 148 | Spiny Rush | Lillie's Determination SCORED_LOW -60 vs 0 · Ultra Ball GATED · Switch NO_RULE · Arezu SCORED_LOW 0 vs 0 · Spiny Rush SELECTED ~12.060546875 |
| HD | 5 | 33 | Corkscrew Dive | Thundurus NO_RULE · Corkscrew Dive SELECTED ~86 |
| HD | 11 | 74 | Corkscrew Dive | Crispin OUTRANKED ~112 · Professor's Research OUTRANKED ~36 · Shauna OUTRANKED ~12 · Switch OUTRANKED · Nest Ball OUTRANKED · Corkscrew Dive SELECTED ~1101 |
| HD | 13 | 84 | Crispin | Crispin SELECTED 77.265 · Professor's Research SCORED_LOW 12 vs 77.265 · Shauna SCORED_LOW -12 vs 77.265 · Switch OUTRANKED · Nest Ball OUTRANKED · Pokegear OUTRANKED · Fighting Energy OUTRANKED ~77 |
| HD | 13 | 85 | Pokegear | Switch GATED · Nest Ball GATED · Pokegear SELECTED · Fighting Energy OUTRANKED ~-1 · Psychic Energy OUTRANKED ~42 |
| HD | 13 | 86 | Psychic Energy | Switch GATED · Nest Ball GATED · Fighting Energy SCORED_LOW ~-1 vs 42 · Psychic Energy SELECTED ~42 |
| HD | 13 | 87 | end_turn | Switch GATED · Nest Ball GATED |
| HD | 15 | 95 | Crispin | Professor's Research SCORED_LOW 12 vs 35.55 · Shauna SCORED_LOW -12 vs 35.55 · Switch OUTRANKED · Nest Ball OUTRANKED · Fighting Energy OUTRANKED ~-1 · Crispin SELECTED 35.55 · Energy Switch OUTRANKED |
| HD | 15 | 96 | end_turn | Switch GATED · Nest Ball GATED · Fighting Energy SCORED_LOW ~-1 vs 0 · Energy Switch NOT_GENERATED · Psychic Energy SCORED_LOW ~-1 vs 0 |
