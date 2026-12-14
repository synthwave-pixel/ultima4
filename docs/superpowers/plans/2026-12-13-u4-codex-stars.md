# The Codex Vision in the Stars Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** In Remastered, the Codex's eleven questions break the dungeon and the interface away into a drifting starfield while the symbol's strokes glow like a vector screen, each right answer flashing its virtue's colour; the infinity symbol then glows among the stars, cycling the virtues' colours, and the return home drops back to the plain interface.

**Architecture:** The game's ending (`codex.ts`) tells the screen what happened through one new optional effect, `fx.codexStars(event)`. The screen hands each event to an overlay canvas laid over the game's (as `scanlines.ts` is) that animates stars, chunks, flashes and glow in device pixels. Everything the overlay needs that can be decided without a canvas - colours, glow levels, the chunk plan, the stroke and infinity masks, the stars - is pure code with tests.

**Tech Stack:** TypeScript, 2D canvas, Vitest (node environment), Vite dev server for the browser check.

**Spec:** `docs/superpowers/specs/2026-12-13-u4-codex-stars-design.md`

## Global Constraints

- Remastered only: `enhanced(g) && g.options.tiles === 'modern-pc'` (enhanced.ts). Every other look is unchanged, and emits no event.
- The game's canvas and its drawing are unchanged; the overlay draws over it, never into it, `pointer-events:none`, under the virtual controller (z-index 10), under Scanlines.
- The strokes are 1985's pictures' lit pixels (HONESTY ... COURAGE, `end.pictures[0..10]`; the infinity symbol `end.symbol`); nothing reads the Upgrade's files.
- Stars, glow and chunks are made by code at run time; no code or art is copied from the Shadertoy reference.
- The question text and the answer menu stay readable at every stage.
- Each flash is one rise and fall of about 330 ms; Humility (black) fades the whole screen to black and back instead.
- Every way out of the chamber hides and clears the overlay; nothing of it is saved.
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; stage explicit paths.

## Review Focus

- **The Pause menu over the chamber** (Start at a question): the player expects to see it. The overlay hides while the chamber's Pause menu is up and comes back on Resume - Task 4 pins the events.
- **A wrong answer, "not granted", or infinity failed**: the player is sent out to Britannia and expects the ordinary screen - Task 4 pins `end` on each exit.
- **The window resized or the phone rotated mid-chamber**: the overlay follows the game canvas exactly, as Scanlines does - Task 3's layout; checked in Task 5's browser pass.
- **Keyboard input's typed answers**: the letters typed into the covered text panel stay readable - Task 3's text pass-through; checked in Task 5.
- **Scanlines on**: the bands lie over the stars, not under - Task 3's insertion order; checked in Task 5.

---

### Task 1: The vision's model (pure)

**Files:**
- Create: `web/src/u4/game/codexStars.ts`
- Test: `web/tests/u4/codexStars.test.ts`

**Interfaces:**
- Consumes: `Indexed` pictures (`web/src/u4/data/pictures.ts readPicture`), the view square `VIEW = [8, 8, 0xb7, 0xb7]` (codex.ts).
- Produces:
  - `export const STARS_VIEW = { x: 8, y: 8, w: 176, h: 176 }` (the view in screen pixels, 320x200).
  - `export type CodexStarsEvent =`
    `| { kind: 'start' }` (questions begin) `| { kind: 'answer'; q: number; strokes: Uint8Array }` (q 0-10; `strokes` the union mask of pictures 0..q, 176x176, 1 = lit) `| { kind: 'whole' }` (infinity answered) `| { kind: 'infinity'; outline: Uint8Array; interior: Uint8Array }` (176x176 masks) `| { kind: 'hidden'; on: boolean }` (the Pause menu up/down) `| { kind: 'end' }`.
  - `export const starsShown = (g: GameCore): boolean` - Remastered as in Global Constraints.
  - `export function flashFor(q: number): number | 'dark'` - 0xRRGGBB. Virtues 0-7: blue 0x4070ff, yellow 0xffe048, red 0xff3a30, green 0x38d060, orange 0xff8a24, purple 0xa850ff, white 0xffffff, Humility `'dark'`; Truth 0x4070ff, Love 0xffe048, Courage 0xff3a30 (my call: the stones' colours as RGB; the principles' blue, yellow, red).
  - `export const CYCLE: readonly number[]` - the eight virtues' RGB in order, Humility as a dim 0x202028 (the spec: "a dim moment, not a hole").
  - `export function glowFor(stage: number): { halo: number; strength: number }` - stage 0 (the bare line before any answer) to 12 (whole): halo radius in screen pixels and 0-1 strength, both rising monotonically; stage 0 `{ halo: 0, strength: 0 }`, stage 12 at most `{ halo: 6, strength: 1 }`.
  - `export function viewMask(p: Indexed): Uint8Array` - the picture's lit pixels inside the view, 176x176.
  - `export function interiorOf(outline: Uint8Array, w: number, h: number): Uint8Array` - the unlit pixels not reachable from the mask's border through unlit pixels (4-connected flood fill from the edge).
  - `export interface Chunk { x: number; y: number; w: number; h: number; jag: number }` (screen pixels; `jag` a seed for its rough edge) and `export function chunkPlan(): Chunk[][]` - 13 stages (index = stage 0-12), each the chunks added at that stage; stage 0 empty.
  - `export const TEXT_PANEL: { x: number; y: number; w: number; h: number }` - the log's window in screen pixels (read its rectangle from the U4 screen layout the log's text window uses; the builder finds it in `text.ts`/`frame.ts`).

