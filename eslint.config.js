import js from "@eslint/js";
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist", "node_modules"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  { files: ["tests/*.mjs"], rules: { "no-undef": "off" } }, // half of it runs in the page
  {
    files: ["src/**/*.{ts,tsx}"],
    plugins: { "react-hooks": reactHooks },
    rules: { ...reactHooks.configs.recommended.rules },
  },
  {
    // three.js objects are meant to be changed in place: React Three Fiber moves them every frame
    // in useFrame, outside React's render. This rule is for React state, not for these.
    files: ["src/world/*.tsx", "src/Naji.tsx", "src/Kicks.tsx", "src/CardModel.tsx"],
    rules: { "react-hooks/immutability": "off" },
  },
);
