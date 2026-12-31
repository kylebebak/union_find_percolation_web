import type { Percolation } from "../sim/percolation.ts";
import { paintSites, type Scheme } from "./colors.ts";

/**
 * Paints one pixel per site into a small canvas, then scales that up with hard edges and draws the
 * grid lines on top. Cells are a whole number of device pixels, so they all come out the same size.
 */
export class GridRenderer {
  readonly ctx: CanvasRenderingContext2D;
  readonly siteCtx: CanvasRenderingContext2D;
  image: ImageData | undefined;
  pixels: Uint32Array = new Uint32Array(0);
  colorByRoot: Uint32Array = new Uint32Array(0);

  constructor(canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext("2d", { alpha: false })!;
    this.siteCtx = document.createElement("canvas").getContext("2d")!;
  }

  draw(perc: Percolation, scheme: Scheme, gridLines: boolean, devicePixelRatio: number): void {
    const { ctx, siteCtx } = this;
    const { rows, cols } = perc;
    const image = this.imageFor(rows, cols);
    paintSites(perc, scheme, this.pixels, this.colorByRoot);
    siteCtx.putImageData(image, 0, 0);

    const { width, height } = ctx.canvas;
    const fitPx = Math.min(width / cols, height / rows);
    // Grids with more sites than pixels have to shrink to a fraction of a pixel per site.
    const cellPx = fitPx >= 1 ? Math.floor(fitPx) : fitPx;
    const gridWidthPx = cellPx * cols;
    const gridHeightPx = cellPx * rows;
    const left = Math.floor((width - gridWidthPx) / 2);
    const top = Math.floor((height - gridHeightPx) / 2);

    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, width, height);
    ctx.imageSmoothingEnabled = cellPx < 1;
    ctx.drawImage(siteCtx.canvas, left, top, gridWidthPx, gridHeightPx);

    if (!gridLines || cellPx < 3) return; // thinner cells would be mostly line
    const linePx = Math.max(1, Math.min(Math.round(devicePixelRatio), Math.floor(cellPx / 3)));
    for (let c = 0; c < cols; c++) ctx.fillRect(left + c * cellPx, top, linePx, gridHeightPx);
    for (let r = 0; r < rows; r++) ctx.fillRect(left, top + r * cellPx, gridWidthPx, linePx);
  }

  private imageFor(rows: number, cols: number): ImageData {
    if (this.image?.width === cols && this.image.height === rows) return this.image;
    this.siteCtx.canvas.width = cols;
    this.siteCtx.canvas.height = rows;
    const image = new ImageData(cols, rows);
    this.image = image;
    this.pixels = new Uint32Array(image.data.buffer);
    this.colorByRoot = new Uint32Array(rows * cols);
    return image;
  }
}
