import { Percolation } from "./percolation.ts";
import { Rng, type Seed } from "./rng.ts";

/** Opens random sites until the grid percolates, then stops. */
export class Sim {
  readonly perc: Percolation;
  readonly rng: Rng;

  constructor(rows: number, cols: number, seed: Seed) {
    this.perc = new Percolation(rows, cols);
    this.rng = new Rng(seed);
  }

  /** Like the original, picks can land on sites that are already open, so growth slows as the grid fills. */
  step(pickCount: number): void {
    const { perc, rng } = this;
    for (let k = 0; k < pickCount && !perc.percolates; k++) {
      perc.open(Math.floor(rng.next() * perc.siteCount));
    }
  }
}
