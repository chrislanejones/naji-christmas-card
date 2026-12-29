// The front of the 3D card, copied from the page's own closed card (page/Cover.tsx) as it stands: the same lines, broken in the
// same places, the same sizes. So nothing moves when the one takes over from the other.
import { CanvasTexture, SRGBColorSpace } from "three";

const W = 1000, H = 1400;
type Line = { words: string; x: number; top: number; bottom: number };

/** The lines of an element's own words, as the browser has broken them. Words inside another block (`blocks`) are left to that one. */
function lines(of: Element, blocks: string) {
  const found: Line[] = [], walk = document.createTreeWalker(of, NodeFilter.SHOW_TEXT), range = document.createRange();
  let line = { words: "", left: 0, right: 0, top: 0, bottom: 0 };
  const done = () => {
    if (line.words.trim()) found.push({ words: line.words.trim(), x: (line.left + line.right) / 2, top: line.top, bottom: line.bottom });
  };
  for (let node = walk.nextNode(); node; node = walk.nextNode()) {
    if (node.parentElement?.closest(blocks) !== of) continue;
    let at = 0;
    for (const letter of node.nodeValue ?? "") {
      range.setStart(node, at);
      range.setEnd(node, (at += letter.length));
      const box = range.getBoundingClientRect();
      if (!box.height) continue; // hidden, or a space at the end of a line
      if (!line.words || box.top > line.top + box.height / 2) {
        done();
        line = { words: "", left: box.left, right: box.right, top: box.top, bottom: box.bottom };
      }
      line.words += letter;
      if (!letter.trim()) continue;
      line.left = Math.min(line.left, box.left);
      line.right = Math.max(line.right, box.right);
    }
  }
  done();
  return found;
}

/** Draws it. Returns the lines it wrote. */
function draw(g: CanvasRenderingContext2D, cover: HTMLElement, art: HTMLImageElement) {
  // A copy lying flat, as the real one stands a little open. It is gone again before anything is shown.
  const flat = cover.cloneNode(true) as HTMLElement;
  Object.assign(flat.style, { transform: "none", transition: "none", visibility: "hidden" });
  cover.after(flat);
  const card = flat.getBoundingClientRect(), look = getComputedStyle(flat), edge = getComputedStyle(flat, "::after"), written: string[] = [];
  g.setTransform(W / card.width, 0, 0, H / card.height, 0, 0);
  g.fillStyle = look.backgroundColor;
  g.fillRect(0, 0, card.width, card.height);
  g.translate(-card.left, -card.top);

  // Its stitches: round the edge, and round Naji.
  g.strokeStyle = look.color;
  g.lineWidth = 3;
  g.setLineDash([6, 3.2]);
  const inset = parseFloat(edge.top) + 1.5;
  g.globalAlpha = Number(edge.opacity);
  g.beginPath();
  // Safari has roundRect only since 16.
  g["roundRect" in g ? "roundRect" : "rect"](card.left + inset, card.top + inset, card.width - 2 * inset, card.height - 2 * inset, 4.5);
  g.stroke();
  g.globalAlpha = 1;
  const ring = flat.querySelector(".art")!, box = ring.getBoundingClientRect(), r = box.width / 2, x = box.left + r, y = box.bottom - r;
  g.fillStyle = getComputedStyle(ring, "::before").backgroundColor;
  g.beginPath();
  g.arc(x, y, r - 1.5, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.setLineDash([]);
  // Him, up out of the top of it. The picture is cut out already.
  const him = ring.querySelector("img")!.getBoundingClientRect();
  if (art.naturalWidth) g.drawImage(art, him.left, him.top, him.width, him.height);

  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  g.fillStyle = look.color;
  const blocks = ".greeting, .name, .from, .hint, .plays";
  for (const block of flat.querySelectorAll(blocks)) {
    const { fontWeight, fontSize, fontFamily } = getComputedStyle(block);
    g.font = `${fontWeight} ${fontSize} ${fontFamily}`;
    for (const { words, x, top, bottom } of lines(block, blocks)) {
      const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } = g.measureText(words);
      g.fillText(words, x, (top + bottom + up - down) / 2);
      written.push(words);
    }
  }
  flat.remove();
  return written;
}

export function makeCoverPicture() {
  const canvas = document.createElement("canvas"), art = new Image();
  [canvas.width, canvas.height] = [W, H];
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.center.set(0.5, 0.5);
  texture.rotation = Math.PI; // the cover lies face down while open: shut, it turns over
  texture.anisotropy = 8;
  art.src = `${import.meta.env.BASE_URL}naji-cover.webp`;
  const it = {
    texture,
    /** The photo and the lettering are here. */
    ready: false,
    written: [] as string[],
    copy(cover: HTMLElement) {
      it.written = draw(canvas.getContext("2d")!, cover, art);
      texture.needsUpdate = true;
    },
  };
  Promise.all([art.decode().catch(() => {}), document.fonts.load('110px "Pacifico"').catch(() => {})]).then(() => (it.ready = true));
  return it;
}
