# Master matchup reference for Random

Stage 6 used [build 491986d](https://github.com/ElTomiHub/tomtom-tcg-playmat/commit/491986d1929f9a68ad4244424d83d89ffb728cca) with engine `2026-11-03-resume-effects-ai`. Each pairing had 108 distinct opening seeds, both seats, Master on both sides and 24 games per style combination. There were no draws. These counts describe self-play. Player history does not affect opponent selection.

## Yami points out of 216 games

Read across Yami’s row against the player’s column. Stage 9 (engine `2026-12-26-yami-marked-defender`) remeasured the H column only, including the mirror. One mirror draw scores half a point. Each other direction retained its Stage 6 count after trace comparison. The reverse cells need no longer be complements. See [the study notes](yami-stage-9.md).

| Yami / player | H | D | I | P | Z |
| --- | ---: | ---: | ---: | ---: | ---: |
| Hisui Legends (H) | 136.5 | 117 | 198 | 188 | 154 |
| 4 Seasons Djin (D) | 119 | — | 170 | 180 | 101 |
| Iono Fan (I) | 33 | 46 | — | 116 | 89 |
| Peter Dragonite (P) | 52 | 36 | 100 | — | 88 |
| Psy Zoo (Z) | 131 | 115 | 127 | 128 | — |

## How Random chooses

Both modes exclude the currently selected Yami deck and require a deck that can start. Any deck gives each remaining choice equal probability. Balanced matchups also skips copies of the player’s list when another list is available. A sole eligible mirror can still be drawn. With no eligible choices, Random leaves the selection alone.

For Balanced matchups, divide the relevant count by 216 to get `p`. Weight each tested opponent by `1 + 6 × exp(−((p − 0.55) / 0.20)²)`. The target is the named constant `YAMI_MATCHUP_TARGET`. Normalize over the tested pool after exclusions. If there are also untested opponents, split 25% equally among them and distribute 75% by the tested weights. With only one pool, it gets 100%. If the player’s list is unknown or the engine version has changed, every pairing is untested.

Match by sorted print, normalized name and quantity. The reference lists below are frozen independently of deck IDs, titles and strategy updates. The app stores their canonical signatures. Tests compare those signatures and all 21 measured rates with this document. When updating the matrix, change the counts, version, signatures and these lists together.

## Studied lists

### H · Hisui Legends

```text
Pokémon: 18
3 Hisuian Growlithe S10a 32
3 Hisuian Arcanine SV5a 42
3 Hisuian Qwilfish S9a 47
3 Hisuian Overqwil S9a 48
3 Hisuian Zorua S10a 29
3 Hisuian Zoroark S10a 30

Trainer: 38
4 Lillie's Determination M1L 86
4 Iscan S10a 85
2 Boss's Command S2 106
2 Arezu S10a 86
2 Zisu S10D 79
2 Perrin SV5a 92
4 Switch M6a 103
4 Great Ball WCS23 18
4 Poké Pad M3 103
2 Ultra Ball M2a 216
4 Leftovers SV2a 160
4 Gapejaw Bog S12 125

Energy: 4
4 Reversal Energy SV2P 71
```

### D · 4 Seasons Djin

```text
Pokémon: 12
3 Tornadus M6 59
3 Thundurus M6 25
3 Landorus M6 40
3 Enamorus M6 83

Trainer: 34
3 Gloria S8b 276
2 Judge SV4a 342
2 Professor's Research S8a 29
2 Shauna S7R 77
2 Boss's Command S2 106
2 Nemona SV4a 351
2 Crispin SV7 123
1 Sonia S1a 77
1 Iono SV2D 96
4 Nest Ball SVLS 13
2 Switch M6a 103
2 Pokemon Catcher M6 98
2 Energy Switch M5 103
1 Energy Retrieval M4 104
1 Super Rod SVG 32
1 Pokegear SVP 247
2 Charm of Courage SVK 27
2 Brave Bangle MP 74

Energy: 14
6 Psychic Energy MEE 13
3 Fighting Energy MEE 14
3 Lightning Energy MEE 12
2 Luminous Energy SVK 44
```

### I · Iono Fan

```text
Pokémon: 14
4 Iono's Voltorb MC 234
2 Iono's Wattrel SVP 232
2 Iono's Kilowattrel SV9 104
3 Iono's Tadbulb SVP 257
3 Iono's Bellibolt ex SV9 125
Trainer: 30
3 Iono SV2D 96
3 Judge SV4A 342
2 Clavel SV1A 93
2 Volkner SM5M 71
2 Canari M2A 219
4 Energy Search WCS23 17
3 Ultra Ball M2A 216
3 Energy Switch M5 103
2 Electric Generator SVHK 20
1 Super Rod SV2P 66
1 Superior Energy Retrieval SVJP 10
1 Great Ball WCS23 18
3 Levincia SV9A 92
Energy: 16
16 Lightning Energy SVE 12
```

### P · Peter Dragonite

```text
Pokémon: 16
4 Dratini SVD 88
4 Dragonair M2a 125
2 Mega Dragonite ex M2a 232
1 Dragonite S12 72
1 Dragonite ex SVD 90
2 Tatsugiri SV4a 232
2 Drampa SVD 91

Trainer: 27
2 Drasna SV7a 85
2 Shauna S7R 77
2 Bird Keeper S4a 193
1 Iono SV2D 96
1 Lance S12 114
3 Rare Candy M1S 82
2 Nest Ball SVLS 13
2 Energy Switch M5 103
2 Switch M6a 103
2 Pokemon Catcher M6 98
2 Mega Signal M1S 83
2 Dragon Potion MC 672
1 Tera Orb SSP 189
2 Charm of Courage SVK 27
1 Exp. Share WCS23 22

Energy: 17
9 Lightning Energy MEE 4
7 Water Energy MEE 3
1 Double Dragon Energy XY 171r
```

### Z · Psy Zoo

```text
Pokémon: 17
3 Abra SV4A 253
3 Kadabra M1S 37
2 Alakazam ex SV2A 203
2 Mr. Mime SV2A 179
2 Flutter Mane SV5K 76
1 Xerneas M1S 46
1 Giratina M6 31
1 Mewtwo MF 10
1 Hatterene V S12A 65
1 Mew M6A 56
Trainer: 28
4 Nemona SV4A 351
4 Lillie's Determination M1L 86
1 Jacinthe M3 108
1 Dawn M2 115
4 Pokemon Catcher M6 98
4 Switch M6A 103
4 Fog Crystal SPD 9
2 Ultra Ball M2A 216
4 Ancient Cemetery S6K 68
Energy: 15
14 Psychic Energy MEE 5
1 Telepath Psychic Energy M3 79
```
