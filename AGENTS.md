# Notes for anyone changing the interface

## Nothing moves while a match is played (Toma's rule)

On the playmat, no part of the interface may change place or size because of an action, a turn change, a message, an effect or the end of the match. This applies to every new feature.

- Text that changes gets a box of fixed size. The heading always reserves two lines, even when the second one is empty. Longer text is cut with an ellipsis. Never shrink text to make it fit.
- A control that comes and goes keeps its space (`visibility:hidden`, not `display:none`).
- Panels, rows, the Bench, the Active Spots, the piles, the Prizes, the hand and the move log keep their size at every stage, including Knock Outs and the end-of-match reveal.
- The mat never shakes. Effects are drawn on top of it and must not affect its layout.
- Pop-ups and expanded cards float above the mat; they never push it.
- Before releasing, play a full match and compare the position of each part before, during and after actions, on a desktop window, an upright phone and a sideways phone.

## Where things are

- `index.html`: rules engine, Yami, saved data and the page markup. The first `<script>` tag must stay the engine, because tests and scripts read it that way.
- `assets/hub-nav.*`: the shared menu (also used by `pokedex.html`).
- `assets/hub-redesign.*`: the playmat layout, the expanding cards and the LED board.
- `assets/hub-theme.css`: every colour of version 3, for Night and Day, plus the font. Never write a fixed colour elsewhere: use the `--ui-*` and `--mat-*` names, and look at the result in both moods.
- `assets/hub-mood.js`: the Night/Day switch (`html[data-mood]`, saved as `tomtomHub.mood`). Any button with `data-mood-switch` works.
- `assets/pokedex-groups.js`: Pokémon linked without evolving into each other (genies, Regis, starters...). One line per group; `tests/pokedex-import.test.cjs` checks them.
- `assets/battle-fx.js` and `battle-fx.css`: the attack banner and what an attack looks like. A beam only for an attack that deals damage (to each Pokémon hit); any other attack shows its effect where it happens (`purpose()` sorts them by effect type, then by text). When a new kind of attack is added, check that `purpose()` describes it well.
- `assets/hub-stadium.js`: draws the stadium behind the menus (`stands`) and the playmat table (`table`): Yami's half in soft rose, Toma's in soft blue, the pitch between them, and the bar that lights up on the side that plays. Keep these colours pastel. There is no crowd. `assets/hub-v3.css`: the version 3 look of the pages and the playmat, loaded last.
- `pokedex.html`, `assets/pokedex.js`, `assets/pokedex.css`, `assets/pokedex-v3.css`: the Pokédex. Ease of use comes before looks, and no existing feature may be lost. From 1180px wide the chosen Pokémon opens in `#speciesPane` beside the list; below that it replaces the list. `shared-collection.html` is the public page behind a share link, for friends: read only, never tags, notes or prices. It uses the same styles and class names (`assets/shared-collection.*` adds the Showcase and the large card), so check it after changing the Pokédex styles.
- `assets/hub-pages.*`: Play, New match, the deck picker, Decks, Cards, Stats and Campaign.
- These layers wrap functions from `index.html` by name (for example `renderCardActionMenu`, `renderLog`, `renderDeckLibrary`, `setView`). Keep those names, or update the wrappers together with them. Listeners inside `index.html` that hold a direct reference to a function bypass the wrappers.
- Raise the `?v=` number of an asset when it changes, so browsers load the new file.
- Online duels (`?duel=`) keep the earlier playmat: the new layers only run when `<html>` has `data-hub-ui`.
- `assets/pokedex-add.js`: the Add card and Edit card windows (destination buttons, variant tiles, two steps). It only presents the selects and buttons in `pokedex.html`; `assets/pokedex-scan.js` and `assets/pokedex.js` still do the work.
- Cards in hand show their top part (computer and upright phone); on a computer a card lifts when pointed at. The strip `#handCards` is taller than it looks and lets clicks through. The Bench and the piles show full cards. A Trainer being played stays on the mat in `.played-spot` until its effect is done (`recordPlayedCard`, `queueCommittedCardMovements` and `showNextPlaymatEffect` are wrapped in `hub-redesign.js`).
- Speed matters on phones: `cleanCardKey` and `normalizeCollectorNumber` keep their answers, and `#matStadium` and `#hubScene` have their own layer. Animate only `transform` and `opacity` there, and never let an effect run while nothing happens: idle effects made a computer lag.
- Yami keeps the picture `assets/yami-lobby.webp`. Card art, characters and logos drawn for the app must be original, never copies of official Pokémon material.
- Sync (`assets/library-sync.js`, `assets/pokedex-sync.js`): always ask `readRevisions()` before downloading a full copy. The free Supabase plan allows 5 GB of downloads a month and the collection alone is over 5 MB. Card pictures are in the public `card-images` bucket of the same project; links to the earlier Lovable app are rewritten when read.
- Japanese key words (`assets/japanese.js`, `japanese-names.js`, `japanese.css`): a display layer that swaps the game's key words for the Japanese ones of Kotoba Quest, with furigana, after the page has written its English text. Only key words, attacks, Abilities and Pokémon, not whole sentences. The engine, saved data and Yami keep the English names: never translate those. One line per word in `LIST`; `later` marks words not in use yet. A new card needs its printed Japanese names in `japanese-names.js` (never a home-made translation); `tests/japanese.test.cjs` checks the starter library. Furigana takes no room, so nothing moves. Do not read `textContent` of a visible text to decide something: it may be Japanese and include the reading.
- App version: 2.5 since 30 December 2026 (Toma's numbering; "version 3" is the name of the design). It is shown beside the name on the main screen, read from `.hub-version` in `index.html`. When it changes, replace the number in `index.html` (3 places, `hubVersion` of the recordings included) and in the tests that check it.
- Ask Toma before any change that could delete or rewrite saved decks, results or the collection.
- One print per card (`SINGLE_PRINTS` in `index.html`): Toma keeps a single print of Boss's Orders (MC 760), Professor's Research (S8a 29) and Judge (SV9a 83). Saved, synced, pasted and starter decks are rewritten to it, the other prints leave the card library, and the lists Yami recognises follow the same choice. To add a card, add one line there. The tests check every print unless they ask for `singlePrints:true`.
- `registerExactPrint`: an evolved Pokémon is a Stage 1 unless `stage:'Stage 2'` is written. Rare Candy refuses a Stage 2 that was registered without it.
- Forfeit offers (31 December 2026), `YAMI_FORFEIT` in `index.html`: `yamiWinningChance` rates the board from what is visible. Yami offers to concede at the end of his turn, once everything he could play is played, and proposes to stop at the start of his turn when Toma cannot come back, never when he can win at once. From turn 9 (both players counted), and again three rounds after a refusal. "Ask Yami to concede" is in the match menu, on Toma's turn. Not in practice lines or online duels.
