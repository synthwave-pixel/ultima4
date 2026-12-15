# A list that redraws the screen under it, and a box over the one before — working notes

2026-12-15. Ultima IV's Classic Look question (after Thine Adventure, at a new game): each look is shown as the bar
reaches it, and its box sits over Thine Adventure's. Two seams in the shared menu that Ultima IV uses and Ultima V does
not; no behaviour change for Ultima V. No upstream PR made.

## The problem

- A list's watcher (`GameCore.choiceWatch`) is told where the bar is after the list is drawn. A watcher that changes
  the look and draws the screen again under the list would wipe the list, and its letters would be a look behind.
- A boxed list at the title too tall for the room above the title's box is centred on the screen. The Look, taller
  than Thine Adventure, sat lower than it, over its foot, and left part of itself behind when backed out of.

## The design

- `game/gameCore.ts choiceWatch` may return `true`: it drew the screen again under the list. `game/menu.ts choose`
  then frames the list and draws its lines again.
- `choose(..., boxed: boolean | 'over')`: `'over'` passes `over` to `box` and `framedBox`. At the title, the box then
  starts from the top row of the box framed before it (`framedTop`, kept by `framedBox`), where it fits on the screen
  from there; otherwise it is placed as before.

## Ultima IV's side

`u4/game/presets.ts askClassicLook(g, redraw)` watches the Look list. When the bar reaches a look other than the one
in use, it sets `options.tiles`, calls `hooks.applyOptions`, and calls `redraw`. On B it puts the look it began with
back and redraws. `u4/game/newGame.ts` passes a `redraw` that draws the title again (`TitleBox.redraw`), then the
name question and the name.
