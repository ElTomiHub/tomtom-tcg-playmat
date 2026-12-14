# Yami 3d release preparation

> **Historical preflight.** The [release finishing report](https://raw.githubusercontent.com/ElTomiHub/tomtom-tcg-playmat/yami-phase-2b-stage-1/docs/yami-release-finishing.txt) supersedes the title, stamp and test results below. Current exports carry 163765d and all 26 remaining failures are shared with production.

14 December 2026 JST · [Draft PR #1](https://github.com/ElTomiHub/tomtom-tcg-playmat/pull/1) · [Promotion checklist](https://raw.githubusercontent.com/ElTomiHub/tomtom-tcg-playmat/7a479ced53c75bb2a94ed9592f655bb7cf0cbc31/docs/yami-promotion-checklist.txt) · [Rollout feasibility](https://raw.githubusercontent.com/ElTomiHub/tomtom-tcg-playmat/yami-phase-2b-stage-1/docs/yami-rollout-feasibility.txt)

**Hold for review.** The six browser checks and 136 focused tests passed. The full suite has 27 failures. One assertion is new to this comparison and expects the old page title. The other 26 also failed on the deployed commit. No merge, deployment, remote tag, main push or Supabase change was made. Release preparation adds documentation and evidence only.

## What players will see

- The Hub shows v2.0, Yami 3d and a short build ID. New recordings include the full engine revision, difficulty, style and planner status.
- Yami avoids poor search targets, considers usable cards when drawing, protects a thin Bench and handles more evolution and setup opportunities.
- Casual plays without lookahead. Competitor can plan two steps. Master can plan four and check a possible reply. Yami avoids immediately undoing a switch or retreat unless it improves the board.
- Undo keeps the restored board in the recording without repeating earlier messages. Previously saved recordings keep their original contents.

The planner covers selected projected knockouts and attach → Energy Switch → attack sequences. It can still miss useful actions. Master won 54.7% against Competitor in the [3d mirror study](https://raw.githubusercontent.com/ElTomiHub/tomtom-tcg-playmat/7a479ced53c75bb2a94ed9592f655bb7cf0cbc31/docs/yami-stage-3d.txt). A clear difficulty gap is still unproven. No Stage 5 proposal qualified.

## Checklist results

The numbers below follow the four verification items, six preparation items and two release or recovery items in the original checklist.

| Item | Result | Evidence or outstanding action |
|---|---|---|
| 1. Engine identity | Pass | Last commit touching index.html is [97cfb00](https://github.com/ElTomiHub/tomtom-tcg-playmat/commit/97cfb006081970fd09973f5abc37f671ed023510). Git blob cf07978349051a3c093c131db959ea089a56b3f6. Only the stamp and offline materials followed the engine commit. |
| 2. Stamp and ZIP | Pass | Build script and standalone verifier agree on the full engine SHA. Five decks ready. The preview shows the label and exports a matching Master recording. Digests below. |
| 3. Stage 5 parity and follow-up | Pass | Reran 200 openings. Diagnostics on and off gave identical traces and winners. All 200 trace hashes matched the originals. All 8,240 locked follow-ups matched. Combining these results with the archived continuation results reproduced all 1,712 decision CSV rows. No policy was adopted. |
| 4. Review evidence | Supplied | [Changelog](https://raw.githubusercontent.com/ElTomiHub/tomtom-tcg-playmat/yami-phase-2b-stage-1/docs/yami-phase-2b.txt) · [Review packet](https://raw.githubusercontent.com/ElTomiHub/tomtom-tcg-playmat/yami-phase-2b-stage-1/docs/yami-review-latest.txt) · [Decisions](https://raw.githubusercontent.com/ElTomiHub/tomtom-tcg-playmat/7a479ced53c75bb2a94ed9592f655bb7cf0cbc31/docs/yami-stage-5-decisions.csv) · [Stage 5 report](https://raw.githubusercontent.com/ElTomiHub/tomtom-tcg-playmat/7a479ced53c75bb2a94ed9592f655bb7cf0cbc31/docs/yami-stage-5.txt) |
| 5. Branches and deployed revision | Pass | Fetched main and yami-phase-2b-stage-1. Before these notes the [review head](https://github.com/ElTomiHub/tomtom-tcg-playmat/commit/7a479ced53c75bb2a94ed9592f655bb7cf0cbc31) was 20 commits ahead and zero behind. The last successful Pages deployment and live file both agree with main. |
| 6. Annotated rollback tag | Local only | Prepared pre-yami-v2-0aa882a at the verified deployment. Remote name absent. Publication and verification of a remote tag are intentionally deferred. |
| 7. Entire change set | Reviewed | [Production-to-candidate comparison](https://github.com/ElTomiHub/tomtom-tcg-playmat/compare/0aa882af0184a7a2d0ef90e2e51a5b3bbfa71055...7a479ced53c75bb2a94ed9592f655bb7cf0cbc31) and [runtime changes as text](https://raw.githubusercontent.com/ElTomiHub/tomtom-tcg-playmat/yami-phase-2b-stage-1/docs/yami-3d-runtime.diff.txt). No database migration, new credential, deployment workflow or hosted-service configuration found. |
| 8. Preserve commit, check stamp and run all tests | **Full suite failed** | Clean checkouts, original engine SHA preserved. Stamp passed. Full test results below. Do not squash, rebase or resolve index.html conflicts without checking the final engine identity and restamping if needed. |
| 9. Rebuild and extract | Pass | Regenerated the preview, repackaged and extracted it, and verified the full stamp. Also verified the original ZIP contents against an exact Git checkout. The original ZIP remains unchanged. |
| 10. Browser, saved data and scenarios | Pass within tested scope | Six matches, six verified downloads, two legacy replay checks. Djin turn 15, Iono turn 14 and both historical undo positions passed. See below. |
| 11. Publish and check fresh and cached clients | Deferred | Requires release approval. No release took place. After promotion, check both clients and verify a new export against the approved stamp, difficulty, style and planner flags. |
| 12. Recovery | Prepared, not executed | If a blocker appears, stop rollout. Restore the tagged revision through the existing Pages process or a reviewed revert that preserves unrelated work. Verify the deployed SHA, match start and export, then record the incident and both deployment SHAs. |

## Verified rollback point

- **0aa882af0184a7a2d0ef90e2e51a5b3bbfa71055** is the production rollback target. The [GitHub Pages deployment](https://api.github.com/repos/ElTomiHub/tomtom-tcg-playmat/deployments/8493142909) names this revision. [Status 24631058193](https://api.github.com/repos/ElTomiHub/tomtom-tcg-playmat/deployments/8493142909/statuses) records success on 12 December at 18:31:20 JST. [Pages job](https://github.com/ElTomiHub/tomtom-tcg-playmat/actions/runs/48958056258/job/150580724565).
- Two cache-revalidation requests to the [live Hub](https://eltomihub.github.io/tomtom-tcg-playmat/) on 14 December returned HTTP 200. Both response bodies hashed to Git blob fc4416811eeefb2aa2e0212fba366d0c43083fac, identical to index.html at that deployment. A matching file alone cannot distinguish two commits with the same HTML, so the deployment record establishes the SHA.
- Local annotated tag object 94114de769d7c776d7906cb41257fa1a8542c0aa resolves to that exact commit. A local tag-only Git bundle was successfully imported in a separate repository with access to the underlying commit. The tag stays off GitHub. Recheck the deployed revision and remote tag name before publishing any tag. Never overwrite a tag.

## Change review and build

Across the original 83 changed paths, 27 are documents or evidence, 39 are offline scripts and 15 are test files or fixtures. The two runtime files are index.html and assets/hub-build.js. Changes cover branding, recording metadata and log handling, choice and search routines, exact effect lookup caching, hand and Bench evaluation, prize setup, evolution, tier gates, the narrow planner and same-turn move tracking. The production diff adds 766 lines and removes 85 across those two files. Inspection of added runtime lines and a credential-pattern check on changed text found no new secrets. No card set, account flow or schema update is part of this release.

The recording SHA identifies the commit that last changed index.html. It is distinct from the later review and documentation commits. The checked-in stamp and test exports all use **97cfb006081970fd09973f5abc37f671ed023510**.

- Original [Yami-3d.zip](https://raw.githubusercontent.com/ElTomiHub/tomtom-tcg-playmat/7a479ced53c75bb2a94ed9592f655bb7cf0cbc31/docs/Yami-3d.zip) SHA-256 · 6E2521C5D3677E5F8474D10BEDA8F1D8ABD4DA67C9625D1D959E81C46E44BE93
- Extracted Yami-3d.html SHA-256 · BE8F8C4B7718A5CDA1FD3F05E4E6DDADCD029FE86B9E1413F813A1BCB0926082
- Local Windows verification ZIP SHA-256 · 8B51C348CE56589FE53B6096315E074B5E3BEF8900FA64CB12A61B5DE3EEFF70. Git line-ending conversion changed the two stamp lines. Rebuilding with core.autocrlf=false produced HTML byte-identical to the distributed file. Neither archive was substituted for the published preview.

Checks used node scripts/stamp-hub-build.cjs --check, node scripts/yami-3c-preview.cjs Yami-3d.html and node scripts/yami-3d-verify.cjs Yami-3d.html with the full engine SHA as the final argument to the verifier.

## Full Node results

Both clean checkouts used Node v24.22.3 and ran every tests/*.test.cjs file using the same Node runner, five concurrent files and the spec reporter. The earlier 390-test subset did not cover the whole repository.

| Checkout / scope | Passed | Failed | Skipped or cancelled | Total |
|---|---:|---:|---:|---:|
| Deployed 0aa882a | 1,679 | 29 | 0 | 1,708 |
| Review 7a479ce, engine 97cfb00 | 1,776 | 27 | 0 | 1,803 |
| Review, Yami and match history only | 136 | 0 | 0 | 136 |

The only newly failing test begins at line 54 of tests/attached-energy-display.test.cjs. It expects exactly “Tomtom TCG Hub” in the static title. This candidate adds “· Yami 3d”. The manifest identity assertions pass. Decide whether to update this expectation before promotion. No test was weakened or skipped.

The 26 shared failures by test file are Brave Bangle (5), Checkup sequencing (1), Darkness deck (1), Dragonair attack (2), Dragonite SIT attack (2), Dratini attack (2), full-match integration (6), hand Energy motion (5), Metal full-match integration (1) and Nemona/Youngster (1). Matching test names establish that these failures were also observed on the deployed revision. They do not establish that gameplay is unaffected. Three failures seen only on the baseline concerned forfeiting, AI Basic selection and the opening announcement. Triage the shared failures before signing off.

## Browser smoke tests

Google Chrome 158.0.8127.108, headless on Windows, with separate browser storage per case. The full Hub files were served locally to the browser at a loopback origin. Requests to outside services were blocked. Each case used saved 4 Seasons Djin versus Iono Fan decks, Balanced style and the same opening. The player attached Psychic Energy to Tornadus, undid it, attached again, ended the turn and waited for Yami to play. At the start of turn 3 the player forfeited to reach the end screen, saved to history and downloaded the JSON. On phone width, the result and download controls are in Log.

| Width | Tier | Planner exported | Recording steps | Undo messages | Reattach messages | Result |
|---|---|---|---:|---:|---:|---|
| 1440 × 950 | Casual | Off | 12 | 0 | 2 | Pass |
| 1440 × 950 | Competitor | On | 12 | 0 | 2 | Pass |
| 1440 × 950 | Master | On | 12 | 0 | 2 | Pass |
| 390 × 844 | Casual | Off | 12 | 0 | 2 | Pass |
| 390 × 844 | Competitor | On | 12 | 0 | 2 | Pass |
| 390 × 844 | Master | On | 12 | 0 | 2 | Pass |

All six downloads carried v2.0, Yami 3d, the full 97cfb00 engine hash, the selected difficulty and Balanced style. The visible lobby stamp was Yami 3d · 97cfb00. Each undo restored the four-entry log and an Active with zero attached Energy. Step 5 recorded the restored board with an empty messages array. Step 6 contained only the two fresh attachment messages. No step carried more than two messages in these matches.

The recorder compares chronological timestamp and message pairs, keeping only the suffix after the common prefix. The December 13 undo cases at steps 62 and 115 passed. The recorded Djin turn 15 step 96 transfer into Corkscrew Dive and Iono turn 14 step 100 transfer into a 180-damage Chain Bolt knockout passed in the scenario suite.

For each width, a separate session running the deployed build locally saved an unstamped game to browser history. Loading 3d at the same origin preserved the saved deck list. Deck Manager opened the old replay and the downloaded JSON matched the old export field for field. These checks used isolated fixture data. They did not exercise a physical phone, live account sync, remote artwork or a deployed 3d cache upgrade.
