import type { Sample, Sim } from "../sim/sim.ts";

/** Share of open sites at the right edge. Percolation is almost always well before this. */
const axisMaxFraction = 0.7;

const widthPx = 280;
const titleHeightPx = 15;
/** Room above each curve for the label on its highest point. */
const labelHeightPx = 15;
const plotHeightPx = 56;
const panelHeightPx = titleHeightPx + labelHeightPx + plotHeightPx;
const panelGapPx = 8;
const axisHeightPx = 16;
const heightPx = 2 * panelHeightPx + panelGapPx + axisHeightPx;

interface Series {
  title: string;
  color: string;
  /** The highest point so far, marked and labelled with its value. */
  peak: Sample;
  valueOf: (sample: Sample) => number;
}

/**
 * Number of clusters, and below it the size of the largest one. The two share an x axis, the share of
 * sites that are open. That only ever grows, like time, but the curves don't depend on the sim's speed.
 */
export class HistoryGraph {
  readonly ctx: CanvasRenderingContext2D;

  constructor(canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext("2d")!;
    canvas.style.width = `${widthPx}px`;
    canvas.style.height = `${heightPx}px`;
  }

  draw(sim: Sim, devicePixelRatio: number): void {
    const { ctx } = this;
    const canvasWidth = Math.round(widthPx * devicePixelRatio);
    const canvasHeight = Math.round(heightPx * devicePixelRatio);
    if (ctx.canvas.width !== canvasWidth || ctx.canvas.height !== canvasHeight) {
      ctx.canvas.width = canvasWidth;
      ctx.canvas.height = canvasHeight;
    }
    ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
    ctx.clearRect(0, 0, widthPx, heightPx);
    ctx.font = "11px ui-monospace, monospace";

    const { siteCount } = sim.perc;
    const now = sim.sample();
    const samples: Sample[] = [...sim.history, now];
    // Tiny grids can go past the edge; squeeze the curves then, rather than cut them off.
    const maxFraction = Math.max(axisMaxFraction, now.openCount / siteCount);
    const xOf = (openFraction: number): number => 3 + ((widthPx - 6) * openFraction) / maxFraction;

    const seriesList: Series[] = [
      { title: "clusters", color: "#ffffff", peak: sim.clusterPeak, valueOf: (s) => s.clusterCount },
      { title: "largest cluster", color: "#35d6ff", peak: now, valueOf: (s) => s.largestSize },
    ];
    seriesList.forEach((series, k) => {
      this.drawSeries(series, samples, k * (panelHeightPx + panelGapPx), (s) => xOf(s.openCount / siteCount));
    });

    ctx.fillStyle = "rgba(255, 255, 255, 0.5)";
    ctx.textAlign = "left";
    ctx.fillText("sites open →", 3, heightPx - 4);
  }

  private drawSeries(series: Series, samples: Sample[], top: number, xOf: (sample: Sample) => number): void {
    const { ctx } = this;
    const { title, color, peak, valueOf } = series;
    const bottom = top + panelHeightPx;
    const maxValue = Math.max(1, valueOf(peak));
    const yOf = (sample: Sample): number => bottom - 1 - ((plotHeightPx - 4) * valueOf(sample)) / maxValue;

    ctx.fillStyle = "rgba(255, 255, 255, 0.6)";
    ctx.textAlign = "left";
    ctx.fillText(title, 3, top + 11);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, bottom - 0.5);
    ctx.lineTo(widthPx, bottom - 0.5);
    ctx.stroke();

    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.lineJoin = "round";
    ctx.beginPath();
    for (const sample of samples) ctx.lineTo(xOf(sample), yOf(sample));
    ctx.stroke();

    const peakX = xOf(peak);
    const peakY = yOf(peak);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(peakX, peakY, 2.5, 0, 2 * Math.PI);
    ctx.fill();
    const label = `max ${valueOf(peak)}`;
    const halfWidth = ctx.measureText(label).width / 2;
    ctx.textAlign = "center";
    ctx.fillText(label, Math.min(widthPx - halfWidth - 1, Math.max(halfWidth + 1, peakX)), peakY - 7);
  }
}
