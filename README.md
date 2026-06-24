# Cardscape

A mobile-first picture-puzzle game. Slice an image into an R×C grid, scramble
it, then swap tiles until neighbouring pieces lock into clusters and the picture
is whole again.

This is **Phase 1: the web prototype** — vanilla TypeScript + HTML5 Canvas, zero
auth, zero backend. The game logic is a pure, decoupled math suite designed to
port cleanly to **Phase 2: Unity** (see [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)).

## Quick start

```bash
npm install
npm run dev      # http://localhost:5173  (also exposed on your LAN for phone testing)
npm test         # run the core math suite (Vitest)
npm run build    # typecheck + production bundle to dist/
```

Open the dev URL on your phone (same Wi-Fi) — the board is touch-first and the
same code works with a mouse on desktop.

## How to play

- **Tap** a tile, then **tap** another to swap them.
- Or **drag** a tile onto another to swap.
- When adjacent tiles are correctly placed relative to each other they lock into
  a **cluster** (outlined in green). Solve the whole picture to win.

## The three core mechanics (PDF §2)

| Mechanic | Module | What it does |
|----------|--------|--------------|
| **A. Dynamic image slicing** | `src/core/slicing.ts` | Partitions any image into an R×C grid of source rects, gap-free even when dimensions don't divide evenly. |
| **B. Grid-based swapping** | `src/core/swap.ts` | Pure permutation transforms; immutable, undo-friendly. |
| **C. Cluster-snapping logic** | `src/core/cluster.ts` | Union-find over "correct edges" — detects when tiles lock into draggable blocks. Built first, per the brief. |

## Project layout

```
src/
  core/      pure, DOM-free math suite  ← ports to Unity C# verbatim
    types.ts      domain types (Vec2, GridSpec, SliceRect, Board, ClusterInfo)
    grid.ts       index ↔ (row,col), neighbours, adjacency
    slicing.ts    image → source rects
    rng.ts        seeded shuffle (deterministic)
    swap.ts       permutation swaps
    cluster.ts    union-find cluster-snapping + proximity helper
    puzzle.ts     immutable PuzzleState aggregate (public surface)
  render/    Canvas layer (the only code that touches a 2D context)
  input/     unified pointer/touch gesture wrapper (mobile-first)
  app/       Game controller (composition root)
  main.ts    DOM wiring
tests/core/  Vitest unit tests for every core module
docs/        ARCHITECTURE.md + ROADMAP.md
```

The golden rule: **`src/core/` never imports from `render/`, `input/`, `app/`,
or the DOM.** That boundary is what makes the Unity port mechanical rather than
a rewrite.

## Status

Phase 1 core mechanics + playable web prototype are in place. See
[`docs/ROADMAP.md`](docs/ROADMAP.md) for what's next.
