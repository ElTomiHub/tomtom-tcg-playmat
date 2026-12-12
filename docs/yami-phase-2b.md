# Yami AI changes • Phase 2B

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
