# Merry Christmas from Naji

A Christmas card you open in the browser. It unfolds into a small 3D farm where Naji, a chestnut horse in a Santa hat,
gallops round the snow and writes the greeting. Then you can take the reins and ride him yourself.

**[Open the card](https://christmas.chrislanejones.com)**

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/readme/naji.webp" alt="Naji, a chestnut horse in a Santa hat and a red quilted blanket with snow on it, in front of a red barn with string lights">
      <br><b>Meet Naji</b><br>Snow settles on his back while he stands, and flies off when he gallops.
    </td>
    <td width="50%" valign="top">
      <img src="docs/readme/greeting.webp" alt="The farm from above, with Merry Christmas from Chris, Becky, Naji and the cats written in red icing on the snow">
      <br><b>The greeting</b><br>He gallops the words into the snow, in red icing with white sprinkles.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/readme/hens.webp" alt="Four hens, one of them barred black and white, in the snow by their little red hen house">
      <br><b>The hens</b><br>Five of them, with opinions. They scatter if he comes too fast.
    </td>
    <td width="50%" valign="top">
      <img src="docs/readme/farm.webp" alt="Snowy hay bales, a flat trailer with its ramp down, trees, and a red barn far off">
      <br><b>Explore</b><br>Knock over the hay, walk up the trailer's ramp, crack the ice, and look for the hidden treat.
    </td>
  </tr>
</table>

## Run it

You need Node and [pnpm](https://pnpm.io).

```bash
pnpm install
```

```bash
pnpm dev
```

`pnpm build` puts the finished site in `dist`, and `pnpm lint` checks the code.

## How it is made

- React, [React Three Fiber](https://r3f.docs.pmnd.rs) and three.js, in TypeScript, built with Vite.
- Naji and the farm were modeled in Blender. The firs, leaves, feathers, buckles and snow are drawn by code while the card
  opens, so they add nothing to download but the code itself.
- The songs are traditional carols. The other sounds, from hooves to hens, are made in the browser.
- Every device gets the whole card. If frames get slow, it draws a little less sharp, then with less snow and background, and brings it back when it can (`src/steady.ts`).
- It works with a keyboard, a mouse or two thumbs, and it keeps still if your device asks for less motion.

[NOTES.md](NOTES.md) has the details.
