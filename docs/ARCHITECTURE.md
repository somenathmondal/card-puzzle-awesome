# Architecture

## Prime directive: decouple math from rendering

Project Cardscape follows a **Web-First, Port-Later** strategy. The single most
important architectural rule, stated by the brief, is that **all matrix/game
math must be decoupled from UI rendering** so it ports to Unity C# without a
rewrite.

We enforce that with a strict layering and a one-way dependency rule:

```
        ┌─────────────────────────────────────────────┐
        │ main.ts            (DOM wiring)               │
        └──────────────────────┬──────────────────────┘
                               │
        ┌──────────────────────▼──────────────────────┐
        │ app/game.ts        (composition root)         │
        └───────┬───────────────────────────┬──────────┘
                │                           │
   ┌────────────▼─────────┐     ┌───────────▼───────────┐
   │ render/  (Canvas 2D) │     │ input/ (Pointer/touch) │
   └────────────┬─────────┘     └───────────┬───────────┘
                │                           │
        ┌───────▼───────────────────────────▼──────────┐
        │ core/   PURE math — no DOM, no canvas, no I/O  │
        │  types · grid · slicing · rng · swap · cluster │
        │  · puzzle                                      │
        └───────────────────────────────────────────────┘
```

**Dependency rule:** arrows point downward only. `core/` imports nothing from
the layers above it and never references `window`, `document`, a canvas, or an
event. This is verified implicitly by the test suite running in a Node
(non-DOM) environment — if anything in `core/` touched the DOM, the tests would
fail to run.

## Layer responsibilities

| Layer | Knows about | Never touches |
|-------|-------------|---------------|
| `core/` | numbers, arrays, the game model | DOM, canvas, events, time, `Math.random` |
| `render/` | a 2D context, the layout, `devicePixelRatio` | game rules, input |
| `input/` | Pointer Events, the layout | game rules, rendering |
| `app/` | composes the three; owns `PuzzleState` | low-level drawing/eventing |

`render/layout.ts` is the only shared contract between `render/` and `input/`:
one computes cell→pixel, the other pixel→cell, from the same `BoardLayout`, so
they can never disagree about where a tile is.

## State model

`PuzzleState` is **immutable**. Every transition (`applySwap`, `createShuffled`)
returns a new state object. Benefits: trivial undo/history, no aliasing bugs,
and a model that maps directly to a C# value/record type.

The board is a **permutation**: `board[cell] = tileId`. A tile's id *is* its
solved index (`row*cols + col`), so "where does this tile belong?" needs no
lookup table — pure arithmetic recovers its solved (row, col). The solved state
is the identity permutation.

## Cluster-snapping (the core mechanic)

A **correct edge** joins two board-adjacent cells whose tiles are also
solution-adjacent *in that same direction*. Correct edges are unioned with
**union-find** into clusters. A cluster is a locked, draggable block; one
cluster spanning the whole board ⇒ solved. See `core/cluster.ts`.

A `withinSnapThreshold` Euclidean helper lives alongside it for a future
free-floating (non-grid) jigsaw variant, keeping all snapping math in one place.

## Phase 2: the Unity port map

Because `core/` is pure, the port is mechanical:

| Web (Phase 1) | Unity (Phase 2) |
|---------------|-----------------|
| `SliceRect {sx,sy,sw,sh}` | `Sprite.Create(texture, new Rect(sx,sy,sw,sh), pivot)` |
| `ctx.drawImage(img, s…, d…)` | `SpriteRenderer` on a tile GameObject |
| `Board: number[]` permutation | `int[]` permutation |
| `DisjointSet` (parent/rank arrays) | identical `int[]` union-find |
| `PointerInput` (Pointer Events) | Unity Input System: 2D raycasts + Pointer events |
| immutable `PuzzleState` | a C# record / model class |
| cluster = shared union-find root | matching tiles re-parented under a shared GameObject transform |
| `mulberry32` seeded RNG | same arithmetic on a `uint` state |

The entire `core/` folder translates class-for-class and function-for-function;
only `render/`, `input/`, and `app/` are re-authored against Unity APIs.
