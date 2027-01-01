/**
 * Opens the app in headless Chromium, then saves screenshots and logs its state.
 *
 *   node scripts/shot.ts --wait=3000 --shots=3 --out=out/browser --eval="app.settings.scheme='grayscale'"
 */
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";
import { createServer } from "vite";

const argByName = new Map<string, string>();
for (const arg of process.argv.slice(2)) {
  const m = /^--([^=]+)=(.*)$/s.exec(arg);
  if (m) argByName.set(m[1], m[2]);
}
const waitMs = Number(argByName.get("wait") ?? 3000);
const shots = Number(argByName.get("shots") ?? 1);
const outDir = argByName.get("out") ?? "out/browser";
const width = Number(argByName.get("width") ?? 1440);
const height = Number(argByName.get("height") ?? 900);
const deviceScaleFactor = Number(argByName.get("dpr") ?? 1);
mkdirSync(outDir, { recursive: true });

interface App {
  sim: { perc: { rows: number; cols: number; openCount: number; clusterCount: number; percolates: boolean } };
  frameCostMs: number;
}

const server = await createServer({ server: { port: 5199 }, logLevel: "error" });
await server.listen();
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor });
page.on("console", (m) => console.log(`[page ${m.type()}] ${m.text()}`));
page.on("pageerror", (e) => console.log(`[page error] ${e.message}`));
await page.goto(server.resolvedUrls!.local[0]);
const evalJs = argByName.get("eval");
if (evalJs) await page.evaluate(evalJs);

for (let s = 0; s < shots; s++) {
  await page.waitForTimeout(waitMs);
  const state = await page.evaluate(() => {
    const { sim, frameCostMs } = (window as unknown as { app: App }).app;
    const { rows, cols, openCount, clusterCount, percolates } = sim.perc;
    return { rows, cols, openCount, clusterCount, percolates, frameCostMs };
  });
  console.log(JSON.stringify(state));
  await page.screenshot({ path: `${outDir}/shot-${s}.png` });
}
await browser.close();
await server.close();
