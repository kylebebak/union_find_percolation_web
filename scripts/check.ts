/**
 * Headless checks of the sim core:
 *  1. Compares union-find's clusters, sizes, full sites and percolation with a flood fill, on small random grids.
 *  2. Measures the percolation threshold, known to be about 0.5927 for large square grids.
 *
 *   node scripts/check.ts --n=200 --runs=200
 */
import assert from "node:assert/strict";
import { packHue } from "../src/render/colors.ts";
import { Percolation } from "../src/sim/percolation.ts";
import { parseSeed, Rng } from "../src/sim/rng.ts";
import { Sim } from "../src/sim/sim.ts";

const argByName = new Map<string, string>();
for (const arg of process.argv.slice(2)) {
  const m = /^--([^=]+)=(.*)$/s.exec(arg);
  if (m) argByName.set(m[1], m[2]);
}
const n = Number(argByName.get("n") ?? 200);
const runs = Number(argByName.get("runs") ?? 200);

/** Checks every site against clusters found by flood fill. */
function checkAgainstFloodFill(perc: Percolation): void {
  const { rows, cols, siteCount, opened } = perc;
  const seen = new Uint8Array(siteCount);
  let clusterCount = 0;
  let largestSize = 0;
  let percolates = false;
  for (let start = 0; start < siteCount; start++) {
    if (!opened[start] || seen[start]) continue;
    clusterCount++;
    seen[start] = 1;
    const cluster: number[] = [start];
    for (let k = 0; k < cluster.length; k++) {
      const row = Math.floor(cluster[k] / cols);
      const col = cluster[k] % cols;
      for (const [r, c] of [[row - 1, col], [row + 1, col], [row, col - 1], [row, col + 1]]) {
        const next = r * cols + c;
        if (r < 0 || r >= rows || c < 0 || c >= cols || !opened[next] || seen[next]) continue;
        seen[next] = 1;
        cluster.push(next);
      }
    }
    const full = cluster.some((site) => site < cols);
    if (full && cluster.some((site) => site >= siteCount - cols)) percolates = true;
    largestSize = Math.max(largestSize, cluster.length);
    const root = perc.find(start);
    assert.equal(perc.size[root], cluster.length);
    for (const site of cluster) {
      assert.equal(perc.find(site), root);
      assert.equal(perc.isFull(site), full);
    }
  }
  assert.equal(perc.clusterCount, clusterCount);
  assert.equal(perc.largestSize, largestSize);
  assert.equal(perc.percolates, percolates);
}

const rng = new Rng(parseSeed("check"));
let comparisons = 0;
for (let k = 0; k < 300; k++) {
  const perc = new Percolation(1 + Math.floor(rng.next() * 12), 1 + Math.floor(rng.next() * 12));
  for (let pick = 0; pick < perc.siteCount * 2; pick++) {
    perc.open(Math.floor(rng.next() * perc.siteCount));
    checkAgainstFloodFill(perc);
    comparisons++;
  }
}
console.log(`flood fill agrees on ${comparisons} grids`);

const hexOf = (hueDeg: number): string => packHue(hueDeg).toString(16); // aabbggrr
assert.deepEqual([0, 60, 120, 180, -60].map(hexOf), ["ff0000ff", "ff00ffff", "ff00ff00", "ffffff00", "ffff00ff"]);
console.log("hues ok");

const thresholds: number[] = [];
for (let k = 0; k < runs; k++) {
  const sim = new Sim(n, n, parseSeed(`run ${k}`));
  while (!sim.perc.percolates) sim.step(1000);
  thresholds.push(sim.perc.openCount / sim.perc.siteCount);
}
const mean = thresholds.reduce((a, b) => a + b, 0) / runs;
console.log(`threshold on ${n} x ${n}, mean of ${runs} runs: ${mean.toFixed(4)} (expected about 0.5927)`);
if (n >= 100 && runs >= 100) assert.ok(Math.abs(mean - 0.5927) < 0.005);