- [ ] **Step 1: Write the failing tests**

```ts
describe('the Codex vision model', () => {
  it('flashes each question in its colour, Humility dark', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7].map(flashFor)).toEqual([0x4070ff, 0xffe048, 0xff3a30, 0x38d060, 0xff8a24, 0xa850ff, 0xffffff, 'dark']);
    expect([8, 9, 10].map(flashFor)).toEqual([0x4070ff, 0xffe048, 0xff3a30]);
  });
  it('glows more at every stage, from none to the whole', () => {
    const g = Array.from({ length: 13 }, (_, s) => glowFor(s));
    expect(g[0]).toEqual({ halo: 0, strength: 0 });
    g.slice(1).forEach((x, i) => { expect(x.halo).toBeGreaterThanOrEqual(g[i].halo); expect(x.strength).toBeGreaterThan(g[i].strength); });
    expect(g[12].halo).toBeLessThanOrEqual(6);
    expect(g[12].strength).toBe(1);
  });
  it('takes a picture’s lit view pixels as its strokes', () => {
    const p = readPicture(data.files, 'honesty', 'ega');
    const m = viewMask(p);
    expect(m).toHaveLength(176 * 176);
    expect(m.some((v) => v === 1)).toBe(true);
    // every lit mask pixel is lit in the picture at the view's offset
    m.forEach((v, i) => v && expect(p.pixels[(8 + Math.floor(i / 176)) * p.width + 8 + (i % 176)]).not.toBe(0));
  });
  it('fills the infinity symbol’s two lobes and nothing outside it', () => {
    const outline = viewMask(readPicture(data.files, data.exe.end.symbol, 'ega'));
    const inside = interiorOf(outline, 176, 176);
    expect(inside[0]).toBe(0);
    expect(inside.reduce((a, v) => a + v, 0)).toBeGreaterThan(0);
    inside.forEach((v, i) => v && expect(outline[i]).toBe(0));
  });
  it('breaks the view first, the interface after, the text panel last, the same plan every time', () => {
    const plan = chunkPlan();
    expect(plan).toHaveLength(13);
    expect(plan[0]).toEqual([]);
    expect(chunkPlan()).toEqual(plan);
    const inView = (c: Chunk) => c.x >= 8 && c.y >= 8 && c.x + c.w <= 184 && c.y + c.h <= 184;
    const overlaps = (c: Chunk, r: typeof TEXT_PANEL) => c.x < r.x + r.w && r.x < c.x + c.w && c.y < r.y + r.h && r.y < c.y + c.h;
    plan.slice(1, 5).flat().forEach((c) => expect(inView(c)).toBe(true));
    plan.slice(0, 9).flat().forEach((c) => expect(overlaps(c, TEXT_PANEL)).toBe(false));
    expect(covered(plan.flat(), STARS_VIEW)).toBeGreaterThanOrEqual(0.95);
    expect(covered(plan.flat(), { x: 0, y: 0, w: 320, h: 200 })).toBeGreaterThanOrEqual(0.85);
  });
});
```

(`covered(chunks, rect)` is a test helper: the fraction of `rect`'s pixels inside any chunk's box.)

- [ ] **Step 2: Run to verify they fail**

Run: `cd web && npx vitest run --mode u4 tests/u4/codexStars.test.ts`
Expected: FAIL - module `codexStars.ts` not found.

- [ ] **Step 3: Implement `web/src/u4/game/codexStars.ts`** to the Interfaces above. `chunkPlan` is a fixed list (no randomness, or a seeded generator with a constant seed): stages 1-4 inside the view, 5-8 the view's remainder plus the frame and status panel, 9-12 the text panel and whatever is left.

- [ ] **Step 4: Run to verify they pass**

