// The card on paper: three Letter pages, sideways, with a white margin because most printers can't reach the edge, as public/christmas-card.pdf. The greeting is taken from the card itself, so
// run `pnpm dev` first, and run this again when the words or the farm have changed:
//
//   node tools/print.mjs [http://localhost:5173/]
//
// The words are About's (src/Made.tsx), shorter. No name is on it: everyone gets the same one.
import { readFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import sharp from "sharp";

const site = process.argv[2] ?? "http://localhost:5173/", root = fileURLToPath(new URL("..", import.meta.url)), out = `${root}public/christmas-card.pdf`;
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });

/** The words from straight above, as wide as page one, with nothing on top of them. */
async function greeting() {
  const page = await browser.newPage({ viewport: { width: 2040, height: 1540 }, reducedMotion: "reduce" });
  await page.goto(site);
  await page.locator(".cover").click();
  await page.getByRole("button", { name: "Explore", exact: true }).waitFor({ timeout: 90_000 });
  await page.addStyleTag({ content: ".bar { visibility: hidden }" });
  await page.waitForTimeout(4000);
  return page.screenshot({ type: "png", timeout: 60_000 });
}
const jpg = async (picture, quality = 88, brightness = 1) => `data:image/jpeg;base64,${(await sharp(picture).modulate({ brightness }).jpeg({ quality, mozjpeg: true }).toBuffer()).toString("base64")}`;
const made = (name) => jpg(`${root}public/made/${name}.webp`, 92);
const font = readFileSync(`${root}node_modules/@fontsource/pacifico/files/pacifico-latin-400-normal.woff2`).toString("base64");

const html = `<!doctype html><html lang="en"><title>Merry Christmas from Chris, Becky, Naji (the horse) and the cats</title><style>
  @font-face { font-family: Pacifico; src: url(data:font/woff2;base64,${font}) }
  @page { size: 11in 8.5in; margin: 0 }
  * { box-sizing: border-box; margin: 0 }
  body { font: 17pt/1.5 Georgia, "Times New Roman", serif; color: #173a2c; print-color-adjust: exact }
  section { width: 11in; height: 8.5in; padding: 0.4in; break-after: page }
  section:last-child { break-after: auto }
  .sheet { height: 100%; border: 7pt solid #1f4a38; background: #f3ead9; position: relative; display: flex; align-items: center; gap: 0.5in; padding: 0.55in 0.6in; overflow: hidden }
  .sheet::after { content: ""; position: absolute; inset: 0.12in; border: 1.5pt dashed #b9a77f }
  .full { padding: 0 } .full::after { border-color: #a11c30 }
  .full img { width: 100%; height: 100%; object-fit: cover }
  h1, h2 { font: 400 34pt/1.25 Pacifico; color: #a11c30; margin-bottom: 0.18in }
  p + p { margin-top: 0.13in }
  .text { flex: 1 }
  figure img { display: block; border: 6pt solid #fff; box-shadow: 0 0 0 0.5pt #cbbd9c }
  figcaption { font-size: 12.5pt; margin-top: 0.08in; text-align: center }
</style>
<section><div class="sheet full"><img src="${await jpg(await greeting(), 88, 1.08)}" alt="Merry Christmas from Chris, Becky, Naji (the horse) and the cats, in red felt letters on a snowy hill"></div></section>
<section><div class="sheet">
  <div class="text"><h1>From Chris and Becky</h1>
    <p>Merry Christmas! After eight years in Virginia, we traded the mountains for beaches. We’re back in Florida, and as of last week, so is our horse, Naji.</p>
    <p>This card is from all of us, the cats included.</p></div>
  <figure><img style="width: 5.3in" src="${await made("us")}" alt="Becky and Chris smiling together in Santorini"><figcaption>The two of us in Santorini.</figcaption></figure>
</div></section>
<section><div class="sheet" style="gap: 0.35in">
  <div class="text" style="font-size: 14.5pt"><h1>About Naji</h1>
    <p>Naji is a chestnut Arabian gelding. His name means “survivor,” and he earned it. Before we met him, when he was still a stallion, his whole herd died. He was the only one who lived.</p>
    <p>He lived in Louisa County, Virginia, where he saw plenty of snow. Last week he moved down to Princess Place Preserve, Florida, so this may be his last snow for a while.</p>
    <p>The Santa hat and the red blanket are new. He’s putting up with them.</p></div>
  <figure><img style="height: 3.75in" src="${await made("naji")}" alt="The real Naji"><figcaption>The real Naji.</figcaption></figure>
  <figure><img style="height: 3.75in" src="${await made("card-naji")}" alt="Naji in this card, in a Santa hat"><figcaption>Naji in this card.</figcaption></figure>
</div></section></html>`;
const page = await browser.newPage();
await page.setContent(html, { waitUntil: "load" });
await page.evaluate(() => document.fonts.ready);
await page.pdf({ path: out, preferCSSPageSize: true, printBackground: true, tagged: true });
await browser.close();
console.log(`christmas-card.pdf: ${Math.round(statSync(out).size / 1000)} KB`);
