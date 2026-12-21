import react from "@vitejs/plugin-react";
import { readdirSync, statSync } from "node:fs";
import { defineConfig } from "vite";

// The size of every file in public/, so the wreath loader can weight its progress by size.
const sizes = Object.fromEntries(readdirSync("public").map((name) => [name, statSync(`public/${name}`).size]));

// Relative paths, so the build works at christmas.example.com and at example.com/christmas/.
export default defineConfig({ base: "./", plugins: [react()], define: { __CARD_SIZES__: JSON.stringify(sizes) } });
