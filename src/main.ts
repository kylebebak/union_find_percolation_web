import GUI from "lil-gui";
import { type Scheme, schemes } from "./render/colors.ts";
import { GridRenderer } from "./render/gridRenderer.ts";
import { HistoryGraph } from "./render/historyGraph.ts";
import { formatSeed, parseSeed, randomSeed } from "./sim/rng.ts";
import { Sim } from "./sim/sim.ts";

type Shape = "fill window" | "square";
const shapes: Shape[] = ["fill window", "square"];

interface Settings {
  scheme: Scheme;
  shape: Shape;
  /** Exact for square grids. When filling the window, the nearest count that gives whole-pixel cells. */
  rows: number;
  picksPerFrame: number;
  maxFps: number;
  gridLines: boolean;
  showGraph: boolean;
  paused: boolean;
  /** Seed of the current run. Every reset draws a new one unless lockSeed is on. */
  seed: string;
  lockSeed: boolean;
}

type Example = Pick<Settings, "scheme" | "shape" | "rows" | "picksPerFrame">;

/** Shown in the panel by name. The app starts with the first one. */
const exampleByName = {
  "color, 200 × 200, 20 sites / frame": { scheme: "color", shape: "square", rows: 200, picksPerFrame: 20 },
  "grayscale, 80 × 80, 10 sites / frame": { scheme: "grayscale", shape: "square", rows: 80, picksPerFrame: 10 },
  "color, 400 rows, 75 sites / frame": { scheme: "color", shape: "fill window", rows: 400, picksPerFrame: 75 },
} satisfies Record<string, Example>;

const settings: Settings = {
  ...exampleByName["color, 200 × 200, 20 sites / frame"],
  maxFps: 60,
  gridLines: true,
  showGraph: false,
  paused: false,
  seed: "",
  lockSeed: false,
};

const canvas = document.getElementById("grid") as HTMLCanvasElement;
const hudEl = document.getElementById("hud") as HTMLElement;
const statsEl = document.getElementById("stats") as HTMLElement;
const hintEl = document.getElementById("hint") as HTMLElement;
const graphCanvas = document.getElementById("graph") as HTMLCanvasElement;
const renderer = new GridRenderer(canvas);
const graph = new HistoryGraph(graphCanvas);

let needsDraw = true;

/** Resizing only rescales the current grid; the next reset picks a grid that fits the new window. */
function resizeCanvas(): void {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.max(1, Math.round(window.innerWidth * dpr));
  canvas.height = Math.max(1, Math.round(window.innerHeight * dpr));
  needsDraw = true;
}
window.addEventListener("resize", resizeCanvas);
resizeCanvas();

let sim = makeSim();

function makeSim(): Sim {
  if (!settings.lockSeed) settings.seed = formatSeed(randomSeed());
  let rows = settings.rows;
  let cols = settings.rows;
  if (settings.shape === "fill window") {
    const cellPx = Math.max(1, Math.round(canvas.height / settings.rows));
    rows = Math.max(1, Math.floor(canvas.height / cellPx));
    cols = Math.max(1, Math.floor(canvas.width / cellPx));
  }
  return new Sim(rows, cols, parseSeed(settings.seed));
}

function reset(): void {
  sim = makeSim();
  needsDraw = true;
}

function runExample(example: Example): void {
  Object.assign(settings, example);
  settings.paused = false;
  reset();
  refreshGui();
}

// ---- Hide-everything mode (h). A hint fades in on activity, and clicking it restores the UI.
let uiHidden = false;
let hintTimer = 0;
hintEl.addEventListener("click", () => setUiHidden(false));
window.addEventListener("pointermove", () => uiHidden && flashHint());
window.addEventListener("pointerdown", () => uiHidden && flashHint());

function flashHint(): void {
  hintEl.classList.add("visible");
  clearTimeout(hintTimer);
  hintTimer = window.setTimeout(() => hintEl.classList.remove("visible"), 2500);
}

function setUiHidden(hidden: boolean): void {
  uiHidden = hidden;
  gui.show(!hidden);
  hudEl.style.display = hidden ? "none" : "";
  if (hidden) flashHint();
  else {
    clearTimeout(hintTimer);
    hintEl.classList.remove("visible");
  }
}

function toggleFullscreen(): void {
  if (document.fullscreenElement) void document.exitFullscreen();
  else void document.documentElement.requestFullscreen?.().catch(() => {});
}

