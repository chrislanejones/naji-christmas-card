// The little trailer by the hay: a 7 foot plank bed on one axle, open at the sides, its ramp down and two bales left on it.
// It has a hitch and no truck. Naji can walk up the ramp (explore.ts knows how high it is) and knock the bales off (hay.ts). The trailer itself stays put, but its back end gives under him (sag.ts).
// The planks, the tread plate and the tires are pictures drawn here as it loads, so they cost few triangles and no download.
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import {
  BufferGeometry, CanvasTexture, DoubleSide, Float32BufferAttribute, Group, LatheGeometry, Matrix4, Mesh, MeshDepthMaterial, MeshStandardMaterial, RepeatWrapping,
  RGBADepthPacking, SphereGeometry, SRGBColorSpace, TorusGeometry, Vector2, type Vector3,
} from "three";
import { HALF, LOAD, leaning } from "./load";
import { BALES, baleMoves, baleSnow, barnUp, pop } from "./pop";
import type { Farmland } from "./explore";
import { sag, sagging, settle, share } from "./sag";
import type { TrailerSpot } from "./scene";
import { V, joined, maker, painted, pipe, rod, rough } from "./shapes";
import { level, strong } from "./strong";
import { settles } from "./settle";

const BLACK = "#2a2e32", EDGE = "#363b40", SILVER = "#b4bbc0", SNOW = "#f4f8fc", RED = "#c4161c", STRAW = "#c79a4c", STRAP = "#5a3524";
const TIRE = 0.33, HUB = 0.322, OUT = 0.9; // the tire's radius, the axle's height, and how far out the wheels stand

// ---------------------------------------------------------------- pictures

type Pen = CanvasRenderingContext2D;
/** A picture and how far its spots stand out, drawn together: `ink` is a color for the first and a gray for the second. */
function drawn(wide: number, high: number, draw: (pens: Pen[], ink: (color: string, gray: number) => void) => void, repeat = false) {
  const pens = [0, 1].map(() => {
    const canvas = document.createElement("canvas");
    canvas.width = wide;
    canvas.height = high;
    return canvas.getContext("2d")!;
  });
  draw(pens, (color, gray) => {
    pens[0].fillStyle = pens[0].strokeStyle = color;
    pens[1].fillStyle = pens[1].strokeStyle = `rgb(${gray},${gray},${gray})`;
  });
  const [map, bumpMap] = pens.map((pen) => {
    const t = new CanvasTexture(pen.canvas);
    t.anisotropy = 8;
    if (repeat) t.wrapS = t.wrapT = RepeatWrapping;
    return t;
  });
  map.colorSpace = SRGBColorSpace;
  return { map, bumpMap };
}

