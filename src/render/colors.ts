import type { Percolation } from "../sim/percolation.ts";

export type Scheme = "color" | "grayscale";
export const schemes: Scheme[] = ["color", "grayscale"];

/** Packs a colour for a Uint32Array view of ImageData (little-endian RGBA). Channels in 0..1. */
function packRgb(r: number, g: number, b: number): number {
  return ((255 << 24) | (Math.round(b * 255) << 16) | (Math.round(g * 255) << 8) | Math.round(r * 255)) >>> 0;
}

/** Fully saturated, full-brightness colour. Any hue in degrees; wraps around. */
export function packHue(hueDeg: number): number {
  const channel = (offset: number): number => {
    const k = (((offset + hueDeg / 60) % 6) + 6) % 6;
    return 1 - Math.max(0, Math.min(k, 4 - k, 1));
  };
  return packRgb(channel(5), channel(3), channel(1));
}

/** The sketches' fill(85) with colorMode(HSB, 360, 1, 1): a gray of 85/360. */
export const blockedColor = packRgb(85 / 360, 85 / 360, 85 / 360);

/**
 * Colour of a cluster, with `relSize` its size over the largest of its kind (full or not), in 0..1.
 * Full clusters run green -> cyan in both schemes. The rest run yellow -> red -> magenta, or black -> white.
 */
export function clusterColor(scheme: Scheme, full: boolean, relSize: number): number {
  const t = Math.sqrt(relSize);
  if (full) return packHue(100 + 90 * t);
  return scheme === "color" ? packHue(60 - 120 * t) : packRgb(t, t, t);
}

/**
 * Writes one packed pixel per site. `scratch` also has one entry per site.
 * This is most of the cost of a frame, so it avoids root lookups, which jump around in memory: open
 * neighbours are always in the same cluster, so a site copies the colour of an open site to its left or above.
 */
export function paintSites(perc: Percolation, scheme: Scheme, pixels: Uint32Array, scratch: Uint32Array): void {
  const { rows, cols, siteCount, opened, parent, size, touchesTop } = perc;
  // List the roots first (branch-free, as open sites are too random to predict), then colour them.
  const roots = scratch;
  let rootCount = 0;
  for (let i = 0; i < siteCount; i++) {
    roots[rootCount] = i;
    rootCount += opened[i] & Number(parent[i] === i);
  }
  let maxFull = 1;
  let maxOther = 1;
  for (let k = 0; k < rootCount; k++) {
    const root = roots[k];
    if (touchesTop[root]) maxFull = Math.max(maxFull, size[root]);
    else maxOther = Math.max(maxOther, size[root]);
  }
  // Roots are listed in increasing order, so roots[k] >= k: writing colours by root from the last
  // one down never overwrites a root that is still to be read.
  const colorByRoot = scratch;
  for (let k = rootCount - 1; k >= 0; k--) {
    const root = roots[k];
    const full = touchesTop[root] === 1;
    colorByRoot[root] = clusterColor(scheme, full, size[root] / (full ? maxFull : maxOther));
  }
  for (let row = 0, i = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++, i++) {
      if (!opened[i]) pixels[i] = blockedColor;
      else if (col > 0 && opened[i - 1]) pixels[i] = pixels[i - 1];
      else if (row > 0 && opened[i - cols]) pixels[i] = pixels[i - cols];
      else pixels[i] = colorByRoot[perc.find(i)];
    }
  }
}
