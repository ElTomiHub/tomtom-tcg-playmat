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
- `assets/hub-pages.*`: Play, New match, the deck picker, Decks, Cards, Stats and Campaign.
- These layers wrap functions from `index.html` by name (for example `renderCardActionMenu`, `renderLog`, `renderDeckLibrary`, `setView`). Keep those names, or update the wrappers together with them. Listeners inside `index.html` that hold a direct reference to a function bypass the wrappers.
- Raise the `?v=` number of an asset when it changes, so browsers load the new file.
- Online duels (`?duel=`) keep the earlier playmat: the new layers only run when `<html>` has `data-hub-ui`.
