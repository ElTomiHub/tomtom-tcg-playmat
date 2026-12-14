# Yami promotion checklist · Stage 5

13 December 2026 · Review candidate [Yami 3d, 97cfb00](https://github.com/ElTomiHub/tomtom-tcg-playmat/commit/97cfb006081970fd09973f5abc37f671ed023510) · [Evidence](https://raw.githubusercontent.com/ElTomiHub/tomtom-tcg-playmat/yami-phase-2b-stage-1/docs/yami-stage-5.txt)

**Status · awaiting review.** Stage 5 did not qualify a gameplay change. This checklist covers a possible promotion of the already tested 3d engine. Production, deployments, tags and Supabase have not been changed.

## Verified on the review branch

- [x] Confirm the candidate engine is `97cfb006081970fd09973f5abc37f671ed023510`. The Git blob for index.html is `cf07978349051a3c093c131db959ea089a56b3f6`. The Stage 5 work changes only offline scripts, tests and review documents.
- [x] Verify the stamp in assets/hub-build.js and the extracted preview using the full engine hash. All five decks are ready in the browser test harness. A new Master recording reports the same hash, Yami 3d and planner enabled. The preview ZIP SHA-256 is `6E2521C5D3677E5F8474D10BEDA8F1D8ABD4DA67C9625D1D959E81C46E44BE93`.
- [x] Compare Stage 5 opening traces and winners with diagnostics enabled and disabled. Verify the exact follow-up move for every setup comparison. Keep the Stage 5 proposals out of the candidate.
- [x] Supply the [changelog](https://raw.githubusercontent.com/ElTomiHub/tomtom-tcg-playmat/yami-phase-2b-stage-1/docs/yami-phase-2b.txt), [review packet](https://raw.githubusercontent.com/ElTomiHub/tomtom-tcg-playmat/yami-phase-2b-stage-1/docs/yami-review-latest.txt) and [decision evidence](https://raw.githubusercontent.com/ElTomiHub/tomtom-tcg-playmat/yami-phase-2b-stage-1/docs/yami-stage-5-decisions.csv).

## Before promotion, only after approval

- [ ] Fetch the current main and review heads. Main was `0aa882af0184a7a2d0ef90e2e51a5b3bbfa71055` during this review. Verify the actual deployed Pages commit separately. Reconcile any differences before selecting a rollback point.
- [ ] Create an annotated rollback tag on the verified, known-good production SHA. Use a unique name such as `pre-yami-v2-0aa882a` only if that is still the deployed SHA. Push that tag and verify its dereferenced SHA on GitHub. Record the Pages run and rollback tag in the release notes. Never overwrite an existing tag.
- [ ] Review the full production-to-candidate diff, including earlier phases. Keep public release notes focused on visible changes, version, recording fix and known limitations. Retain the review changelog and plain-text evidence. Confirm there are no database migrations or new credentials in the release.
- [ ] Preserve the tested index.html commit where possible. In a clean checkout, run `node scripts/stamp-hub-build.cjs --check` and the complete Node test suite. A squash, rebase or conflict resolution can change the commit attached to index.html. In that case regenerate the stamp after committing the engine, commit the stamp separately and verify the new candidate again.
- [ ] Regenerate the standalone build, extract the release ZIP and run `node scripts/yami-3d-verify.cjs Yami-3d.html FULL_ENGINE_SHA`. Confirm the file, visible label and exported recording agree. Recheck the ZIP digest if repackaged.
- [ ] Smoke-test desktop and phone in a real browser. Start a match at each tier, confirm the planner flag is off for Casual, play through a turn, undo and export. Confirm undo saves only new log messages. Check Djin T15 and Iono T14 against the recorded scenarios. Verify saved decks and existing recordings still open.

## Release and recovery

- [ ] After release approval, publish the reviewed revision via the existing Pages process. Verify the deployed build in a fresh tab and in an existing cached session. Start another match, export the recording and compare the full hash, label, difficulty, style and planner flags with the approved candidate.
- [ ] If gameplay blocks, the stamp is wrong, recordings fail or a major regression appears, pause rollout. Restore the known-good tagged revision through the existing deployment path or a reviewed revert. Preserve unrelated later work and avoid rewriting main history. Verify the restored build, match start and export, then document the incident and both deployment SHAs.
