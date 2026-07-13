# Architecture Brief: Cardscape → Store-Grade Game

**Status:** Proposed · **Author:** architecture session 2026-07-13 · **Builds on:** [ARCHITECTURE.md](ARCHITECTURE.md), [ROADMAP.md](ROADMAP.md)

## Problem Statement

Cardscape is a working single-screen web prototype: one hardcoded sample image, a grid picker, shuffle, win detection. To compete with picture-puzzle games on the App Store / Play Store it needs **hundreds of levels across themed packs with a difficulty curve**, a progression meta-game (stars, unlocks, daily puzzle, hints), persistence, native packaging, monetization hooks, and a content pipeline that lets levels be authored as data — not code. The architecture must preserve the repo's prime directive (pure `core/`, one-way dependencies) so the game logic stays testable and portable.

## Scope

**In scope:**
- Levels/themes as versioned data (bundled + CDN-delivered packs)
- Difficulty model with computed par and star thresholds
- Screen system, progression meta, save system, daily puzzle
- Native shell (Capacitor), services layer (ads/IAP/analytics/haptics behind interfaces)
- Content authoring/validation tooling

**Out of scope (for now):**
- Custom backend / accounts / multiplayer — static CDN + platform cloud save only
- Unity port — kept open as an escape hatch (port map in ARCHITECTURE.md stays valid)
- User-generated content sharing

## Platform Decision: Capacitor, not Unity

The roadmap's Phase 2 says Unity, but that was written when "port later" was the only path to stores. Recommendation: **wrap the existing web app in Capacitor.**

| | Capacitor | Unity |
|---|---|---|
| Code reuse | ~100% (core + render + input) | core only, rewrite render/input/app in C# |
| Content iteration | levels are JSON+images, hot-deployable via CDN | rebuild/re-review for bundled content changes |
| Perf ceiling | Canvas 2D — fine for a grid swap puzzle at 60fps with tile caching | higher, but this game doesn't need it |
| Native SDKs (ads, IAP, haptics) | mature Capacitor plugins | best-in-class |
| Team cost | one TS codebase | two codebases during transition |

A 2D tile-swap puzzle does not stress Canvas. If profiling on low-end Android ever proves otherwise, `core/` is untouched and the Unity map still applies. **Trade-off accepted:** slightly less "native juice" (particles, shaders) in exchange for one codebase and live content updates.

## Component Breakdown

| Component | Location | What Changes | Risk |
|-----------|----------|-------------|------|
| Core math | `src/core/` | Almost none. Add `parSwaps()` (see Difficulty) and bounded scramble to `rng`/`swap`. Stays pure. | Low |
| Meta logic | `src/meta/` **(new)** | Pure progression: star calc, unlock rules, daily seed, hint wallet. Same purity rules as core. | Low |
| Content | `src/content/` **(new)** | `LevelSpec`/`PackManifest` schema, loader, pack cache, catalog sync | Med |
| Screens | `src/screens/` **(new)** | Home, pack shelf, level select, game, results, settings. Lightweight stack router; no framework needed at this size | Med |
| Services | `src/services/` **(new)** | Interfaces + web no-op impls + Capacitor impls: `Storage`, `Analytics`, `Ads`, `Iap`, `Haptics`, `RemoteContent` | Med |
| Renderer | `src/render/` | Per-tile offscreen bitmap cache, snap/win animations, theme skinning | Med |
| Tooling | `tools/` **(new)** | Node CLI: validate manifests, resize/compress images (device-tiered), compute par, generate thumbnails, emit catalog | Low |
| Native shell | `ios/`, `android/` **(new)** | Capacitor project, icons/splash, store metadata | Med |

## Content Model (the real product surface)

Levels are data. A theme pack is a folder of images plus a manifest:

```ts
// src/content/schema.ts
interface LevelSpec {
  id: string;                      // "jungle-012"
  ordinal: number;                 // position within pack
  image: string;                   // path within pack; credit in pack meta
  grid: { rows: number; cols: number };
  scramble: { seed: number; swaps?: number };  // swaps bounds par for easy levels
  mechanics?: {
    preview: 'always' | 'peek' | 'none';       // reference image visibility
    moveLimit?: number; timeLimit?: number;
    mode?: 'swap' | 'free-float';              // free-float uses withinSnapThreshold
  };
  stars: { three: number; two: number };       // move thresholds; one star = any finish
}

interface PackManifest {
  id: string; title: string; version: number;
  theme: { palette: string; bgm?: string };
  license: { source: string; attribution?: string };
  levels: LevelSpec[];
}

// CDN root: catalog.json
// { catalogVersion, packs: [{ id, version, url, sizeBytes, minAppVersion, bundled }] }
```

- **Bundled packs** (first ~60 levels) ship in the binary → first launch works offline.
- **Remote packs** download on demand, cached via Capacitor Filesystem (native) / Cache Storage (web). Versioned; a pack update is a manifest bump, no app release.
- Determinism: `mulberry32` is integer arithmetic — same seed replays identically on every platform, which also enables the daily puzzle and "retry same scramble".

## Difficulty Model

Because the board is a permutation, **minimum swaps to solve = n − (number of cycles)** — computable exactly, no solver needed. This gives:

