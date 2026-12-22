import { defineConfig } from "@playwright/test";

// The card in a real browser. CHROMIUM=/path/to/chrome uses that one, or run `pnpm exec playwright install chromium` once.
// Small windows and one at a time: without a graphics card every frame is drawn by the processor.
const PORT = 5173; // the same as `pnpm dev`, and it uses that one if it is running
export default defineConfig({
  testDir: "tests/browser",
  timeout: 120_000,
  expect: { timeout: 45_000 },
  fullyParallel: true,
  workers: Number(process.env.WORKERS ?? 2),
  use: {
    baseURL: `http://localhost:${PORT}/`,
    viewport: { width: 480, height: 320 },
    launchOptions: { executablePath: process.env.CHROMIUM, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] },
  },
  webServer: { command: `pnpm exec vite --port ${PORT} --strictPort`, port: PORT, reuseExistingServer: true },
});
