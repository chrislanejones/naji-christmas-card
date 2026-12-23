import react from "@vitejs/plugin-react";
import { readdirSync, statSync } from "node:fs";
import { defineConfig, type Plugin } from "vite";

// The size of every file in public/, so the wreath loader can weight its progress by size.
const sizes = Object.fromEntries(readdirSync("public").map((name) => [name, statSync(`public/${name}`).size]));

// Messages only shows the preview picture if its address is a full one. Vercel says where the card is
// going. Anywhere else, build with CARD_URL=https://christmas.example.com/ (a folder needs its last /).
const { CARD_URL, VERCEL_ENV, VERCEL_PROJECT_PRODUCTION_URL, VERCEL_BRANCH_URL, VERCEL_URL } = process.env;
const host = VERCEL_ENV === "production" ? VERCEL_PROJECT_PRODUCTION_URL : (VERCEL_BRANCH_URL ?? VERCEL_URL);
const home = CARD_URL ? CARD_URL.replace(/\/*$/, "/") : host ? `https://${host}/` : "./";
const address: Plugin = { name: "card-address", transformIndexHtml: { order: "pre", handler: (html) => html.replaceAll("%CARD_URL%", home) } };

// Relative paths, so the build works at christmas.example.com and at example.com/christmas/.
// Old iPhones stop at iOS 15. Vite alone builds for Safari 16.4 and up: there the whole 3D file fails to load, and every
// (max-width: ...) in the styles is ignored.
export default defineConfig({ base: "./", build: { target: ["es2021", "safari15", "chrome100", "firefox100"], cssTarget: ["safari15", "chrome100", "firefox100"] }, plugins: [address, react()], define: { __CARD_SIZES__: JSON.stringify(sizes) } });