/** The side of the wheel, looking at it: the sidewall with its raised letters, and the black steel rim. */
function wheelFace(size: number) {
  return drawn(size, size, (pens, ink) => {
    const m = (size / 2) / TIRE; // dots to a meter
    for (const pen of pens) pen.translate(size / 2, size / 2);
    const both = (draw: (pen: Pen) => void) => pens.forEach(draw);
    const disc = (r: number, color: string, gray: number, x = 0, y = 0) => {
      ink(color, gray);
      both((pen) => { pen.beginPath(); pen.arc(x * m, y * m, r * m, 0, 7); pen.fill(); });
    };
    const circle = (r: number, thick: number, color: string, gray: number) => {
      ink(color, gray);
      both((pen) => { pen.lineWidth = thick * m; pen.beginPath(); pen.arc(0, 0, r * m, 0, 7); pen.stroke(); });
    };
    disc(0.36, "#232527", 110);
    // Fine ribs run out to the tread, then the rings and a paler scuffed band.
    ink("#1a1c1d", 70);
    for (let k = 0; k < 150; k++) both((pen) => {
      const a = (k / 150) * Math.PI * 2;
      pen.lineWidth = 0.0022 * m;
      pen.beginPath();
      pen.moveTo(Math.cos(a) * 0.296 * m, Math.sin(a) * 0.296 * m);
      pen.lineTo(Math.cos(a + 0.012) * 0.318 * m, Math.sin(a + 0.012) * 0.318 * m);
      pen.stroke();
    });
    circle(0.294, 0.003, "#34373a", 190);
    circle(0.231, 0.003, "#34373a", 190);
    circle(0.214, 0.008, "#2b2d30", 170);
    circle(0.204, 0.003, "#0e0f10", 30);
    const letters = (text: string, middle: number, r: number, high: number) => {
      ink("#6d7276", 235);
      both((pen) => {
        pen.font = `800 ${high * m}px Arial, Helvetica, sans-serif`;
        pen.textAlign = "center";
        pen.textBaseline = "middle";
        const wide = [...text].map((c) => pen.measureText(c).width + 0.0045 * m), all = wide.reduce((a, b) => a + b, 0);
        let at = -all / 2;
        [...text].forEach((c, i) => {
          pen.save();
          pen.rotate(middle + (at + wide[i] / 2) / (r * m));
          pen.fillText(c, 0, -r * m);
          pen.restore();
          at += wide[i];
        });
      });
    };
    letters("NAJI WINTER", 0, 0.263, 0.036);
    letters("NAJI WINTER", Math.PI, 0.263, 0.036);
    letters("205/75 R14", Math.PI / 2, 0.262, 0.02);
    letters("205/75 R14", -Math.PI / 2, 0.262, 0.02);
    // The rim: black steel, eight spokes with dark gaps between them, six nuts and the hub.
    disc(0.197, "#3c4145", 200);
    disc(0.186, "#17191b", 120);
    disc(0.166, "#26292c", 165);
    for (let k = 0; k < 8; k++) {
      const a = ((k + 0.5) / 8) * Math.PI * 2;
      ink("#050606", 15);
      both((pen) => {
        pen.save();
        pen.rotate(a);
        pen.beginPath();
        pen.moveTo(0.094 * m, -0.014 * m);
        pen.lineTo(0.146 * m, -0.031 * m);
        pen.quadraticCurveTo(0.158 * m, 0, 0.146 * m, 0.031 * m);
        pen.lineTo(0.094 * m, 0.014 * m);
        pen.closePath();
        pen.fill();
        pen.lineWidth = 0.003 * m;
        pen.strokeStyle = pen === pens[0] ? "#4b5156" : "rgb(215,215,215)";
        pen.stroke();
        pen.restore();
      });
    }
    disc(0.078, "#2e3236", 185);
    for (let k = 0; k < 6; k++) {
      const x = Math.cos((k / 6) * Math.PI * 2) * 0.058, y = Math.sin((k / 6) * Math.PI * 2) * 0.058;
      disc(0.0125, "#0c0d0e", 90, x, y);
      disc(0.0095, "#aab1b6", 235, x, y);
      disc(0.005, "#e3e8ea", 255, x - 0.0015, y - 0.0015);
    }
    disc(0.037, "#8f979c", 220);
    disc(0.03, "#c3cacd", 245);
    disc(0.013, "#6f777c", 170);
  });
}

/** One of 16 like it round the tread: four ribs with three deep grooves, cut by slanted sipes, and lugs at the shoulders. */
const treadFace = () => drawn(128, 256, (pens, ink) => {
  const both = (draw: (pen: Pen) => void) => pens.forEach(draw);
  ink("#2b2e30", 220);
  both((pen) => pen.fillRect(0, 0, 128, 256));
  const cut = (spots: number[][], thick: number, color = "#0a0b0c", gray = 20) => {
    ink(color, gray);
    for (const by of [-128, 0, 128]) both((pen) => {
      pen.lineWidth = thick;
      pen.beginPath();
      spots.forEach(([x, y], i) => (i ? pen.lineTo(x + by, y) : pen.moveTo(x + by, y)));
      pen.stroke();
    });
  };
  for (const y of [74, 128, 182]) cut([[0, y - 5], [32, y + 5], [64, y - 5], [96, y + 5], [128, y - 5]], 13);
  for (const x of [0, 64]) {
    cut([[x + 6, 0], [x + 14, 30], [x + 34, 68]], 11);
    cut([[x + 38, 256], [x + 30, 226], [x + 10, 188]], 11);
    cut([[x + 40, 4], [x + 48, 34], [x + 58, 60]], 3, "#131516", 110);
    cut([[x + 6, 252], [x, 222], [x - 12, 196]], 3, "#131516", 110);
    cut([[x + 4, 84], [x + 18, 100], [x + 14, 118]], 4, "#101213", 80);
    cut([[x + 36, 84], [x + 50, 100], [x + 46, 118]], 4, "#101213", 80);
    cut([[x + 20, 138], [x + 16, 156], [x + 30, 172]], 4, "#101213", 80);
    cut([[x + 52, 138], [x + 48, 156], [x + 62, 172]], 4, "#101213", 80);
  }
  // Snow packed in the grooves here and there.
  for (let k = 0; k < 26; k++) {
    ink("#dfe6ea", 90);
    pens[0].globalAlpha = 0.55;
    pens[0].fillRect(rough(k) * 124, [68, 122, 176][k % 3] + rough(k + 50) * 8, 4 + rough(k + 9) * 12, 3 + rough(k + 7) * 4);
    pens[0].globalAlpha = 1;
  }
}, true);