Run: `cd web && npx vitest run --mode u4 tests/u4/codexStars.test.ts`
Expected: PASS (5 tests).

- [ ] **Step 5: Commit**

```bash
git add web/src/u4/game/codexStars.ts web/tests/u4/codexStars.test.ts
git commit -m "Codex vision: its colours, glow, strokes, the infinity's lobes and the chunks' plan (Remastered)"
```

### Task 2: The starfield (pure parts)

**Files:**
- Create: `web/src/ui/starField.ts`
- Test: `web/tests/starField.test.ts`

**Interfaces:**
- Produces:
  - `export interface Star { x: number; y: number; z: number; bright: number; rgb: number }` (x, y in -1.5..1.5, z depth 0.5..2, bright 0-1, rgb 0xRRGGBB).
  - `export function makeStars(n: number, seed: number): Star[]` - deterministic; colours drawn from white, blue-white and red (most white or blue-white, a few red), brightness heavily skewed toward faint.
  - `export function starAt(s: Star, t: number, w: number, h: number): { x: number; y: number; r: number } | null` - the star's screen position and glow radius at time `t` seconds on a `w`x`h` canvas, the field turning and drifting slowly (a full turn takes minutes); null when off the canvas.
  - `export function drawStars(ctx: CanvasRenderingContext2D, stars: Star[], t: number, w: number, h: number): void` - each star a bright core, a soft radial glow and thin horizontal and vertical spikes, additive (`globalCompositeOperation = 'lighter'`); a faint grain behind.

- [ ] **Step 1: Write the failing tests**

```ts
describe('the starfield', () => {
  it('makes the same stars from the same seed, mostly faint, white, blue-white and a few red', () => {
    const a = makeStars(300, 7);
    expect(makeStars(300, 7)).toEqual(a);
    expect(a.filter((s) => s.bright < 0.2).length).toBeGreaterThan(200);
    expect(a.some((s) => (s.rgb >> 16) > (s.rgb & 0xff) + 0x40)).toBe(true); // a red one
  });
  it('drifts slowly: a star moves a little in a second and stays on a full-screen canvas mostly', () => {
    const s = makeStars(300, 7);
    const moved = s.map((x) => [starAt(x, 0, 1000, 600), starAt(x, 1, 1000, 600)]).filter(([a, b]) => a && b) as { x: number; y: number }[][];
    expect(moved.length).toBeGreaterThan(150);
    moved.forEach(([a, b]) => expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(15));
  });
});
```

- [ ] **Step 2: Run to verify they fail**

Run: `cd web && npx vitest run tests/starField.test.ts`
Expected: FAIL - module not found.

- [ ] **Step 3: Implement `web/src/ui/starField.ts`** to the Interfaces (a small seeded generator such as mulberry32; perspective projection by `z` with a slowly turning, slowly wandering camera).

- [ ] **Step 4: Run to verify they pass**

Run: `cd web && npx vitest run tests/starField.test.ts`
Expected: PASS (2 tests).

- [ ] **Step 5: Commit**

```bash
git add web/src/ui/starField.ts web/tests/starField.test.ts
git commit -m "A drifting starfield of our own, for the Codex's vision"
```

### Task 3: The overlay and the effect

**Files:**
- Create: `web/src/ui/codexStarsOverlay.ts`
- Modify: `web/src/game/io.ts` (Effects: one optional member), `web/src/ui/screen.ts` (the effect, near `dungeonTint` ~line 1026; `QUIET_EFFECTS` line 79)
- Test: `web/tests/codexStarsOverlay.test.ts`

