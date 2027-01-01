/**
 * Site percolation on a rows x cols grid, tracked with weighted quick-union (path halving).
 * Sites start blocked. Opening one joins it to its open neighbours (left, right, up, down).
 * Each root knows whether its cluster touches the top and bottom rows; the system percolates
 * when one cluster touches both.
 */
export class Percolation {
  readonly rows: number;
  readonly cols: number;
  readonly siteCount: number;
  readonly parent: Int32Array;
  /** Cluster size. Only meaningful at roots. */
  readonly size: Int32Array;
  readonly opened: Uint8Array;
  /** Whether the cluster touches the top / bottom row. Only meaningful at roots. */
  readonly touchesTop: Uint8Array;
  readonly touchesBottom: Uint8Array;
  openCount = 0;
  /** Clusters of open sites (blocked sites aren't counted). */
  clusterCount = 0;
  /** Size of the largest cluster. */
  largestSize = 0;
  percolates = false;

  constructor(rows: number, cols: number) {
    this.rows = rows;
    this.cols = cols;
    this.siteCount = rows * cols;
    this.parent = Int32Array.from({ length: this.siteCount }, (_, i) => i);
    this.size = new Int32Array(this.siteCount).fill(1);
    this.opened = new Uint8Array(this.siteCount);
    this.touchesTop = new Uint8Array(this.siteCount).fill(1, 0, cols);
    this.touchesBottom = new Uint8Array(this.siteCount).fill(1, this.siteCount - cols);
  }

  open(site: number): void {
    if (this.opened[site]) return;
    this.opened[site] = 1;
    this.openCount++;
    this.clusterCount++;

    const col = site % this.cols;
    if (col > 0) this.joinIfOpen(site, site - 1);
    if (col < this.cols - 1) this.joinIfOpen(site, site + 1);
    if (site >= this.cols) this.joinIfOpen(site, site - this.cols);
    if (site < this.siteCount - this.cols) this.joinIfOpen(site, site + this.cols);

    const root = this.find(site);
    this.largestSize = Math.max(this.largestSize, this.size[root]);
    if (this.touchesTop[root] && this.touchesBottom[root]) this.percolates = true;
  }

  /** Root of the site's cluster. */
  find(site: number): number {
    const { parent } = this;
    while (site !== parent[site]) {
      parent[site] = parent[parent[site]];
      site = parent[site];
    }
    return site;
  }

  /** Open and connected to the top row: water poured in at the top reaches it. */
  isFull(site: number): boolean {
    return this.opened[site] === 1 && this.touchesTop[this.find(site)] === 1;
  }

  private joinIfOpen(site: number, neighbour: number): void {
    if (this.opened[neighbour]) this.union(site, neighbour);
  }

  private union(a: number, b: number): void {
    const rootA = this.find(a);
    const rootB = this.find(b);
    if (rootA === rootB) return;
    // The smaller tree goes under the larger one, which keeps trees shallow.
    const [big, small] = this.size[rootA] < this.size[rootB] ? [rootB, rootA] : [rootA, rootB];
    this.parent[small] = big;
    this.size[big] += this.size[small];
    this.touchesTop[big] |= this.touchesTop[small];
    this.touchesBottom[big] |= this.touchesBottom[small];
    this.clusterCount--;
  }
}