/** Pine boards along the bed, with their grain, knots, nails, and snow blown in at the edges. */
const planks = () => drawn(512, 512, (pens, ink) => {
  const N = 8, wide = 512 / N;
  for (let b = 0; b < N; b++) {
    const light = 57 + 9 * rough(b + 3), x = b * wide;
    ink(`hsl(${31 + 4 * rough(b)} 42% ${light}%)`, 200);
    for (const pen of pens) pen.fillRect(x, 0, wide, 512);
    for (let k = 0; k < 9; k++) {
      const at = x + 5 + rough(b * 20 + k) * (wide - 10), bend = 6 * (rough(b * 31 + k) - 0.5);
      ink(`hsl(27 45% ${light - 9 - 8 * rough(k + b)}% / 0.5)`, 185);
      for (const pen of pens) { pen.lineWidth = 1 + 1.6 * rough(k * 3 + b); pen.beginPath(); pen.moveTo(at, 0); pen.bezierCurveTo(at + bend, 170, at - bend, 340, at + bend, 512); pen.stroke(); }
    }
    for (let k = 0; k < 3; k++) {
      ink("hsl(24 50% 34%)", 170);
      for (const pen of pens) { pen.beginPath(); pen.ellipse(x + 12 + rough(b * 7 + k) * (wide - 24), rough(b * 11 + k * 5) * 512, 3.4, 5.6, 0, 0, 7); pen.fill(); }
    }
    ink("#3a3028", 90);
    for (const y of [14, 256, 498]) for (const by of [0.25, 0.75]) for (const pen of pens) { pen.beginPath(); pen.arc(x + wide * by, y, 2.2, 0, 7); pen.fill(); }
    ink("#33251a", 20);
    for (const pen of pens) pen.fillRect(x - 1.5, 0, 3, 512);
  }
  const pen = pens[0];
  for (let k = 0; k < 170; k++) {
    // Thick along the sides and by the bales, only specks in the middle.
    const side = rough(k + 90), edge = Math.pow(rough(k), 2.4) * 0.5, x = side < 0.4 ? edge : side < 0.8 ? 1 - edge : rough(k + 11), y = rough(k + 200);
    const r = (side < 0.8 ? 44 : 14) * (1 - edge) * (0.4 + rough(k + 31));
    const soft = pen.createRadialGradient(x * 512, y * 512, 0, x * 512, y * 512, r);
    soft.addColorStop(0, "rgb(240 245 250 / 0.3)");
    soft.addColorStop(1, "rgb(240 245 250 / 0)");
    pen.fillStyle = soft;
    pen.fillRect(x * 512 - r, y * 512 - r, r * 2, r * 2);
  }
});

/** Black tread plate: short raised bars, one way and then the other. 12 cm of it. */
const plateFace = () => drawn(128, 128, (pens, ink) => {
  ink("#33383c", 90);
  for (const pen of pens) pen.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (const [dx, dy] of [[0, 0], [128, 0], [0, 128], [-128, 0], [0, -128]]) {
    const a = (i + j) % 2 ? Math.PI / 4 : -Math.PI / 4;
    for (const pen of pens) {
      pen.save();
      pen.translate(i * 32 + 16 + dx, j * 32 + 16 + dy);
      pen.rotate(a);
      pen.beginPath();
      pen.ellipse(0, 0, 14, 4.2, 0, 0, 7);
      pen.fillStyle = pen === pens[0] ? "#4d5459" : "#fff";
      pen.fill();
      pen.restore();
    }
  }
}, true);

// ---------------------------------------------------------------- shapes. x is across it, y up from the ground, z toward the ramp

/** Flat pieces with a picture on them: four corners, and where in the picture each is. */
function sheets(list: { at: Vector3[]; uv: number[][] }[]) {
  const spots: number[] = [], uv: number[] = [];
  for (const s of list) for (const i of [0, 1, 2, 0, 2, 3]) {
    spots.push(s.at[i].x, s.at[i].y, s.at[i].z);
    uv.push(...s.uv[i]);
  }
  const shape = new BufferGeometry();
  shape.setAttribute("position", new Float32BufferAttribute(spots, 3));
  shape.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  shape.computeVertexNormals();
  return shape;
}
/** Tread plate is laid by the meter. */
const plate = (at: Vector3[]) => {
  const w = at[0].distanceTo(at[1]) / 0.12, h = at[1].distanceTo(at[2]) / 0.12;
  return { at, uv: [[0, 0], [w, 0], [w, h], [0, h]] };
};