**Interfaces:**
- Consumes: Task 1's `CodexStarsEvent`, `flashFor`, `CYCLE`, `glowFor`, `chunkPlan`, `TEXT_PANEL`, `STARS_VIEW`; Task 2's `makeStars`, `drawStars`.
- Produces:
  - In `io.ts` Effects: `codexStars?(e: CodexStarsEvent): void;` (import the type from `../u4/game/codexStars.ts` as a type-only import).
  - `export interface StarsState { stage: number; strokes: Uint8Array | null; flash: { colour: number | 'dark'; at: number } | null; infinity: { outline: Uint8Array; interior: Uint8Array } | null; hidden: boolean; on: boolean }` and `export function nextState(s: StarsState, e: CodexStarsEvent, now: number): StarsState` - pure: `start` turns on at stage 0; `answer q` sets stage q+1, strokes, and the flash `flashFor(q)` at `now`; `whole` stage 12 with a white flash; `infinity` keeps stage 12 and sets the masks (strokes cleared); `hidden` sets hidden; `end` returns the off state.
  - `export class CodexStarsOverlay { constructor(target: HTMLCanvasElement); event(e: CodexStarsEvent): void }` - created by the screen at the first event (so it is inserted right after the game canvas, before the Scanlines canvas, which then paints over it), `position:absolute; z-index:1; pointer-events:none`, laid out over the game canvas in device pixels exactly as `ScanlineOverlay.layout` does (ResizeObserver and window resize). While `on && !hidden` it runs a `requestAnimationFrame` loop, else stops and hides. Each frame, in screen-to-canvas scale (320x200 to the canvas): clip to the union of the chunks of stages 1..stage, fill black, `drawStars`, and in the text panel's chunks draw the game canvas over the stars with `globalCompositeOperation = 'lighten'` (its light letters stay, its black lets the stars through); then, unclipped, the strokes mask (or the infinity outline) as white lines with `glowFor(stage)`'s halo (shadowBlur), additive; the infinity interior filled with the same glow in `CYCLE`'s colours, blending from one to the next over about 1.5 s each; then the flash - a full-canvas wash of the colour (or black for `'dark'`) whose alpha rises and falls over 330 ms. The game canvas itself is never drawn to.
  - Screen: `codexStars: (e) => (this.stars ??= new CodexStarsOverlay(this.canvas)).event(e)`, and `'codexStars'` added to `QUIET_EFFECTS` (it draws nothing on the game canvas).

- [ ] **Step 1: Write the failing test of the state**

