import { defineConfig } from "vitest/config";

// The parts that are only numbers: no browser and no three.js renderer, so they run in a second or two.
export default defineConfig({ test: { include: ["tests/unit/**/*.test.ts"], setupFiles: ["tests/unit/setup.ts"] } });