/** Puts a ring drawn round the axle (its middle along y) on the wheel: side 1 is the right one. */
const turned = (shape: BufferGeometry, side: number) => shape.rotateZ(-side * Math.PI / 2);
function wheels() {
  const N = level === 2 ? 36 : level === 1 ? 28 : 20, faces: BufferGeometry[] = [], treads: BufferGeometry[] = [];
  const settle = (shape: BufferGeometry, side: number) => {
    // It carries weight: a little flat where it stands, and wider there.
    const p = shape.getAttribute("position");
    for (let i = 0; i < p.count; i++) {
      const low = Math.max(0, -HUB - p.getY(i));
      if (p.getY(i) < -0.25) p.setX(i, p.getX(i) * (1 + 0.5 * (-0.25 - p.getY(i))));
      p.setY(i, p.getY(i) + low);
    }
    return shape.translate(side * OUT, HUB, 0);
  };
  for (const side of [-1, 1]) {
    const flat = (points: number[][], out: number) => {
      const shape = turned(new LatheGeometry(points.map(([r, x]) => new Vector2(r, x)), N), side * out);
      const p = shape.getAttribute("position"), uv = shape.getAttribute("uv");
      for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 - (side * out * p.getZ(i)) / (2 * TIRE), 0.5 + p.getY(i) / (2 * TIRE));
      faces.push(settle(shape, side));
    };
    flat([[0.314, 0.088], [0.29, 0.101], [0.25, 0.107], [0.21, 0.099], [0.197, 0.086], [0.19, 0.088], [0.18, 0.06], [0.166, 0.028], [0.12, 0.042], [0.084, 0.034], [0.074, 0.046], [0.04, 0.048], [0.036, 0.082], [0, 0.086]], 1);
    flat([[0.314, 0.088], [0.25, 0.104], [0, 0.05]], -1);
    const profile = [[0.314, -0.088], [0.327, -0.07], [0.333, 0], [0.327, 0.07], [0.314, 0.088]];
    const tread = turned(new LatheGeometry(profile.map(([r, x]) => new Vector2(r, x)), N), side), uv = tread.getAttribute("uv");
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 16, 0.5 + profile[i % profile.length][1] / 0.18);
    treads.push(settle(tread, side));
  }
  return { faces: joined(faces), treads: joined(treads) };
}

/** Snow lying on something flat: thicker in the middle, its edge uneven. */
const snow = (m: ReturnType<typeof maker>, x0: number, x1: number, z0: number, z1: number, y: number, high: number, own: number) => {
  const edge = [[x0, z0], [(x0 + x1) / 2, z0], [x1, z0], [x1, (z0 + z1) / 2], [x1, z1], [(x0 + x1) / 2, z1], [x0, z1], [x0, (z0 + z1) / 2]];
  const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, shift = (i: number, k: number) => (rough(own + i * 3 + k) - 0.5) * 0.03;
  const low = edge.map(([x, z], i) => V(x + shift(i, 0), y - 0.004, z + shift(i, 1)));
  const lift = (by: number, share: number) => low.map((p, i) => V(mx + (p.x - mx) * by, y + high * share * (0.75 + 0.4 * rough(own + i)), mz + (p.z - mz) * (1 - (1 - by) * 0.6)));
  const rows = [low, lift(0.985, 0.45), lift(0.86, 0.88)], mid = V(mx, y + high * 1.05, mz);
  for (let i = 0; i < 8; i++) {
    const k = (i + 1) % 8;
    for (const r of [0, 1]) m.quad([rows[r][i], rows[r + 1][i], rows[r + 1][k], rows[r][k]], SNOW, 0.97);
    m.quad([rows[2][i], mid, mid, rows[2][k]], SNOW);
  }
};

