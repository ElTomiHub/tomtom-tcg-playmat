# Yami self-play diagnostics

Run from the repository root with Node 24. No browser, credentials or network required.

```sh
node scripts/yami-playtest.cjs 3 --diagnostics --verify > report.json
node scripts/yami-playtest.cjs 10 tests/fixtures/iono-lightning-vs-dragonite.fixture.json 100 --diagnostics > batch.json
```

Each game plays both decks once. Positional arguments are game count, optional integration fixture and optional first seed (default 1). Use another two-deck fixture of the same schema for different matchups. Omit --diagnostics for actions only. --verify repeats each game without measurement and asserts equal winners and decision traces including actions, hand IDs and opposing active damage. Progress goes to stderr. Errors and unfinished games (150 turns) are excluded from aggregate statistics and set a nonzero exit status. Reports contain both hands and discard piles.

The offline integration harness handles setup, promotions and scripted prompts. During normal play the runner rotates seats so the acting deck is always codex for chooseLocalAiAction and runLocalAiStep. The fixture seat called human also uses Yami. This approximates self-play, with the harness's opening and forced choice defaults. It does not simulate two independent browser clients. No live app code changes.

## Reading the JSON

- games[].turns[].steps records each pre-decision board, playable hand copies, activated ability options, selected action, resulting log, and score comparison. Link IDs to prints in the same board. A selected action can fail. Check leftHand, log and subsequent state. forced_end means the dispatcher advanced without a normal choice.
- outcomes by fixture seat count initial hands including opening Pokémon plus engine drawn events. Searches and prizes need not count as draws. Played includes opening placements, direct Trainer plays leaving hand, and hand cards entering play, including via other effects. Discards alone do not count. neverPlayed is per print across completed games.
- cards and abilities count each physical copy or source/ability once per turn, even if available at many decisions. unused means no corresponding play or ability selection that turn. Availability follows the engine's end-turn checks for automatic effects. Passive abilities are excluded. The engine may still reject an attempted play during resolution.
- positiveDeltas gives board snapshots for strictly higher same-scale alternatives at that decision. Delta is alternative minus chosen. Attacks use the fallback attack ranker and attachments use energy placement scores. These are diagnostic re-evaluations, including when a deck priority bypassed ranking. Different scales are never compared. Priority-only choices and absent alternatives have null scores or deltas. A positive gap warrants review and does not prove an error.
- coverage is the harness registry audit of all fixture prints, with implementationStatus, resolution and handler details. Registry support does not guarantee correct resolution or AI use.

## First investigation sample

Iono Fan vs Peter Dragonite, seeds 1–3, default balanced Competitor. All three games matched their unmeasured replays (87 turns, 390 decisions). All 40 fixture prints were marked implemented. 88 choices had a numeric score, 44 had a comparable alternative, none had a positive delta.

| Print | Iono Fan draws | Iono Fan unused / available | Peter Dragonite draws | Peter Dragonite unused / available |
| --- | ---: | ---: | ---: | ---: |
| Energy Switch MEG 115 | 11 | 29/29 | 10 | 20/20 |
| Pokémon Catcher POR 82 | 11 | 27/27 | 5 | 9/9 |

Neither print was played in the sample. Inspect legal source/target pairs and Yami's selection conditions before changing strategy. Mega Dragonite ex's Sky Transport also went unused on both observed opportunities. These are investigative leads only.