window.addEventListener("keydown", (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return; // leave cmd-r, cmd-c and so on to the browser
  const target = e.target as HTMLElement;
  if (target.tagName === "INPUT" || target.tagName === "SELECT") return;
  if (e.key === "c") settings.scheme = settings.scheme === "color" ? "grayscale" : "color";
  else if (e.key === "g") settings.showGraph = !settings.showGraph;
  else if (e.key === " ") settings.paused = !settings.paused;
  else if (e.key === "r") reset();
  else if (e.key === "h") setUiHidden(!uiHidden);
  else if (e.key === "f") toggleFullscreen();
  else if (e.key === "Escape" && uiHidden) setUiHidden(false);
  else return;
  needsDraw = true;
  refreshGui();
  e.preventDefault();
});

// ---- GUI ----
const gui = new GUI({ title: "Union-Find Percolation" });
const redraw = (): void => {
  needsDraw = true;
};
gui.add(settings, "scheme", schemes).name("colors (c)").onChange(redraw);
gui.add(settings, "gridLines").name("grid lines").onChange(redraw);
gui.add(settings, "showGraph").name("graph (g)").onChange(redraw);
gui.add(settings, "picksPerFrame", 1, 5000, 1).name("sites / frame");
gui.add(settings, "maxFps", 5, 120, 1).name("max fps");
gui.add(settings, "shape", shapes).onChange(reset);
gui.add(settings, "rows", 10, 2000, 1).onFinishChange(reset);
// Typing a seed means wanting to run it, so that locks it.
gui.add(settings, "seed").onFinishChange(() => {
  settings.lockSeed = true;
  reset();
  refreshGui();
});
gui.add(settings, "lockSeed").name("lock seed (replay)");
gui.add(settings, "paused").name("paused (space)");
gui.add({ reset: () => (reset(), refreshGui()) }, "reset").name("reset (r)");
const examplesFolder = gui.addFolder("Examples");
for (const [name, example] of Object.entries(exampleByName)) {
  examplesFolder.add({ run: () => runExample(example) }, "run").name(name);
}

function refreshGui(): void {
  gui.controllersRecursive().forEach((c) => c.updateDisplay());
}
refreshGui();

// ---- Loop ----
let lastRafMs = performance.now();
let frameDebtMs = 0;
/** Smoothed time to step and draw one frame. */
let frameCostMs = 0;

function onAnimationFrame(nowMs: number): void {
  requestAnimationFrame(onAnimationFrame);
  // Accumulate display-refresh time and run a frame each time a full interval has built up, so the
  // sim runs at the same speed on 60 Hz and 120 Hz displays.
  const intervalMs = 1000 / settings.maxFps;
  frameDebtMs = Math.min(frameDebtMs + (nowMs - lastRafMs), intervalMs * 2);
  lastRafMs = nowMs;
  if (frameDebtMs < intervalMs - 0.5) return;
  frameDebtMs = Math.max(0, frameDebtMs - intervalMs);

  const running = !settings.paused && !sim.perc.percolates;
  if (!running && !needsDraw) return;
  const startMs = performance.now();
  if (running) sim.step(settings.picksPerFrame);
  renderer.draw(sim.perc, settings.scheme, settings.gridLines, window.devicePixelRatio || 1);
  graphCanvas.style.display = settings.showGraph ? "" : "none";
  if (settings.showGraph) graph.draw(sim, window.devicePixelRatio || 1);
  needsDraw = false;
  frameCostMs = frameCostMs * 0.9 + (performance.now() - startMs) * 0.1;
  updateStats();
}

function updateStats(): void {
  const { rows, cols, openCount, siteCount, clusterCount, largestSize, percolates } = sim.perc;
  const openPct = ((100 * openCount) / siteCount).toFixed(1);
  const state = percolates ? `percolated at ${openPct}% open` : `${openPct}% open${settings.paused ? "  (paused)" : ""}`;
  statsEl.textContent = `${state}\n${rows} × ${cols}   ${openCount} open sites\n${clusterCount} clusters   largest ${largestSize}`;
}

// Debug handle for headless-browser introspection
(window as unknown as { app: unknown }).app = {
  get sim() {
    return sim;
  },
  get frameCostMs() {
    return frameCostMs;
  },
  settings,
  reset,
  exampleByName,
  runExample,
};

requestAnimationFrame(onAnimationFrame);