/** One of the bales on it, tied with twine, and its snow. */
function bale(b: number, { deck }: TrailerSpot) {
  const m = maker(), cap = maker();
  const { x, z, turn } = LOAD[b], [hw, h, hl] = [HALF.x, HALF.y * 2, HALF.z], c = Math.cos(turn), n = Math.sin(turn), cut = 0.035;
  const at = (u: number, y: number, v: number) => V(x + u * c + v * n, deck + y, z - u * n + v * c);
  // Along it in steps, so the twine can pull it in.
  const rows = [-1, -0.5, -0.45, -0.4, 0.4, 0.45, 0.5, 1];
  const round = (t: number) => {
    const tight = Math.abs(Math.abs(t) - 0.45) < 0.01 ? 0.018 : 0, w = hw - tight, y0 = tight / 2, y1 = h - tight;
    return [[-w, y0 + cut], [-w + cut, y0], [w - cut, y0], [w, y0 + cut], [w, y1 - cut], [w - cut, y1], [-w + cut, y1], [-w, y1 - cut]].map(([u, y]) => at(u, y, t * hl));
  };
  rows.slice(1).forEach((t, i) => {
    const [p, q] = [round(rows[i]), round(t)], tied = Math.abs(Math.abs((t + rows[i]) / 2) - 0.45) < 0.04;
    for (let k = 0; k < 8; k++) m.quad([p[k], q[k], q[(k + 1) % 8], p[(k + 1) % 8]], tied ? STRAP : STRAW, tied ? 1 : 0.88 + 0.2 * rough(b * 40 + i * 9 + k));
  });
  for (const t of [-1, 1]) { const p = round(t); m.quad([p[7], p[0], p[3], p[4]], STRAW, 0.94); m.quad([p[0], p[1], p[2], p[3]], STRAW, 0.9); m.quad([p[4], p[5], p[6], p[7]], STRAW); }
  snow(cap, x - hw + 0.005, x + hw - 0.005, z - hl + 0.01, z + hl - 0.01, deck + h, 0.075, b * 31);
  return [m.done(), cap.done()];
}

