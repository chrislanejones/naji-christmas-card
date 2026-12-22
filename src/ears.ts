// His ears, out through the holes in the sides of his hat. In Blender they were folded down inside it (tuck_ears in
// blanket_naji.py), so these are made again from the same measurements (real_naji.py), hung on his head joint so they can turn.
import { BufferAttribute, BufferGeometry, Color, DoubleSide, Group, Matrix4, Mesh, MeshStandardMaterial, Vector3 } from "three";
import { glowing } from "./glow";

const ROWS = 13, COLS = 11, LONG = 0.19;
const along = (u: number, at: number[], much: number[]) => {
  let i = 1;
  while (i < at.length - 1 && at[i] < u) i++;
  const k = Math.min(1, Math.max(0, (u - at[i - 1]) / (at[i] - at[i - 1])));
  return much[i - 1] + (much[i] - much[i - 1]) * k;
};

/** A leaf-shaped funnel, nearly shut at the bottom, open to the front (+z), its tip (up +y) curling in toward -x. */
function leaf() {
  const at: number[] = [], color: number[] = [], index: number[] = [], c = new Color();
  const coat = new Color("#8c4524"), dark = new Color("#3a1a0e"), fuzz = new Color("#b98a58"), deep = new Color("#3a1c10");
  for (const inside of [0, 1]) for (let r = 0; r < ROWS; r++) {
    const v = -0.12 + (1.12 * r) / (ROWS - 1), u = Math.max(0, v);
    const half = along(u, [0, 0.12, 0.3, 0.5, 0.7, 0.86, 0.95, 1], [0.0275, 0.032, 0.0385, 0.0395, 0.032, 0.0195, 0.0095, 0.0008]) - inside * 0.002;
    const back = along(u, [0, 0.2, 0.5, 0.8, 1], [0.0265, 0.0255, 0.019, 0.01, 0.0005]) - inside * 0.0025;
    const spread = (along(u, [0, 0.1, 0.3, 0.6, 1], [176, 150, 112, 96, 88]) * Math.PI) / 180;
    for (let k = 0; k < COLS; k++) {
      const s = (k / (COLS - 1)) * 2 - 1, a = s * spread;
      at.push(half * Math.sin(a) - 0.02 * u ** 2.4, LONG * v, 0.006 * Math.sin(Math.PI * u) - 0.004 * u - back * (Math.cos(a) - 0.15));
      if (inside) c.copy(deep).lerp(fuzz, 0.75 * Math.abs(s) ** 1.6 * (1 - 0.5 * u));
      else c.copy(coat).lerp(dark, Math.max(0.75 * Math.abs(s) ** 6, along(u, [0, 0.72, 1], [0, 0.05, 0.85])));
      color.push(c.r, c.g, c.b);
    }
  }
  const count = ROWS * COLS;
  for (const inside of [0, 1]) for (let r = 0; r < ROWS - 1; r++) for (let k = 0; k < COLS - 1; k++) {
    const a = inside * count + r * COLS + k, b = a + 1, d = a + COLS, e = d + 1;
    if (inside) index.push(a, b, d, b, e, d);
    else index.push(a, d, b, b, d, e);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3));
  g.setAttribute("color", new BufferAttribute(new Float32Array(color), 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Seen from his head joint: x to his left, y down his face, z back to his jaw. */
const SPOT = new Vector3(0.088, -0.03, -0.045), POINTS = new Vector3(0.46, -0.74, -0.52).normalize(), OPENS = new Vector3(0.3, 0.5, -0.8);

/** From his left ear to his head joint. */
function base() {
  const up = POINTS, z = OPENS.clone().addScaledVector(up, -OPENS.dot(up)).normalize();
  return new Matrix4().makeBasis(new Vector3().crossVectors(up, z), up, z).setPosition(SPOT);
}
/** From his head joint to his left ear, and to his right one as if it were the left: for the holes in the hat (cloth.ts). */
export const toEars = () => [base().invert(), base().invert().multiply(new Matrix4().makeScale(-1, 1, 1))];

/** His left ear and his right one, to hang on his head. Turn the first child of each. */
export function makeEars() {
  const shape = leaf();
  const skin = new MeshStandardMaterial({ name: "coat", vertexColors: true, roughness: 0.88, side: DoubleSide });
  glowing(skin);
  const holders = [1, -1].map((side) => {
    const hold = new Group();
    // The right one is the left one in a mirror, so its triangles face the other way: the material shows both sides.
    hold.matrix.copy(base());
    hold.matrixAutoUpdate = false;
    const ear = new Group();
    const mesh = new Mesh(shape, skin);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    ear.add(mesh);
    hold.add(ear);
    if (side > 0) return { hold, ear };
    const mirror = new Group();
    mirror.scale.x = -1;
    mirror.add(hold);
    return { hold: mirror, ear };
  });
  return {
    holders: holders.map(({ hold }) => hold),
    turn: holders.map(({ ear }) => ear),
    drop() {
      shape.dispose();
      skin.dispose();
    },
  };
}
