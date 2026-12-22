// The barn's lights: Christmas bulbs along its front, each one dot, a bright middle in a soft glow, all in one draw and with no
// triangles. The light they throw on the boards is painted into farm.glb (tools/lamps.mjs), so there is no live light here. And two
// old green lamps, both off, as it is five in the afternoon: a gooseneck over the doorway, and one that hangs inside.
import { useEffect, useMemo } from "react";
import { BoxGeometry, BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute, LatheGeometry, Mesh, MeshBasicMaterial, Points, PointsMaterial, SphereGeometry, TubeGeometry, Vector2, Vector3 } from "three";
import { popUp } from "./pop";
import type { SceneData } from "./scene";
import { joined, painted, V } from "./shapes";

const WIDE = 0.62; // meters, glow and all
/** The kinds, as tools/lamps.mjs wrote them in scene.json: red, green, gold, blue. */
const KINDS = ["#ff2a1c", "#1fd04a", "#ffc02e", "#2f74ff"].map((c) => new Color(c));

export function Bulbs({ at }: { at: number[][] }) {
  const { bulbs, drop } = useMemo(() => {
    const shape = new BufferGeometry().setAttribute("position", new Float32BufferAttribute(at.flatMap((b) => b.slice(0, 3)), 3));
    shape.setAttribute("tint", new Float32BufferAttribute(at.flatMap((b) => KINDS[b[3]].toArray()), 3));
    const look = popUp(new PointsMaterial({ size: WIDE, transparent: true, depthWrite: false, toneMapped: false, fog: false }), "barn");
    const popped = look.onBeforeCompile;
    look.onBeforeCompile = (shader, renderer) => {
      popped.call(look, shader, renderer);
      // three.js sizes dots as if every camera saw 90 degrees.
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nattribute vec3 tint;\nvarying vec3 vTint;")
        .replace("gl_PointSize = size;", "vTint = tint;\ngl_PointSize = size * projectionMatrix[1][1];");
      shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vTint;").replace(
        "#include <map_particle_fragment>",
        /* glsl */ `float far = length(gl_PointCoord - 0.5) * 2.0;
        float shine = 1.0 - smoothstep(0.0, 0.1, length(gl_PointCoord - vec2(0.47, 0.46)));
        // Its own color round a bright middle, and a soft glow.
        float glass = 1.0 - smoothstep(0.15, 0.2, far);
        diffuseColor.rgb = mix(vTint, mix(vTint, vec3(1.0, 0.95, 0.85), 0.85 * shine + 0.12), glass);
        diffuseColor.a = max(glass, 0.62 * pow(max(0.0, 1.0 - far), 2.6));`,
      );
    };
    look.customProgramCacheKey = () => "pop-bulbs";
    const bulbs = new Points(shape, look);
    bulbs.name = "bulbs";
    bulbs.frustumCulled = false; // the shader moves the points
    bulbs.renderOrder = 3;
    return { bulbs, drop: () => [shape, look].forEach((x) => x.dispose()) };
  }, [at]);
  useEffect(() => drop, [drop]);
  return <primitive object={bulbs} />;
}

/**
 * White boards on the front, from and to, up and across: round the doorway, then the square the lamp is screwed to. They only
 * meet at their edges, so nothing flickers. tools/lamps.mjs has the same list, for their shade on the wall.
 */
const WHITE = [[0, 2.88, -1.322, -1.182], [0, 2.88, 1.182, 1.322], [2.88, 3.02, -1.322, 1.322], [3.27, 3.4, -0.56, 0.56], [4.1, 4.23, -0.56, 0.56], [3.4, 4.1, -0.56, -0.43], [3.4, 4.1, 0.43, 0.56]];
const THICK = 0.06, SCREWED = 3.335; // how thick they are, and how high the lamp's plate is
const BLACK = "#1f2123", SUN = new Vector3(0.55, 0.7, -0.45).normalize();
const SHADE = [[0.285, 0], [0.272, 0.045], [0.235, 0.095], [0.18, 0.13], [0.115, 0.153], [0.085, 0.172], [0.075, 0.215]];

/** The day's light in the colors, from above and the left, with a glint. */
function shaded(shape: BufferGeometry, paint: string, glint = 0) {
  const normal = shape.getAttribute("normal"), n = new Vector3();
  return painted(shape, (_, i) => {
    const facing = Math.max(0, n.fromBufferAttribute(normal, i).dot(SUN));
    return new Color(paint).multiplyScalar(0.5 + 0.85 * facing).addScalar(glint * facing ** 9);
  });
}
/** A round shade of green enamel, white inside, with its black cap and a big bulb that is off. Its rim is at y 0. */
const lampshade = () => {
  const turned = (line: number[][], sides: number) => new LatheGeometry(line.map(([r, y]) => new Vector2(r, y)), sides);
  return [
    shaded(turned([[0.082, 0.205], [0.084, 0.225], [0.07, 0.232], [0.056, 0.31], [0.03, 0.325], [0.03, 0.39]], 14), BLACK, 0.12),
    shaded(turned(SHADE, 24), "#1f5a34", 0.4),
    painted(turned(SHADE.map(([r, y]) => [r - 0.006, y - 0.002]), 24), (p) => new Color("#eceae2").multiplyScalar(0.92 - 2.2 * p.y)),
    painted(new SphereGeometry(0.1, 14, 9).translate(0, 0.045, 0), (p) => new Color("#c9b48c").multiplyScalar(0.62 + 0.5 * Math.max(0, p.x * 5 - p.z * 4))),
  ];
};