/** Everything of one plain color: the frame, the hitch, the lights and the snow. */
function frame({ long, wide, deck, ramp }: TrailerSpot) {
  const m = maker(), parts: BufferGeometry[] = [], L = long / 2, W = wide / 2;
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, paint: string, top = 1) => {
    const p = (x: number, y: number, z: number) => V(x ? x1 : x0, y ? y1 : y0, z ? z1 : z0);
    m.quad([p(0, 1, 0), p(0, 1, 1), p(1, 1, 1), p(1, 1, 0)], paint, top);
    m.quad([p(0, 0, 0), p(1, 0, 0), p(1, 0, 1), p(0, 0, 1)], paint, 0.6);
    m.quad([p(0, 0, 1), p(1, 0, 1), p(1, 1, 1), p(0, 1, 1)], paint);
    m.quad([p(1, 0, 0), p(0, 0, 0), p(0, 1, 0), p(1, 1, 0)], paint);
    m.quad([p(1, 0, 1), p(1, 0, 0), p(1, 1, 0), p(1, 1, 1)], paint);
    m.quad([p(0, 0, 0), p(0, 0, 1), p(0, 1, 1), p(0, 1, 0)], paint);
  };
  // The frame round the boards.
  for (const s of [-1, 1]) {
    const x0 = Math.min(s * W, s * (W - 0.06)), x1 = x0 + 0.06;
    box(x0, x1, deck - 0.14, deck + 0.012, -L, L, BLACK, 1.5);
    // Red and white tape along it, and an amber light in front.
    for (const [z, paint] of [[-0.98, RED], [-0.86, "#e6e9ea"], [0.64, RED], [0.76, "#e6e9ea"]] as const) m.quad([V(s * (W + 0.002), deck - 0.1, z), V(s * (W + 0.002), deck - 0.1, z + 0.12), V(s * (W + 0.002), deck - 0.05, z + 0.12), V(s * (W + 0.002), deck - 0.05, z)], paint);
    // The tail light in its own housing, sticking out by the ramp.
    const o0 = Math.min(s * W, s * (W + 0.17)), o1 = o0 + 0.17;
    box(o0, o1, deck - 0.12, deck - 0.01, L - 0.13, L, BLACK, 1.4);
    m.quad([V(o0 + 0.02, deck - 0.095, L + 0.002), V(o1 - 0.02, deck - 0.095, L + 0.002), V(o1 - 0.02, deck - 0.035, L + 0.002), V(o0 + 0.02, deck - 0.035, L + 0.002)], RED, 1.3);
    m.quad([V(s * (W + 0.172), deck - 0.095, L - 0.11), V(s * (W + 0.172), deck - 0.095, L - 0.03), V(s * (W + 0.172), deck - 0.035, L - 0.03), V(s * (W + 0.172), deck - 0.035, L - 0.11)], RED);
    // The fender's black side against the bed, its folded lip, and the step plates that hold it.
    const side = [V(s * 0.765, 0.34, -0.5), V(s * 0.765, 0.76, -0.33), V(s * 0.765, 0.76, 0.33), V(s * 0.765, 0.34, 0.5)];
    m.quad(side, EDGE);
    const lip = side.map((p) => p.clone().setX(s * 1.05));
    for (let k = 0; k < 3; k++) m.quad([lip[k], lip[k + 1], lip[k + 1].clone().add(V(0, k === 1 ? -0.028 : -0.014, k === 1 ? 0 : k ? -0.026 : 0.026)), lip[k].clone().add(V(0, k === 1 ? -0.028 : -0.014, k === 1 ? 0 : k ? -0.026 : 0.026))], EDGE, 1.3);
    m.quad([V(s * W, deck - 0.03, -0.72), V(s * W, deck - 0.03, -0.46), V(s * 1.04, deck - 0.1, -0.52), V(s * 0.86, deck - 0.08, -0.6)], EDGE, 1.2);
    m.quad([V(s * W, deck - 0.03, 0.72), V(s * W, deck - 0.03, 0.46), V(s * 1.04, deck - 0.1, 0.52), V(s * 0.86, deck - 0.08, 0.6)], EDGE, 1.2);
    // The tongue's two beams come together at the hitch.
    m.stick(V(s * 0.44, deck - 0.09, -L + 0.03), V(s * 0.055, deck - 0.09, -2.06), 0.085, BLACK);
    const at = (t: number, up: number) => V(s * (0.44 - 0.385 * t + 0.047), deck - 0.09 + up, -L + 0.03 - 1.025 * t + 0.016);
    for (const [a, b, paint] of [[0.62, 0.74, RED], [0.74, 0.86, "#e6e9ea"]] as const) m.quad([at(a, -0.022), at(b, -0.022), at(b, 0.022), at(a, 0.022)], paint);
    // The ramp's black sides.
    m.quad([V(s * (W - 0.03), deck - 0.02, L), V(s * (W - 0.03), 0.012, L + ramp), V(s * (W - 0.03), 0, L + ramp), V(s * (W - 0.03), deck - 0.16, L)], BLACK);
    if (level > 0) for (const z of [-L + 0.09, L - 0.09]) parts.push(painted(new TorusGeometry(0.03, 0.007, 5, 10).rotateY(Math.PI / 2).rotateZ(s * 0.9).translate(s * (W - 0.02), deck + 0.03, z), "#3a3f43"));
  }
  box(-W, W, deck - 0.14, deck + 0.012, -L, -L + 0.06, BLACK, 1.5);
  box(-W, W, deck - 0.14, deck + 0.012, L - 0.05, L, BLACK, 1.5);
  box(-W + 0.06, W - 0.06, deck - 0.05, deck - 0.03, -L, L, BLACK, 0.5); // the boards' dark underside
  // The board across its front.
  box(-W, W, deck - 0.02, deck + 0.24, -L - 0.03, -L, BLACK);
  box(-W, W, deck + 0.24, deck + 0.262, -L - 0.045, -L + 0.012, EDGE, 1.5);
  parts.push(rod(V(-OUT + 0.05, HUB, 0), V(OUT - 0.05, HUB, 0), 0.035, BLACK, 8));
  for (const s of [-1, 1]) m.stick(V(s * 0.66, deck - 0.12, -0.36), V(s * 0.66, HUB, 0), 0.06, BLACK);
  // The hitch: a plate with bolt holes, the coupler that drops over the ball, and its latch.
  box(-0.075, 0.075, deck - 0.2, deck + 0.02, -2.1, -2.055, EDGE, 1.3);
  for (const y of [deck - 0.17, deck - 0.09, deck - 0.02]) for (const s of [-1, 1]) parts.push(rod(V(s * 0.045, y, -2.1), V(s * 0.045, y, -2.112), 0.012, SILVER, 6));
  parts.push(
    rod(V(0, deck - 0.075, -2.1), V(0, deck - 0.07, -2.29), 0.05, "#2c3034", 9, 0.056),
    painted(new SphereGeometry(0.068, 12, 7, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.95, 1.15).translate(0, deck - 0.1, -2.31), "#2c3034"),
    rod(V(0, deck - 0.135, -2.31), V(0, deck - 0.1, -2.31), 0.075, "#2c3034", 12, 0.07),
    pipe([V(0, deck - 0.03, -2.27), V(0, deck + 0.03, -2.22), V(0, deck + 0.055, -2.15)], 0.009, SILVER),
    // The jack that holds its nose up: a steel post on a round foot, with a crank on top.
    rod(V(0, 0.02, -1.8), V(0, deck - 0.05, -1.8), 0.026, SILVER, 10),
    rod(V(0, deck - 0.12, -1.8), V(0, deck + 0.22, -1.8), 0.036, BLACK, 10),
    rod(V(0, 0.004, -1.8), V(0, 0.024, -1.8), 0.1, SILVER, 14, 0.085),
    pipe([V(0, deck + 0.22, -1.8), V(0, deck + 0.25, -1.8), V(0.12, deck + 0.26, -1.8)], 0.009, SILVER),
    rod(V(0.12, deck + 0.25, -1.8), V(0.12, deck + 0.33, -1.8), 0.016, "#111314", 8),
  );
  m.stick(V(-0.17, deck - 0.09, -1.8), V(0.17, deck - 0.09, -1.8), 0.05, BLACK);
  // Two safety chains hang from the hitch into the snow.
  for (const s of [-1, 1]) {
    const hang = (t: number) => V(s * (0.07 + 0.11 * t), deck - 0.17 - (deck - 0.185) * Math.sin(Math.min(1, t * 1.25) * Math.PI / 2), -2.07 + 0.16 * t);
    if (!strong) parts.push(pipe([0, 0.35, 0.7, 1].map(hang), 0.008, SILVER));
    else for (let k = 0; k < 11; k++) {
      const p = hang(k / 11), q = hang((k + 1) / 11), link = new TorusGeometry(0.017, 0.0048, 3, 6).scale(0.72, 1.35, 1).rotateY(k % 2 ? 0 : Math.PI / 2);
      const way = q.clone().sub(p);
      parts.push(painted(link.rotateX(Math.atan2(way.z, -way.y) * -1).translate((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2), SILVER));
    }
  }
  // A few straws dropped on the boards and down the ramp.
  for (let k = 0; k < (level === 0 ? 10 : 34); k++) {
    const z = 0.2 + 1.7 * rough(k + 400) ** 1.3, x = (rough(k + 500) - 0.5) * 1.2, a = rough(k + 600) * 3.1, r = 0.05 + 0.05 * rough(k + 700), y = z < L ? deck + 0.016 : deck + 0.016 - ((z - L) / ramp) * (deck - 0.012);
    const [dx, dz] = [Math.cos(a) * r, Math.sin(a) * r], fall = z < L ? 0 : -(dz / ramp) * deck;
    m.quad([V(x - dx, y - fall, z - dz), V(x + dx, y + fall, z + dz), V(x + dx + 0.007 * Math.sin(a), y + fall, z + dz - 0.007 * Math.cos(a)), V(x - dx + 0.007 * Math.sin(a), y - fall, z - dz - 0.007 * Math.cos(a))], "#d9b465", 0.85 + 0.3 * rough(k));
  }
  for (const s of [-1, 1]) snow(m, Math.min(s * 0.78, s * 1.035), Math.max(s * 0.78, s * 1.035), -0.3, 0.3, 0.762, 0.045, 77 + s);
  snow(m, -W + 0.03, W - 0.03, -L - 0.04, -L + 0.008, deck + 0.262, 0.024, 140);
  parts.push(m.done());
  return joined(parts);
}

