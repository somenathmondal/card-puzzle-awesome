# Roadmap

## Phase 1 — Web prototype (current)

### Done
- [x] Project scaffold: Vite + TypeScript + Vitest, mobile-first HTML shell.
- [x] **Core math suite** (pure, DOM-free, Unity-portable):
  - [x] Dynamic image slicing — gap-free R×C partition (`core/slicing.ts`).
  - [x] Grid-based swapping — immutable permutation transforms (`core/swap.ts`).
  - [x] **Cluster-snapping** — union-find over correct edges (`core/cluster.ts`).
  - [x] Seeded RNG, grid index math, immutable `PuzzleState` aggregate.
- [x] Unit tests covering every core module.
- [x] Canvas renderer with `devicePixelRatio` scaling + cluster outlines.
- [x] Unified pointer/touch input (tap-to-swap + drag-to-swap).
- [x] Responsive shell, grid picker (3×3 … 4×6), shuffle, win detection.

### Next (Phase 1 polish)
- [ ] **Custom images** — let the player pick a photo (`<input type=file>` →
      `createImageBitmap`); slicing/render math already supports any source.
- [ ] **Draggable cluster blocks** — move a whole locked cluster as one unit
      (core hook: extend `swap` to a cluster-aware block move).
- [ ] Snap animation + haptics (`navigator.vibrate`) on cluster lock.
- [ ] Move counter / timer / best-score persisted in `localStorage`.
- [ ] Solvability-preserving shuffle difficulty tiers.
- [ ] Free-floating jigsaw mode using `withinSnapThreshold` (already in core).
- [ ] PWA manifest + service worker for installable offline play.
- [ ] CI: run `npm test` + `npm run build` on push.

## Phase 2 — Unity port

- [ ] New Unity 2022.3 LTS project; translate `core/` class-for-class to C#
      (see the port map in [ARCHITECTURE.md](ARCHITECTURE.md)).
- [ ] Reimplement `render/` with `SpriteRenderer` + `Sprite.Create` sub-rects.
- [ ] Reimplement `input/` with the Unity Input System (2D raycasts).
- [ ] Re-parent matched tiles under a shared GameObject transform on snap.
- [ ] Build targets: Android, iOS, WebGL.

## Guardrails
- `core/` stays pure — no DOM, no `Math.random` (use `core/rng`), no time.
- Every core change ships with a test.
- Keep render/input talking to core only through `PuzzleState` + `BoardLayout`.
