import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Relative paths, so the build works at christmas.example.com and at example.com/christmas/.
export default defineConfig({ base: "./", plugins: [react()] });
