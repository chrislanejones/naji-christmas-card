// What the card costs: node tests/measure.mjs <address of `pnpm dev`> [out.json] [how much to leave out: 0, 1 or 2]
// With the last one it stays at that, at one sharpness, so two versions can be compared. Without it the card decides (Auto).
// Rides the same way through the same places on every run, so two versions can be compared. The counts are exact. The times
// are only good against another run on the same computer.
import { writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const [address = "http://localhost:5173/", out, cut] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 960, height: 600 }, deviceScaleFactor: 1 });
await page.goto(address);
await page.locator(".cover").click();
const press = (name) => page.getByRole("button", { name, exact: true }).click({ timeout: 60_000 });
await page.getByRole("button", { name: "Skip to greeting" }).waitFor({ timeout: 60_000 });

/** Counts over a few seconds of frames. three.js starts its own count over for each pass, so this adds the shadow's to it. */
const measure = (seconds) =>
  page.evaluate(async (seconds) => {
    const { gl, internal } = window.cardScene.__r3f.root.getState(), { render } = gl.info;
    // The card's own work each frame (every useFrame), apart from the drawing.
    window.cardWork = 0;
    const own = [];
    for (const { ref } of internal.subscribers) {
      if (ref.timed) continue;
      ref.timed = true;
      let run = ref.current;
      const timed = (...now) => {
        const start = performance.now();
        run(...now);
        window.cardWork += performance.now() - start;
      };
      Object.defineProperty(ref, "current", { get: () => timed, set(next) { run = next; } }); // React hands it a new one now and then
    }
    // The shadow's part of a frame: it looks through a camera without perspective.
    if (!gl.shadowCount) {
      const draw = gl.renderBufferDirect.bind(gl), shadow = (gl.shadowCount = { triangles: 0, calls: 0 });
      gl.renderBufferDirect = (camera, ...rest) => {
        const [t, c] = [render.triangles, render.calls];
        draw(camera, ...rest);
        if (!camera.isOrthographicCamera) return;
        shadow.triangles += render.triangles - t;
        shadow.calls += render.calls - c;
      };
    }
    const times = [], calls = [], triangles = [], shades = [], shadeCalls = [];
    await new Promise(requestAnimationFrame);
    Object.assign(gl.shadowCount, { triangles: 0, calls: 0 });
    const start = performance.now();
    let last = start;
    while (last - start < seconds * 1000) {
      await new Promise(requestAnimationFrame);
      const now = performance.now();
      times.push(now - last);
      own.push(window.cardWork);
      window.cardWork = 0;
      calls.push(render.calls);
      triangles.push(render.triangles);
      shades.push(gl.shadowCount.triangles);
      shadeCalls.push(gl.shadowCount.calls);
      Object.assign(gl.shadowCount, { triangles: 0, calls: 0 });
      last = now;
    }
    const perMinute = (ms) => Math.round((times.slice(1).filter((t) => t > ms).length * 60_000) / (last - start));
    const at = (list, part) => [...list].sort((a, b) => a - b)[Math.floor((list.length - 1) * part)];
    return {
      frames: times.length, median: +at(times.slice(1), 0.5).toFixed(1), p95: +at(times.slice(1), 0.95).toFixed(1), p99: +at(times.slice(1), 0.99).toFixed(1), worst: +at(times.slice(1), 1).toFixed(1), over50: perMinute(50), over100: perMinute(100), over400: perMinute(400), own: +at(own.slice(1), 0.5).toFixed(2), ownP95: +at(own.slice(1), 0.95).toFixed(2),
      // The fullest frame: when frames are slow his shadow is only drawn in every other one.
      calls: at(calls, 1), triangles: at(triangles, 1), shadowCalls: at(shadeCalls, 1), shadowTriangles: at(shades, 1), geometries: gl.info.memory.geometries, textures: gl.info.memory.textures, programs: gl.info.programs.length,
    };
  }, seconds);
const hold = (t) => page.evaluate((t) => Object.assign(window.cardShow, { t, manual: true, state: "playing" }), t);
const look = async (name, seconds = 4) => {
  await page.waitForTimeout(1200);
  seen[name] = await measure(seconds);
};

const seen = {};
await page.waitForFunction(() => window.cardShow.t > 0.5, null, { timeout: 60_000 });
if (cut) await page.evaluate((cut) => {
  window.cardSteady.frame = () => false;
  window.cardEased.cut = cut;
}, Number(cut));
for (const [name, t] of [["barn, close", 5], ["whole farm", 8], ["hay", 10], ["hill, close", 14]]) {
  await hold(t);
  await look(name);
}
await page.evaluate(() => Object.assign(window.cardShow, { t: 26, manual: false }));
await look("greeting");
await press("Explore");
await page.waitForTimeout(3000); // the TV, the sign and the ball arrive
await look("Explore, standing");
await page.keyboard.down("ArrowUp");
await page.waitForTimeout(500);
seen["Explore, riding"] = await measure(5);
await page.keyboard.up("ArrowUp");
await press("Back to card");
await press("Meet Naji");
await look("Meet Naji");
console.table(seen);
if (out) writeFileSync(out, JSON.stringify(seen, null, 1));
await browser.close();