/** The tread plate: the fenders' tops and ends, and the ramp. */
function plates({ long, wide, deck, ramp }: TrailerSpot) {
  const L = long / 2, W = wide / 2, list = [
    plate([V(-W + 0.03, deck + 0.012, L), V(W - 0.03, deck + 0.012, L), V(W - 0.03, 0.012, L + ramp), V(-W + 0.03, 0.012, L + ramp)]),
  ];
  for (const s of [-1, 1]) {
    const bend = [[-0.5, 0.34], [-0.33, 0.76], [0.33, 0.76], [0.5, 0.34]];
    for (let k = 0; k < 3; k++) list.push(plate([V(s * 0.76, bend[k][1], bend[k][0]), V(s * 1.05, bend[k][1], bend[k][0]), V(s * 1.05, bend[k + 1][1], bend[k + 1][0]), V(s * 0.76, bend[k + 1][1], bend[k + 1][0])]));
  }
  return sheets(list);
}

function makeTrailer(spot: TrailerSpot) {
  const { long, wide, deck } = spot, L = long / 2, W = wide / 2 - 0.05;
  const face = wheelFace(level === 2 ? 1024 : 512), tread = treadFace(), wood = planks(), steel = plateFace(), shapes = wheels();
  const pictures = [face, tread, wood, steel];
  const parts = [
    new Mesh(frame(spot), new MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.05, side: DoubleSide })),
    new Mesh(plates(spot), new MeshStandardMaterial({ ...steel, bumpScale: 0.004, roughness: 0.5, metalness: 0.25, side: DoubleSide })),
    new Mesh(sheets([{ at: [V(-W, deck + 0.008, -L + 0.05), V(-W, deck + 0.008, L - 0.04), V(W, deck + 0.008, L - 0.04), V(W, deck + 0.008, -L + 0.05)], uv: [[0, 0], [0, 1], [1, 1], [1, 0]] }]), new MeshStandardMaterial({ ...wood, bumpScale: 0.004, roughness: 0.85, side: DoubleSide })),
    new Mesh(shapes.faces, new MeshStandardMaterial({ ...face, bumpScale: 0.006, roughness: 0.66, side: DoubleSide })),
    new Mesh(shapes.treads, new MeshStandardMaterial({ ...tread, bumpScale: 0.01, roughness: 0.85, side: DoubleSide })),
  ];
  const group = new Group();
  // Its shadow gives with it, or the bed would lie in the shade of where it was.
  const depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
  const sags = sagging(spot);
  for (const look of [depth, ...parts.slice(0, 3).map((part) => part.material)]) {
    look.onBeforeCompile = (shader) => {
      shader.uniforms.uSag = sag;
      shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nuniform float uSag;").replace("#include <begin_vertex>", `#include <begin_vertex>${sags}`);
    };
    look.customProgramCacheKey = () => "sags";
  }
  for (const part of parts.slice(0, 3)) part.customDepthMaterial = depth;
  for (const part of parts) {
    part.castShadow = part.receiveShadow = true;
    settles(part, 0.17);
    group.add(part);
  }
  group.position.fromArray(spot.at);
  group.rotation.copy(leaning(spot));
  // The bales are on their own, for when he sends them flying: where each has got to, on top of where it was loaded.
  const straw = new MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: DoubleSide });
  const load = LOAD.map((_, b) => bale(b, spot).map((shape) => {
    const mesh = new Mesh(shape, straw);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    mesh.frustumCulled = false;
    return mesh;
  }));
  let shown = -1;
  const sunk = LOAD.map(() => 0), down = new Matrix4(); // how far the bales go down with it, till he knocks them off
  return {
    all: [group, ...load.flat()],
    follow(dt: number) {
      const up = Math.max(0, Math.min(1, pop.value * 8 - 7)) * barnUp();
      if (up !== shown) {
        shown = up;
        group.visible = up > 0;
        group.scale.set(1, Math.max(0.001, up), 1); // it stands up out of the card
        group.updateMatrix();
      }
      load.forEach(([hay, cap], b) => {
        hay.visible = up > 0;
        cap.visible = up > 0 && baleSnow[BALES + b] > 0;
        const moved = baleMoves[BALES + b].elements, home = Math.abs(moved[12]) + Math.abs(moved[13]) + Math.abs(moved[14]) < 1e-3;
        sunk[b] += ((home ? sag.value * share(LOAD[b].z, spot) : 0) - sunk[b]) * (home ? 1 : Math.min(1, dt * 8));
        for (const mesh of [hay, cap]) {
          mesh.matrix.multiplyMatrices(baleMoves[BALES + b], group.matrix).premultiply(down.makeTranslation(0, -sunk[b], 0));
          mesh.matrixWorldNeedsUpdate = true;
        }
      });
    },
    drop() {
      for (const mesh of load.flat()) mesh.geometry.dispose();
      straw.dispose();
      depth.dispose();
      for (const part of parts) {
        part.geometry.dispose();
        part.material.dispose();
      }
      for (const p of pictures) {
        p.map.dispose();
        p.bumpMap.dispose();
      }
    },
  };
}

/** `him`: where he is and which way he faces. */
export function Trailer({ spot, land, him }: { spot: TrailerSpot; land: () => Farmland | null; him: { current: { at: Vector3; yaw: number } } }) {
  const trailer = useMemo(() => makeTrailer(spot), [spot]);
  useEffect(() => () => trailer.drop(), [trailer]);
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.04), farm = land(), { at, yaw } = him.current;
    settle(dt, spot, [0.62, -0.75].map((along) => farm?.alongTrailer(at.x + Math.sin(yaw) * along, at.z + Math.cos(yaw) * along) ?? null));
    trailer.follow(dt);
  });
  return trailer.all.map((part) => <primitive key={part.id} object={part} />);
}
