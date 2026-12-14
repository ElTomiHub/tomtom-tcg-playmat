# Yami 3d · Release finishing and failure triage

14 December 2026 JST · [Draft PR #1](https://github.com/ElTomiHub/tomtom-tcg-playmat/pull/1) · [Updated changelog](https://raw.githubusercontent.com/ElTomiHub/tomtom-tcg-playmat/yami-phase-2b-stage-1/docs/yami-phase-2b.txt) · [Complete runtime diff](https://raw.githubusercontent.com/ElTomiHub/tomtom-tcg-playmat/yami-phase-2b-stage-1/docs/yami-3d-runtime.diff.txt)

**The browser title is restored. All remaining failures also occurred on the deployed build.** Of the 26 remaining failures, 12 are obsolete tests and 14 are data or fixture drift. None reproduced a rules-engine defect. A separate *passing* Youngster test exposed a real legality bug. It is documented below and left unchanged. No merge, deployment, main push or tag publication occurred.

## Candidate identity and verification

- The only change to index.html since the previous review is line 9. The title is again “Tomtom TCG Hub”. The header still shows v2.0 and Yami 3d. All embedded game logic is byte-identical.
- [Original engine 97cfb00](https://github.com/ElTomiHub/tomtom-tcg-playmat/commit/97cfb006081970fd09973f5abc37f671ed023510) remains an ancestor. The existing stamp generator uses the last index.html commit, now [163765d](https://github.com/ElTomiHub/tomtom-tcg-playmat/commit/163765d14293fd27acf8f43434ff2cc06021d714). The [separate stamp commit](https://github.com/ElTomiHub/tomtom-tcg-playmat/commit/b295b1c728c9c8b9f056ac713f467d41d8d34d16) updates assets/hub-build.js. New recordings should report **163765d14293fd27acf8f43434ff2cc06021d714**, independent of the later PR head or merge SHA.
- The existing stamp check and standalone verifier passed in a clean checkout. The extracted [review ZIP](https://raw.githubusercontent.com/ElTomiHub/tomtom-tcg-playmat/yami-phase-2b-stage-1/docs/Yami-3d.zip) reported the correct label and stamp, five ready decks, and a matching Master recording. ZIP SHA-256 is 91A5AEC330F5A525964FE1FDFCB6B8C7EBF66977AB88D4A30E911F5808C3E415. Extracted HTML SHA-256 is 4EC7936C8AC427A0DC18A44F9E8135C0DAC42BB1B49AFE985AB2316E5FA7D326.
- Six local Chrome matches passed across 1440 × 950 desktop and 390 × 844 touch emulation, one per difficulty at each width. The title, visible label, undo, save, downloaded recording hash, Balanced style and planner flag all matched. This was a local review build on Windows. Production and a physical phone were outside these checks.
- Historical Stage 4/5 evidence remains tied to 97cfb00. The Stage 5 scripts pin the original HTML blob and should be run from that revision or the [previous evidence checkout](https://github.com/ElTomiHub/tomtom-tcg-playmat/commit/127fe7c8e546c7201a160e401c98fc1b19f6bd2c). The title edit changes the file hash. No study or thresholds were changed.

## Test comparison

Node v24.22.3 on Windows, all 102 candidate test files, five concurrent files in the full run. The focused run included all Yami tests, match history and attached-energy-display, which contains the title assertion. No skipped or cancelled tests. Failure matching used test file, location and test name.

| Scope | Passed | Failed | Total |
|---|---:|---:|---:|
| Production 0aa882a | 1,679 | 29 | 1,708 |
| Previous review | 1,776 | 27 | 1,803 |
| Title restored, full | 1,777 | 26 | 1,803 |
| Title restored, focused | 141 | 0 | 141 |

The previous review's only additional failure, the static title expectation at attached-energy-display.test.cjs line 54, now passes. The 26 remaining names and locations match production. The test suite is still red.

## Classification of all 26 failures

Each row identifies the failing checks by file and starting line. File names omit the tests/ prefix and .test.cjs suffix. “Obsolete test” means the assertion or isolated harness conflicts with current behavior or rules. “Fixture drift” means the seed or scripted game no longer reaches the board the assertion requires. Diagnostic reruns changed setup inputs in memory only. No repository test, policy, card effect or rule was edited.

| Test and case | Count | Classification | Reproduction and evidence |
|---|---:|---|---|
| brave-bangle 24, wrong print, set, language and text | 4 | Obsolete test | The test jumps to turn 5 after setup. The next render records 5-start under linePoints. It is the only changed field. All four mismatched Tools stay in hand and give no bonus. Rendering once after the turn jump makes the original assertions pass. |
| brave-bangle 76, cancel and full slot | 1 | Obsolete test | Same turn marker. The log is already excluded by this assertion. With the turn marker captured up front, cancellation restores the Tool and the full-slot check passes. |
| checkup-sequencing 238, simultaneous final knockouts | 1 | Obsolete test | Its partial VM omits matchFinishPresentationBusy and presentFinishedMatch. Supplying the missing presentation hooks makes the test pass. The complete engine also finishes as a draw with simultaneous poison knockouts, one Prize on each side and empty Benches. |
| darkness-deck 14, Mega Scrafty ex | 1 | Fixture drift | Seed 61 has Drampa alone. Outlaw Leg discards the hand card and mills the deck, then the KO ends play. Six cards remain instead of seven because there is no next draw. Keeping the defender alive restores the expected draw. |
| dratini-attack 65 and 137, Tail Snap damage and missing defender | 2 | Fixture drift | Seed 26 gives Yami Tatsugiri as Active. With seed 2, both original checks pass, including the 20 damage and the refusal without a target. |
| dragonair-attack 74 and 102, Tail Snap and invalid selection | 2 | Fixture drift | Seed 13 gives the human Tatsugiri and no Water Energy. One assertion stops on the wrong Active and one dereferences missing Energy. Seed 17 reaches both checks and passes, including 60 damage. |
| dragonite-sit-attack 79 and 129, Dragon Claw and invalid selection | 2 | Fixture drift | Same seed 13 setup problem. Seed 17 supplies Dratini, the evolution line and Energy. Both original checks pass, including 80 damage. |
| full-match.integration 193, Dragonair prize and promotion | 1 | Fixture drift | Seed 1 starts the defender with a lone Wattrel. The assertion fails before attacking. Seed 11 supplies a Bench and the original sequence passes. |
| full-match.integration 248, MEW 149 Dragon Pulse | 1 | Fixture drift | At seed 1 the attack deals 180 and discards two as expected. The last Pokémon falls on turn 2. The test requires another turn. Seed 11 passes. |
| full-match.integration 271, SIT 131 Energy Hurricane | 1 | Fixture drift | At seed 4 Yami takes all Prizes on turn 18 using MEW Dragon Pulse five times. The test assumes a specific unforced path. A prepared SIT evolution at seed 12 with Water and three Lightning passes the original damage, attachment, shuffle, promotion and finish assertions. |
| full-match.integration 382, Drampa Outrage | 1 | Fixture drift | Seed 1 has no promotion target before the attack. Seed 11 passes the sequence. |
| full-match.integration 429, Voltaic Chain | 1 | Fixture drift | Seed 1 gives the defender an unbenched Tatsugiri. The 80 attack deals 160 after Weakness, ending the game on turn 2. The continuation assertion passes at seed 11. |
| full-match.integration 534, Dratini promotion | 1 | Fixture drift | Seed 2 has no human Benched Pokémon even after the script's 12 setup steps. The required promotion exists at seed 11 and the test passes. |
| hand-energy-motion 20, hidden hand sizes 0, 1, 5, 14 and 60 | 5 | Obsolete test | The regex scans the whole opponent row. It matches draggable="false" on a public Benched Pokémon. No secret sentinel, selectable hand attribute or enabled drag appeared. The count and card-back checks passed for all five sizes. |
| metal-full-match.integration 60, Metal seed 2 | 1 | Fixture drift | The action set counts human actions only. Yami’s Duraludon KOs the last Varoom on turn 4. The human never attacks. Seed 4 reaches a human attack and passes. |
| nemona-youngster 83, Nemona | 1 | Obsolete test | The only failing assertion in this file expects Nemona to consume a Supporter on an empty deck. The engine correctly blocks it. With one, two and three cards remaining the engine draws exactly that many. |

**Totals** · 12 obsolete tests + 14 fixture drift + 0 demonstrated engine bugs = 26. The alternate setups isolate the failure causes. They are not a proposal to replace failing seeds without maintaining the intended coverage.

## Yami and Stage 4 impact

**Brave Bangle.** The five failures compare replay metadata in tests of English WHT 80. All 137 [Stage 4 comparisons](https://raw.githubusercontent.com/ElTomiHub/tomtom-tcg-playmat/yami-phase-2b-stage-1/docs/yami-stage-4-decisions.csv) used the Japanese MP 74 print from 4 Seasons Djin. Eight additional checks with that actual fixture passed, covering both seats, attachment, damage preview and resolution, Weakness, Rule Box exclusions, Bench restrictions and cancellation. No evidence links the failures to a Yami move or to Stage 4's inconclusive Brave Bangle result.

**Peter Dragonite.** The failing openings either lack their prerequisites, end in a legal KO or follow a different evolution path. Both normal and invalid attack selection worked when the required cards were present. The prepared SIT 131 line also reached Energy Hurricane. These results do not identify incorrect damage, Energy payment, promotion, AI attack resolution or a reason to discard the Peter estimates. The alternative seeded games were controls, not reruns of the original continuation study.

**Separate real engine bug, outside the 26.** The [official Pokémon Card Game FAQ](https://www.pokemon-card.com/rules/faq/search.php?page=229&regulation=all) confirms the distinction. Nemona (ネモ) is illegal with zero cards left, and draws two with two left. Youngster (たんぱんこぞう) is illegal when the deck is empty and Youngster is the only card in hand. The passing test at nemona-youngster.test.cjs line 95 expects this last play to succeed. Both the deployed build and the candidate offered the play, discarded Youngster and spent the Supporter slot if forced. This is a pre-existing legal-action bug. It remains unfixed.

- Yami's legal options can include the invalid play. In the reproduced Master position, the candidate gave it a score of −1 and ended the turn. The baseline also declined. A human could select it.
- Peter is the only one of the five study decks carrying Youngster. In all 2,085 archived snapshots from the 60 Stage 4 source games, neither seat had an empty deck and a lone Youngster. The card was present in Peter's hand in 124 seat observations. No direct impact on those saved decisions was observed. Later states inside every sampled continuation were not exhaustively inspected, so indirect exposure cannot be excluded.
- No AI change, rules fix, test rewrite or new decision study was made. The localized Youngster fix and correction to its passing test belong in a separate review.

## Merge and post-merge checks

Keep this PR in draft until approved. Once approved, use **Create a merge commit** from yami-phase-2b-stage-1 into main. Do not squash or rebase. The merge must preserve 97cfb00 and 163765d as ancestors. Recheck the local rollback tag against the deployed Pages SHA before any release. No tag was published during this review.

1. Verify the merged history contains both original commits, run node scripts/stamp-hub-build.cjs --check and verify the successful Pages deployment SHA against the reviewed merge. If conflict resolution changes index.html, stop and regenerate and retest the stamp before publishing.
2. Open the deployed Hub in a fresh private window and in an existing cached session with a normal reload. Confirm the initial browser title “Tomtom TCG Hub”, the v2.0 header and Yami 3d · 163765d in both clients. Check an existing deck and recording in the cached session.
3. Play a Master Balanced match, undo an action, finish and export one recording. Verify hubVersion v2.0, buildLabel Yami 3d, commitHash 163765d14293fd27acf8f43434ff2cc06021d714, difficulty master, style balanced and planner true. Confirm the undo step does not repeat the log. Casual should report planner false and Competitor true.
4. If either client is stale or the exported stamp differs, pause promotion and follow the [recovery checklist](https://raw.githubusercontent.com/ElTomiHub/tomtom-tcg-playmat/yami-phase-2b-stage-1/docs/yami-promotion-checklist.txt). The expected recording hash is the last index.html commit, not the merge SHA.
