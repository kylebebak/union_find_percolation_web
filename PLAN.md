# Plan: browser port of the 2D percolation sketches

## Goals

- Recreate the 2D animated sketches, `UF_percolation_colored_animated` and `UF_percolation_grayscale_animated`, with the same rules and colours.
- One app for both: they differ only in colours, grid size and speed.
- Checkable without a screen: a sim core with no rendering code, plus headless browser screenshots.

Not ported: the 3D sketches, and `Percolation_animated_split`, which breaks the clusters up again after percolation.

## Layout

```
  src/sim/       union-find, percolation rules, seeded RNG (shared with foxes_and_rabbits_web)
  src/render/    cluster colours, canvas renderer
  src/main.ts    app wiring: panel, keys, loop
  scripts/       headless checks and screenshots (node runs .ts directly)
```

## Design

- **Union-find:** weighted quick-union with path halving, as in the original, on typed arrays. Roots carry "touches top" and "touches bottom" flags.
- **Drawing:** 2D canvas. One pixel per site goes into a small image, which is scaled up with hard edges; grid lines are drawn over it. Colours are worked out once per cluster, then copied to its sites.
- **Cells are a whole number of device pixels,** so they are all the same size. When filling the window, `rows` is therefore approximate. Grid lines are dropped when cells are under 3 pixels.
- **Resizing** the window rescales the current grid. The next reset picks a grid that fits.

## Differences from the original

- The grid fills the window by default, with about 400 rows, and the default speed is 50 sites per frame. The `Original sketches` buttons restore the original values.
- The cluster count covers open sites only. The original also counted each blocked site as a component.

## Performance

- Opening sites is almost free: about 0.005 ms for 50 sites. Nearly all of a frame goes to colouring every site.
- Union-find lookups jump around in memory, so colouring avoids them: a site next to an open site (left or above) is in the same cluster and copies its colour. With a branch-free pass to list the roots, this cut colouring time by about 40%, with identical output.
- Measured in Node, averaged over a run: 2.7 ms per frame at 400 × 640 sites, and 14 ms at 900 × 1440 (1.3M sites). Canvas drawing comes on top.