/** The two lamps and the white boards, in one shape. */
export function BarnLamps({ scene }: { scene: SceneData }) {
  const { lamps, drop } = useMemo(() => {
    const [x, , z] = scene.spots.barn as number[], angle = scene.spots.barnAisle as number, front = (scene.spots.barnSize as number[])[0] / 2;
    const cos = Math.cos(angle), sin = Math.sin(angle), parts: BufferGeometry[] = [];
    // The boards, white like the barn's trim, with a little of every bulb's color on them.
    const bulbs = scene.bulbs.map(([bx, y, bz, kind]) => ({ at: V((bx - x) * cos - (bz - z) * sin, y, (bx - x) * sin + (bz - z) * cos), tint: KINDS[kind] }));
    const way = new Vector3(), n = new Vector3();
    const board = (y0: number, y1: number, z0: number, z1: number) => {
      const shape = new BoxGeometry(THICK, y1 - y0, z1 - z0, 1, y1 - y0 > 0.5 ? 5 : 1, z1 - z0 > 0.5 ? 6 : 1).translate(front + THICK / 2, (y0 + y1) / 2, (z0 + z1) / 2);
      shape.setIndex([...shape.index!.array].filter((_, i, all) => shape.getAttribute("normal").getX(all[i - (i % 3)]) > -0.5)); // not its back, on the wall
      const normal = shape.getAttribute("normal");
      parts.push(painted(shape, (p, i) => {
        n.fromBufferAttribute(normal, i);
        const color = new Color("#e6e2da").multiplyScalar(n.y < -0.5 ? 0.45 : 0.62 + 0.3 * Math.max(0, n.dot(SUN)));
        for (const { at, tint } of bulbs) {
          const far = way.subVectors(at, p).length();
          const light = (0.4 * Math.max(0, way.dot(n) / far)) / (far * far + 0.35);
          color.setRGB(color.r + tint.r * light, color.g + tint.g * light, color.b + tint.b * light);
        }
        return color;
      }));
    };
    for (const [y0, y1, z0, z1] of WHITE) board(y0, y1, z0, z1);
    // The gooseneck, screwed to the bottom board: from its round plate the pipe dips, climbs over in an arch, and comes straight down.
    const out = 0.58, neck = [
      shaded(new TubeGeometry(new CatmullRomCurve3([[0.05, 0], [0.13, -0.01], [0.24, 0.05], [0.36, 0.16], [0.46, 0.2], [0.54, 0.16], [out, 0.07], [out, -0.08]].map(([a, y]) => V(a, y, 0))), 20, 0.02, 7), BLACK, 0.12),
      shaded(new LatheGeometry([[0, 0.075], [0.028, 0.07], [0.045, 0.045], [0.052, 0.018], [0.06, 0]].map(([r, y]) => new Vector2(r, y)).reverse(), 14).rotateZ(-Math.PI / 2), BLACK, 0.12),
      ...lampshade().map((p) => p.translate(out, -0.43, 0)),
    ];
    parts.push(...neck.map((p) => p.translate(front + THICK, SCREWED, 0)));
    // The one inside hangs on its cord from the ridge, over the aisle, in the shade.
    const inside = [...lampshade(), shaded(new CylinderGeometry(0.009, 0.009, 1.6, 5, 1, true).translate(0, 1.15, 0), BLACK)];
    for (const p of inside) {
      const color = p.getAttribute("color");
      for (let i = 0; i < color.count; i++) color.setXYZ(i, color.getX(i) * 0.6, color.getY(i) * 0.57, color.getZ(i) * 0.54);
      parts.push(p.translate(0.3, 3.0, 0));
    }
    const shape = joined(parts.map((p) => (p.deleteAttribute("uv"), p))).rotateY(angle).translate(x, 0, z);
    const look = popUp(new MeshBasicMaterial({ vertexColors: true, side: DoubleSide, toneMapped: false }), "barn");
    const lamps = new Mesh(shape, look);
    lamps.name = "barn lamps";
    lamps.frustumCulled = false; // the shader moves the points
    return { lamps, drop: () => [shape, look].forEach((it) => it.dispose()) };
  }, [scene]);
  useEffect(() => drop, [drop]);
  return <primitive object={lamps} />;
}
