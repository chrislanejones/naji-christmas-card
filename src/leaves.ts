// The farm's round trees get leaves: sprays of them all over each green ball, so its edge is ragged against the sky and light
// falls on leaf after leaf, with the snow still lying on top. The balls stay inside as the dark middle of the tree. One small
// picture of a spray, drawn as the farm loads, is all there is to it, so nothing more is fetched. Slow devices keep the plain balls.
import { BufferAttribute, BufferGeometry, CanvasTexture, DoubleSide, Mesh, MeshBasicMaterial, SRGBColorSpace, Vector3 } from "three";
import { popUp } from "./pop";
import { strong } from "./quality";

function chances(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

/** A spray of leaves from above, in pale tones: the tree's own colors go on top. */
function spray() {
  const S = 256, c = document.createElement("canvas"), roll = chances(41);
  c.width = c.height = S;
  const g = c.getContext("2d")!;
  for (let k = 0; k < 150; k++) {
    const way = k * 2.39996, far = 108 * Math.sqrt(1 - k / 150), long = 21 + 11 * roll(), wide = long * (0.3 + 0.08 * roll()), tone = 105 + 130 * (k / 150) + 22 * (roll() - 0.5);
    g.save();
    g.translate(S / 2 + Math.cos(way) * far, S / 2 + Math.sin(way) * far);
    g.rotate(way + (roll() - 0.5) * 1.5);
    const half = (s: number, t: number) => {
      g.fillStyle = `rgb(${t * 0.93}, ${t}, ${t * 0.86})`;
      g.beginPath();
      g.moveTo(-long * 0.55, 0);
      g.bezierCurveTo(-long * 0.25, s * wide, long * 0.3, s * wide, long * 0.62, 0);
      g.fill();
    };
    half(1, tone);
    half(-1, tone * 0.82);
    g.restore();
  }
  const picture = new CanvasTexture(c);
  picture.colorSpace = SRGBColorSpace;
  picture.anisotropy = 4;
  return picture;
}

/** Leaves for the round trees in this mesh. `trees` are x, z and how far the branches reach. */
export function growLeaves(farm: Mesh, trees: number[][]) {
  const g = farm.geometry;
  if (g.userData.leaves !== undefined) return g.userData.leaves as Mesh | null;
  g.userData.leaves = null;
  const at = g.getAttribute("position"), pop = g.getAttribute("_pop"), color = g.getAttribute("color"), index = g.index;
  if (!at || !pop || !color || !index) return null;
  farm.updateWorldMatrix(true, false);
  const P = Array.from({ length: at.count }, (_, i) => new Vector3().fromBufferAttribute(at, i).applyMatrix4(farm.matrixWorld));
  const pos: number[] = [], uvs: number[] = [], tints: number[] = [], pops: number[] = [], idx: number[] = [];
  const inside = new Set<number>(), bark = new Set<number>();
  const e1 = new Vector3(), e2 = new Vector3(), n = new Vector3(), m = new Vector3(), side = new Vector3(), up = new Vector3();
  trees.forEach(([x, z, r], which) => {
    const roll = chances(311 + which * 97), faces: { t: number[]; area: number; snow: boolean }[] = [];
    let all = 0, trunk = -1;
    for (let i = 0; i < at.count; i++) if (Math.hypot(P[i].x - x, P[i].z - z) < 0.3 && (trunk < 0 || P[i].y > P[trunk].y)) trunk = i;
    if (trunk < 0) return;
    const mine = (i: number) => Math.hypot(P[i].x - x, P[i].z - z) < r + 0.4 && Math.abs(pop.getX(i) - pop.getX(trunk)) < 0.006 && Math.abs(pop.getY(i) - pop.getY(trunk)) < 0.006;
    for (let k = 0; k < index.count; k += 3) {
      const t = [index.getX(k), index.getX(k + 1), index.getX(k + 2)];
      if (!t.every(mine)) continue;
      const [red, green, blue] = [0, 1, 2].map((c) => t.reduce((s, i) => s + color.getComponent(i, c), 0) / 3);
      const leafy = green > 1.12 * red && green > 1.3 * blue, snow = !leafy && blue > 0.35;
      if (!leafy && !snow) {
        t.forEach((i) => bark.add(i));
        continue;
      }
      if (leafy) t.forEach((i) => inside.add(i));
      const area = e1.subVectors(P[t[1]], P[t[0]]).cross(e2.subVectors(P[t[2]], P[t[0]])).length() / 2;
      const part = snow ? area * 0.22 : area; // here and there one comes up through the snow
      faces.push({ t, area: part, snow });
      all += part;
    }
    const greens = faces.filter((f) => !f.snow);
    if (!greens.length) return;
    const each = strong ? 0.05 : 0.085, size = strong ? 0.4 : 0.47;
    let owed = 0;
    for (const { t, area, snow } of faces) {
      owed += (area / all) * Math.min(strong ? 330 : 200, all / each);
      n.crossVectors(e1.subVectors(P[t[1]], P[t[0]]), e2.subVectors(P[t[2]], P[t[0]])).normalize();
      while (owed > 0) {
        owed -= 1;
        let [a, b] = [roll(), roll()];
        if (a + b > 1) [a, b] = [1 - a, 1 - b];
        m.copy(P[t[0]]).multiplyScalar(1 - a - b).addScaledVector(P[t[1]], a).addScaledVector(P[t[2]], b);
        // Each spray stands off the ball a little and leans its own way.
        const lean = up.set(roll() - 0.5, roll() - 0.5, roll() - 0.5).multiplyScalar(1.15).add(n).normalize().clone();
        side.set(-lean.z, 0.2 * (roll() - 0.5), lean.x).normalize();
        up.crossVectors(lean, side).normalize();
        const s = size * (0.75 + 0.6 * roll()) * (snow ? 0.5 : 1), turn = roll() * 6.28, own = snow ? 0.75 : 0.72 + 0.62 * roll();
        const near = snow ? greens[Math.floor(roll() * greens.length)].t : t;
        const [red, green, blue] = [0, 1, 2].map((c) => near.reduce((q, i) => q + color.getComponent(i, c), 0) / 3);
        // A winter green, deeper than the balls were, and warmer where the sun has them.
        const tint = [Math.max(red, 0.13) * 0.72 * own, Math.max(green, 0.24) * 0.86 * own, Math.max(blue, 0.06) * 0.7 * own], first = pos.length / 3;
        // Snow lies on the ones that look up.
        if (n.y > 0.3 && roll() < n.y * 0.95 - 0.12) tint.splice(0, 3, 0.95, 1, 1.12);
        m.addScaledVector(n, snow ? 0.02 : 0.05 + 0.05 * roll());
        for (let q = 0; q < 4; q++) {
          const w = turn + (q * Math.PI) / 2, [cu, cv] = [Math.cos(w) * s, Math.sin(w) * s];
          pos.push(m.x + side.x * cu + up.x * cv, m.y + side.y * cu + up.y * cv, m.z + side.z * cu + up.z * cv);
          uvs.push(q === 0 || q === 3 ? 0 : 1, q < 2 ? 0 : 1);
          tints.push(...tint);
          pops.push(pop.getX(trunk), pop.getY(trunk));
        }
        idx.push(first, first + 1, first + 2, first, first + 2, first + 3);
      }
    }
  });
  if (!idx.length) return null;
  // What was the tree is now its shaded middle, and the trunk is bark, not black.
  for (const i of inside) color.setXYZ(i, color.getX(i) * 0.07, color.getY(i) * 0.1, color.getZ(i) * 0.1);
  for (const i of bark) color.setXYZ(i, Math.min(1, color.getX(i) * 1.6 + 0.05), Math.min(1, color.getY(i) * 1.6 + 0.036), Math.min(1, color.getZ(i) * 1.6 + 0.026));
  color.needsUpdate = true;
  const shape = new BufferGeometry();
  shape.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  shape.setAttribute("uv", new BufferAttribute(new Float32Array(uvs), 2));
  shape.setAttribute("color", new BufferAttribute(new Float32Array(tints), 3));
  shape.setAttribute("_pop", new BufferAttribute(new Float32Array(pops), 2));
  shape.setIndex(idx);
  const look = popUp(new MeshBasicMaterial({ map: spray(), vertexColors: true, side: DoubleSide, alphaTest: 0.4, alphaToCoverage: true, toneMapped: false, fog: false, clippingPlanes: (farm.material as MeshBasicMaterial).clippingPlanes }), "tagged");
  const mesh = new Mesh(shape, look);
  mesh.name = "leaves";
  mesh.frustumCulled = false; // the shader moves its points
  mesh.userData.painted = true;
  g.userData.leaves = mesh;
  return mesh;
}
