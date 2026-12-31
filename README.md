# Union-Find Percolation (web)

A browser simulation of **2D site percolation**. Sites on a grid start blocked and are opened at random. Neighbouring open sites join into clusters, tracked with **union-find**. When one cluster connects the top row to the bottom row, the system percolates and the run stops. On large grids this happens when about 59.3% of sites are open.

It's a TypeScript port of the 2D Processing sketches in [UnionFind_Percolation](https://github.com/kylebebak/UnionFind_Percolation) ([video](https://www.youtube.com/watch?v=hntcMg32I0s)).

![Color scheme, just before percolation](docs/color.png)
![Grayscale scheme, just before percolation](docs/grayscale.png)

Live at https://union-find-percolation.foxes-and-rabbits-web.workers.dev

## Colors

Hue or brightness follows the square root of a cluster's size, relative to the largest cluster of its kind.

| Site | Color | Grayscale |
|---|---|---|
| Blocked | dark gray | dark gray |
| Connected to the top row | green → cyan | green → cyan |
| Other open sites | yellow → red → magenta | black → white |

## Running

```sh
npm install
npm run dev      # app at http://localhost:5173
npm run build    # typecheck + production build in dist/
npm run deploy   # build + deploy to Cloudflare (needs `npx wrangler login` once)
```

Checks, which run without a screen:

```sh
npm run check                    # compares union-find with a flood fill, and measures the threshold
node scripts/shot.ts --shots=3   # screenshots of the real app in headless Chromium
```

## Controls

| Input | Effect |
|---|---|
| `c` | Switch between color and grayscale, even mid-run |
| `space` / `r` | Pause / reset |
| `h` / `f` | Hide all UI / fullscreen |
| Panel | Speed, grid size and shape, grid lines, seed |

- The **Original sketches** buttons use the grid and speed of the Processing versions: 200 × 200 at 150 sites per frame in color, and 80 × 80 at 3 per frame in grayscale.
- Every reset draws a new random seed. To replay a run, turn on `lock seed` and reset, or type a seed. The grid must be the same size too, and with `fill window` that depends on the window.
- `sites / frame` counts random picks. As in the original, a pick can land on a site that's already open, so growth slows as the grid fills.

See [PLAN.md](PLAN.md) for the design.