- `parSwaps(board)` in `core/` — exact par per generated scramble.
- **Easy tiers:** scramble by applying `k` random transpositions from solved (`par ≤ k`) instead of full shuffle.
- **Star thresholds derived, not hand-tuned:** e.g. 3★ ≤ par + ceil(0.15·par), 2★ ≤ 2·par. The `tools/` CLI computes and bakes these into each `LevelSpec`; hand-override allowed.
- Difficulty score for curve planning: `D = f(rows·cols, par/n, preview mode, move/time limits)`. Hundreds of levels get sequenced by D, mechanics unlock progressively (peek preview ~level 30, move limits ~level 60, free-float mode as a late-game pack).

## Data Flow

```
catalog.json (CDN) → RemoteContent service → pack cache → content/loader
        → LevelSpec → core.createShuffled(seed) → PuzzleState
game events (swap/win) → app/game.ts → meta/ reducer (stars, unlocks, wallet)
        → Storage service (debounced, versioned SaveV1) 
        → Analytics service (level_start / level_win / hint_used / pack_download)
```

Save schema `SaveV1 { schema: 1, progress: Record<levelId, {stars, bestMoves, bestTimeMs}>, wallet, settings }` — every future change bumps `schema` and ships a migration in `src/services/storage/migrations.ts`.

## Failure Modes

| Component | What Can Fail | Impact | Mitigation |
|-----------|--------------|--------|------------|
| CDN catalog/pack fetch | offline, 404, version skew | can't start new packs | bundled packs always playable; stale-while-revalidate catalog; `minAppVersion` gate |
| Save storage | corruption, schema drift | lost progress = uninstall | versioned schema + migrations; write-then-swap; periodic backup slot |
| Image decode | OOM on 4-8MP images, low-end Android | crash | `createImageBitmap` with `resizeWidth` to device tier; tooling pre-generates 3 sizes |
| Renderer | jank on 6×8 grids | reviews | per-tile offscreen bitmaps (draw once, blit), cap DPR at 2 |
| IAP/Ads SDKs | init failure, no fill | revenue only | all behind interfaces; game never blocks on a service |
| Store review | privacy/ads policy | launch delay | privacy manifest, ATT prompt (iOS), data-safety form early in Phase 4 |

## Implementation Phases (each shippable & revertable)

**Phase 1 — Levels as data** (~1 wk)
Files: `src/content/schema.ts`, `content/loader.ts`, `core/` gains `parSwaps` + bounded scramble, convert current sample into a 10-level `packs/starter/manifest.json`.
Deliverable: game boots from `LevelSpec`; behavior otherwise identical. Rollback: main.ts falls back to hardcoded spec.

**Phase 2 — Screens + progression + saves** (~2 wks)
Files: `src/screens/*`, `src/meta/*`, `src/services/storage.ts`, tests for meta.
Deliverable: level-select → play → stars → unlock loop, persisted. Still a website. Rollback: route straight to game screen.

**Phase 3 — Content pipeline + real packs** (~2 wks, parallelizable with 2)
Files: `tools/build-content.ts` (validate, resize via sharp, compute par, emit catalog), 3 theme packs × ~40 levels, `services/remoteContent.ts`.
Deliverable: 120+ levels, remote pack download working on the web build. Rollback: bundled-only mode flag.

**Phase 4 — Capacitor shell + native services + store submission** (~2–3 wks)
Files: `capacitor.config.ts`, `ios/`, `android/`, `services/{haptics,analytics,ads,iap}.capacitor.ts`, icons/splash, privacy manifests.
Deliverable: signed builds in TestFlight / Play internal track. Rollback: web/PWA remains the product.

**Phase 5 — LiveOps** (ongoing)
Daily puzzle (seed = date hash, same board for everyone), rewarded-ad hints, remote pack drops, analytics-driven difficulty re-tuning (retry-rate per level vs its D score).

## Risk Register

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|--------|------------|
| **Image licensing** for hundreds of themed photos | High | Blocks content scale | Decide early: licensed packs (Unsplash+ / stock), commissioned art, or AI-generated with review. Track per-pack in `license` field |
| Mechanic monotony — swap-only for 300 levels | Med | Retention | Mechanics ladder (preview modes, limits, free-float) already in schema; validate with soft-launch analytics |
| Low-end Android canvas perf | Med | Ratings | Tile bitmap cache + DPR cap in Phase 1; test on a ~₹8k device |
| Solo-dev bandwidth | High | Schedule | Phases are independently shippable; PWA is a real fallback product from Phase 3 |
| Store rejection (privacy, ads) | Low-Med | Launch delay | Compliance checklist inside Phase 4, not after |

## Trade-offs Considered

- **Capacitor over Unity/Flutter/RN** — reuse everything; core purity keeps Unity open. Flutter/RN would rewrite render+input for no gameplay gain.
- **Static CDN over backend** — no accounts needed for a solvable-offline puzzle; platform cloud-save (Game Center / Play Games) later if wanted. A backend is a liability with zero features attached at this stage.
- **Computed par over hand-tuned difficulty** — permutation math gives exact par for free; hand-tuning 300 levels doesn't scale. Override field kept for designed exceptions.
- **No UI framework** — six screens over a canvas don't justify React; a small stack router keeps the bundle tiny and the Unity door open.

## Open Questions

| # | Question | Default Assumption |
|---|----------|--------------------|
| 1 | Art source & licensing model for theme packs? | Licensed stock, tracked per pack manifest |
| 2 | Monetization: ads+IAP hybrid, or premium? | Free with rewarded-ad hints + "remove ads" IAP |
| 3 | Apple/Google developer accounts available? | Needed by Phase 4 start |
| 4 | Daily puzzle: client date-hash or server-issued seed? | Client date-hash (accepts minor timezone skew) |