```ts
describe('the Codex vision’s state', () => {
  const off = nextState(undefined as never, { kind: 'end' }, 0);
  it('turns on at the start, steps a stage and flashes at each answer, and is gone at the end', () => {
    let s = nextState(off, { kind: 'start' }, 0);
    expect(s).toMatchObject({ on: true, stage: 0, flash: null });
    const m = new Uint8Array(176 * 176);
    s = nextState(s, { kind: 'answer', q: 7, strokes: m }, 50);
    expect(s).toMatchObject({ stage: 8, strokes: m, flash: { colour: 'dark', at: 50 } });
    s = nextState(s, { kind: 'whole' }, 90);
    expect(s).toMatchObject({ stage: 12, flash: { colour: 0xffffff, at: 90 } });
    s = nextState(s, { kind: 'hidden', on: true }, 95);
    expect(s.hidden).toBe(true);
    expect(nextState(s, { kind: 'end' }, 99)).toEqual(off);
  });
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `cd web && npx vitest run --mode u4 tests/codexStarsOverlay.test.ts`
Expected: FAIL - module not found.

- [ ] **Step 3: Implement `nextState` and `CodexStarsOverlay` in `web/src/ui/codexStarsOverlay.ts`; add the Effects member in `io.ts`; the screen's effect and `QUIET_EFFECTS` in `screen.ts`.** `nextState(undefined, …)` must accept a missing state (returns the off state for `end`).

- [ ] **Step 4: Run to verify it passes, and the types**

Run: `cd web && npx vitest run --mode u4 tests/codexStarsOverlay.test.ts && npx tsc --noEmit`
Expected: PASS (1 test); tsc exit 0.

- [ ] **Step 5: Commit**

```bash
git add web/src/ui/codexStarsOverlay.ts web/src/game/io.ts web/src/ui/screen.ts web/tests/codexStarsOverlay.test.ts
git commit -m "The Codex vision's overlay: stars through the chunks, the strokes' glow, the flashes (Remastered)"
```

### Task 4: The ending tells the overlay, and the corridor behind the Codex

**Files:**
- Modify: `web/src/u4/game/codex.ts` (`drawChamber`, `codexChamber`'s loop and `finally`, `ending`)
- Test: `web/tests/u4/codex.test.ts` (a new `describe('the vision in the stars (Remastered)')`)

**Interfaces:**
- Consumes: Task 1's `starsShown`, `viewMask`, `interiorOf`, `CodexStarsEvent`; Task 3's `fx.codexStars`; `corridorOf`, `drawCorridor` (corridorView.ts).
- Produces (all only when `starsShown(g)`):
  - The chamber state gains `corridor: boolean`, set true after "Passage is granted"'s `clearView`; `drawChamber` then draws `drawCorridor(g, corridorOf(g)!, 0)` into the view instead of the black fill when `corridorOf(g)` is not null (black as now when it is), then the pictures as now.
  - `start` after "granted"'s clear; after each right answer's `show`, `answer` with `q` and the union of `viewMask(end.pictures[0..q])`; `whole` when infinity is answered; in `ending`, after `show(g, end.symbol)`, `infinity` with `viewMask` of the symbol and its `interiorOf`; `end` at the `clearView` before the return-home page (`end.ending[VOICE_PAGES]`) and in `codexChamber`'s `finally` (every exit; a second `end` is harmless).
  - Around the chamber's Pause menu (the `g.play.pause` wrapper in `codexChamber`): `hidden on:true` before, `hidden on:false` after.

- [ ] **Step 1: Write the failing tests**

```ts
describe('the vision in the stars (Remastered)', () => {
  const remasteredOn = (g: U4Game) => { g.options.tileSet = 'standard'; g.options.tiles = 'modern-pc'; };
  it('starts after the Word, steps at each answer with the strokes so far, and goes at the return home', async () => {
    vi.stubGlobal('location', { reload: vi.fn() });
    try {
      const { g, p, use } = atCodex();
      remasteredOn(g);
      const events: CodexStarsEvent[] = [];
      p.fx.codexStars = (e) => void events.push(e);
      script(g, p, [...RIGHT(), ...Array<number>(11).fill(Pad.A)]);
      await ranOut(useItem(g, use, 'stones'));
      expect(events.map((e) => e.kind)).toEqual(['start', ...Array(11).fill('answer'), 'whole', 'infinity', 'end', 'end']);
      events.filter((e) => e.kind === 'answer').forEach((e, q) => {
        expect(e.q).toBe(q);
        const want = new Uint8Array(176 * 176);
        for (const name of end.pictures.slice(0, q + 1)) viewMask(readPicture(data.files, name, 'ega')).forEach((v, i) => (want[i] |= v));
        expect(e.strokes).toEqual(want);
      });
    } finally { vi.unstubAllGlobals(); }
  });
  it('ends the vision when a question is failed', async () => { /* wrong answer at the 3rd question: kinds ['start','answer','answer','end'] */ });
  it('hides it under the Pause menu and brings it back on Resume', async () => { /* Start at the 6th question, Resume: ['hidden' on true, 'hidden' on false] between the 5th and 6th answers */ });
  it('sends nothing in Retro or any look but Remastered', async () => { /* g.options.tileSet = 'classic' (or tiles 'pc-ega'): events stay [] */ });
});
```

(The three sketched tests follow the first one's shape with the scripts the existing tests use: `RIGHT()`'s answers cut short with a wrong pick for the failure, `Pad.Start, 'Resume'` for the Pause menu as in 'builds the symbol, never clearing between'.)

- [ ] **Step 2: Run to verify they fail**

Run: `cd web && npx vitest run --mode u4 tests/u4/codex.test.ts -t "vision in the stars"`
Expected: FAIL - no events (`[]`).

- [ ] **Step 3: Implement the Produces above in `web/src/u4/game/codex.ts`.**

- [ ] **Step 4: Run the Codex tests, all of them**

Run: `cd web && npx vitest run --mode u4 tests/u4/codex.test.ts`
Expected: PASS, the existing tests unchanged (they run in Retro/without `codexStars`).

- [ ] **Step 5: Commit**

```bash
git add web/src/u4/game/codex.ts web/tests/u4/codex.test.ts
git commit -m "The Codex's chamber in Remastered: the corridor behind the strokes, the vision told each answer, the infinity, the way home"
```

### Task 5: In the browser, and the whole suite

**Files:** none new (fixes go to the task that owns the code).

- [ ] **Step 1: Play it.** Dev server on a free port (`npx vite --port 5295 --strictPort` in `web/`, not the owner's 5290/5291), game muted, Look Remastered, import `showcase4/16-codex.json`, Use the stones and answer all. Screenshot (with the overlay: composite the overlay canvas over the game canvas, as the clip recorder's composite.js does) after answers 1, 4, 8, 11, at infinity's symbol, and at the stone circle.
Expected: the first stroke floats before the corridor; each answer flashes its colour (Humility fades dark); chunks show stars, first in the view, then the frame and status, the text panel last with its words still readable; the infinity's outline white and its interior cycling colours over drifting stars; the stone circle on the plain interface.

- [ ] **Step 2: The Review Focus by hand.** Start at a question (the Pause menu is plain and visible; Resume brings the vision back); resize the window mid-chamber; Scanlines on (bands over the stars); Keyboard input (typed letters readable in a covered panel); a wrong answer (out in Britannia, no overlay).
Expected: each as described.

- [ ] **Step 3: The whole suite and the checks**

Run: `cd web && npx vitest run && npx vitest run --mode u4 && npx tsc --noEmit && npx eslint . ../desktop/*.cjs ../mobile/*.cjs && npx prettier --check .`
Expected: all pass, exit 0.

- [ ] **Step 4: Commit any fixes** (each in the task's own words), then report with the screenshots.
