import { Percolation } from "./percolation.ts";
import { Rng, type Seed } from "./rng.ts";

export interface Sample {
  openCount: number;
  clusterCount: number;
  largestSize: number;
}

/** Opens random sites until the grid percolates, then stops. */
export class Sim {
  readonly perc: Percolation;
  readonly rng: Rng;
  /** One sample each time another 1/1000 of the sites has opened, so its length doesn't depend on speed. */
  readonly history: Sample[] = [];
  /** When the number of clusters was highest. Checked at every pick, so it's exact. */
  clusterPeak: Sample;
  readonly opensPerSample: number;

  constructor(rows: number, cols: number, seed: Seed) {
    this.perc = new Percolation(rows, cols);
    this.rng = new Rng(seed);
    this.opensPerSample = Math.max(1, Math.round(this.perc.siteCount / 1000));
    this.clusterPeak = this.sample();
    this.history.push(this.clusterPeak);
  }

  /** The current state, as a history entry. */
  sample(): Sample {
    const { openCount, clusterCount, largestSize } = this.perc;
    return { openCount, clusterCount, largestSize };
  }

  /** Like the original, picks can land on sites that are already open, so growth slows as the grid fills. */
  step(pickCount: number): void {
    const { perc, rng, history } = this;
    for (let k = 0; k < pickCount && !perc.percolates; k++) {
      perc.open(Math.floor(rng.next() * perc.siteCount));
      if (perc.clusterCount > this.clusterPeak.clusterCount) this.clusterPeak = this.sample();
      if (perc.openCount - history[history.length - 1].openCount >= this.opensPerSample) history.push(this.sample());
    }
  }
}
