// The barn (barn.ts), drawn in one go: its boards, battens and grain are drawn by the shader, so they stay sharp from close by, and its
// light is one color for each corner (tools/barnlight.mjs). With it the two old green lamps, both off, as it is five in the afternoon:
// a gooseneck over the doorway, and one that hangs inside. And the Christmas bulbs along its front, which are on: each is one dot, a
// bright middle in a soft glow, with no triangles.
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { BoxGeometry, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group, LatheGeometry, Mesh, MeshBasicMaterial, Points, PointsMaterial, SphereGeometry, TubeGeometry, Vector2, Vector3 } from "three";
import { buildBarn, buildDoor, BULBS, LONG, RAIL, SLIDE } from "./barn";
import { makeDoors } from "./doors";
import { GRAIN } from "./grain";
import type { Drive } from "./Naji";
import { popUp } from "./pop";
import type { SceneData } from "./scene";
import { joined, painted, V } from "./shapes";
import { show } from "./show";

const bytes = (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

function walls({ barnLight }: SceneData) {
  const made = buildBarn(), light = bytes(barnLight.corners), hidden = bytes(barnLight.hidden);
  if (light.length !== made.position.length) console.warn("barn.ts has changed: run tools/barnlight.mjs again");
  const shape = new BufferGeometry();
  shape.setAttribute("position", new BufferAttribute(made.position, 3));
  shape.setAttribute("color", new BufferAttribute(made.color, 3));
  shape.setAttribute("wood", new BufferAttribute(made.wood, 4));
  shape.setAttribute("light", new BufferAttribute(light, 3, true));
  shape.setIndex([...made.index].filter((_, i) => !(hidden[Math.floor(i / 3) >> 3] & (1 << (Math.floor(i / 3) & 7)))));
  const look = popUp(new MeshBasicMaterial({ vertexColors: true, toneMapped: false, fog: false }), "barn"), popped = look.onBeforeCompile;
  look.onBeforeCompile = (shader, renderer) => {
    popped.call(look, shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec4 wood;\nattribute vec3 light;\nvarying vec4 vWood;\nvarying vec3 vLit;")
      .replace("#include <begin_vertex>", "vWood = wood;\nvLit = light;\n#include <begin_vertex>");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec4 vWood;\nvarying vec3 vLit;\n${GRAIN}`).replace("#include <color_fragment>", `#include <color_fragment>\n${WOOD}`);
  };
  look.customProgramCacheKey = () => "pop-barn-boards";
  return { shape, look, day: daylight(made.position, light) };
}

/** The light on the front wall beside the doorway, where the doors hang: the middle one of its corners. */
function daylight(position: Float32Array, light: Uint8Array) {
  const all: number[][] = [];
  for (let i = 0; i < position.length; i += 3) if (Math.abs(position[i] - LONG) < 1e-4 && position[i + 1] > 0.3 && position[i + 1] < 3 && Math.abs(position[i + 2]) > 1.6) all.push([light[i], light[i + 1], light[i + 2]]);
  return all.sort((a, b) => a[1] - b[1])[all.length >> 1];
}

/** One sliding door, open. It is boards like the walls, so it is drawn with their look. Its light is the wall's, less on its edges and its back. */
function door(side: 1 | -1, day: number[]) {
  const made = buildDoor(side), shape = new BufferGeometry(), lit = new Uint8Array(made.position.length);
  for (let i = 0; i < lit.length; i += 3) {
    const k = made.normal[i] > 0.5 ? 1 : made.normal[i] < -0.5 ? 0.6 : made.normal[i + 1] > 0.5 ? 1 : 0.8;
    for (const d of [0, 1, 2]) lit[i + d] = day[d] * k;
  }
  shape.setAttribute("position", new BufferAttribute(made.position, 3));
  shape.setAttribute("color", new BufferAttribute(made.color, 3));
  shape.setAttribute("wood", new BufferAttribute(made.wood, 4));
  shape.setAttribute("light", new BufferAttribute(lit, 3, true));
  shape.setIndex(new BufferAttribute(made.index, 1));
  return shape;
}

const WOOD = /* glsl */ `
  {
    float kind = floor(vWood.w + 0.5), aa = fwidth(vWood.x);
    vec3 c = diffuseColor.rgb;
    if (kind == 1.0) {
      // Upright boards with a batten over every gap: lit on its left, and its shade on the board to its right.
      float n = vWood.x / 0.31, own = floor(n), x = (fract(n) - 0.5) * 0.31, on = 1.0 - smoothstep(0.026, 0.026 + aa, abs(x));
      float side = floor(n + 0.5);
      c *= 0.92 + 0.16 * dots(vec2(side, 3.0)) + 0.2 * grain(vWood.xy, dots(vec2(mix(side, own, on), on)));
      c *= 1.0 + 0.07 * on + 0.22 * line(x + 0.025, 0.003, aa);
      c *= 1.0 - 0.42 * line(x - 0.034, 0.008, aa) - 0.2 * line(x + 0.031, 0.004, aa);
      c *= 1.0 - 0.10 * smoothstep(0.7, 0.0, vWood.y) * soft(vWood.xy * vec2(9.0, 3.0)); // splashed at the foot
    } else if (kind == 2.0) {
      c *= 0.98 + 0.42 * grain(vWood.xy, vWood.z) + 0.10 * (vWood.z - 0.5);
    } else if (kind == 3.0) {
      float n = vWood.x / 0.172, own = floor(n), x = (fract(n) - 0.5) * 0.172, id = dots(vec2(own, vWood.z * 60.0));
      c *= 0.86 + 0.26 * id + 0.36 * grain(vWood.xy, id);
      c *= 1.0 - 0.72 * line(abs(x) - 0.086, 0.004, aa) + 0.10 * line(x + 0.079, 0.003, aa);
    } else if (kind == 4.0) {
      c *= 0.985 + 0.05 * (soft(vWood.xy * 3.1) - 0.5) + 0.03 * (soft(vWood.xy * 23.0) - 0.5);
    } else if (kind == 5.0) {
      c *= 1.0 + 0.09 * grain(vWood.xy, vWood.z);
    } else if (kind == 6.0) {
      vec2 p = vWood.xy;
      float straw = soft(vec2(p.x * 60.0 + p.y * 34.0, p.y * 7.0 - p.x * 9.0)) * 0.6 + soft(vec2(p.x * 11.0 - p.y * 5.0, p.y * 66.0 + p.x * 40.0)) * 0.6;
      c *= 0.62 + 0.62 * straw;
    }
    diffuseColor.rgb = c * vLit * vLit * 1.4;
  }`;

const TINTS = ["#ff2a1c", "#1fd04a", "#ffc02e", "#2f74ff"].map((c) => new Color(c));
const GLOW = 0.62; // meters, glow and all

function lights() {
  const shape = new BufferGeometry();
  shape.setAttribute("position", new Float32BufferAttribute(BULBS.flatMap((b) => b.at), 3));
  shape.setAttribute("tint", new Float32BufferAttribute(BULBS.flatMap((b) => TINTS[b.kind].toArray()), 3));
  const look = popUp(new PointsMaterial({ size: GLOW, transparent: true, depthWrite: false, toneMapped: false, fog: false }), "barn"), popped = look.onBeforeCompile;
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
  return { shape, look };
}

const BLACK = "#1f2123", SUN = new Vector3(0.55, 0.7, -0.45).normalize();
const SHADE = [[0.285, 0], [0.268, 0.055], [0.21, 0.115], [0.115, 0.153], [0.076, 0.21]];

/** The day's light in the colors, from above and the left, with a glint. */
function shaded(shape: BufferGeometry, paint: string, glint = 0) {
  const normal = shape.getAttribute("normal"), n = new Vector3();
  return painted(shape, (_, i) => {
    const facing = Math.max(0, n.fromBufferAttribute(normal, i).dot(SUN));
    return new Color(paint).multiplyScalar(0.5 + 0.85 * facing).addScalar(glint * facing ** 9);
  });
}
/** A round shade of green enamel, white inside, with its black cap and a big bulb that is off. Its rim is at y 0. */
const lampshade = (sides: number) => {
  const turned = (line: number[][], sides: number) => new LatheGeometry(line.map(([r, y]) => new Vector2(r, y)), sides);
  return [
    shaded(turned([[0.084, 0.2], [0.082, 0.228], [0.056, 0.315], [0.03, 0.32], [0.03, 0.39]], 8), BLACK, 0.12),
    shaded(turned(SHADE, sides), "#1f5a34", 0.4),
    painted(turned(SHADE.slice(0, 4).map(([r, y]) => [r - 0.006, y - 0.002]), sides), (p) => new Color("#eceae2").multiplyScalar(0.92 - 2.2 * p.y)),
    painted(new SphereGeometry(0.1, 10, 4, 0, Math.PI * 2, 1.2, Math.PI - 1.2).translate(0, 0.045, 0), (p) => new Color("#c9b48c").multiplyScalar(0.62 + 0.5 * Math.max(0, p.x * 5 - p.z * 4))),
  ];
};

function lamps() {
  const parts: BufferGeometry[] = [], out = 0.58;
  // The gooseneck, screwed to the square's bottom board: from its round plate the pipe dips, climbs over in an arch, and comes straight down.
  const neck = [
    shaded(new TubeGeometry(new CatmullRomCurve3([[0.05, 0], [0.13, -0.01], [0.24, 0.05], [0.36, 0.16], [0.46, 0.2], [0.54, 0.16], [out, 0.07], [out, -0.08]].map(([a, y]) => V(a, y, 0))), 12, 0.02, 5), BLACK, 0.12),
    shaded(new LatheGeometry([[0, 0.075], [0.042, 0.05], [0.06, 0]].map(([r, y]) => new Vector2(r, y)).reverse(), 9).rotateZ(-Math.PI / 2), BLACK, 0.12),
    ...lampshade(20).map((p) => p.translate(out, -0.43, 0)),
  ];
  parts.push(...neck.map((p) => p.translate(LONG + 0.06, 3.335, 0)));
  // The rail the doors hang from.
  parts.push(shaded(new BoxGeometry(0.03, 0.06, RAIL.half * 2).toNonIndexed().translate(RAIL.x, RAIL.y, 0), BLACK, 0.12));
  // The one inside hangs on its cord from the ridge, in the shade, clear of the tower's opening.
  for (const p of [...lampshade(14), shaded(new CylinderGeometry(0.009, 0.009, 1.4, 3, 1, true).translate(0, 1.05, 0), BLACK)]) {
    const color = p.getAttribute("color");
    for (let i = 0; i < color.count; i++) color.setXYZ(i, color.getX(i) * 0.6, color.getY(i) * 0.57, color.getZ(i) * 0.54);
    parts.push(p.translate(1.25, 3.0, 0));
  }
  return { shape: joined(parts.map((p) => (p.deleteAttribute("uv"), p))), look: popUp(new MeshBasicMaterial({ vertexColors: true, side: DoubleSide, toneMapped: false }), "barn") };
}

type Props = {
  scene: SceneData;
  him: { current: Drive };
  /** Riding Naji around: the doors open for him. */
  explore: boolean;
  calm: boolean;
  inside: (x: number, z: number) => boolean;
  /** Where his ball is, once it is there. */
  ball: () => Vector3 | undefined;
};

export function Barn({ scene, him, explore, calm, inside, ball }: Props) {
  const { barn, leaves, way, doorway, drop } = useMemo(() => {
    const [x, , z] = scene.spots.barn as number[], turn = scene.spots.barnAisle as number, barn = new Group(), boards = walls(scene), all = [boards, lamps(), lights()];
    all.forEach(({ shape, look }, i) => {
      // Parts are only moved in the file's way of folding (pop.ts), so the turn goes into the points.
      shape.rotateY(scene.spots.barnAisle as number).translate(x, 0, z);
      const mesh = i === 2 ? new Points(shape, look) : new Mesh(shape, look);
      mesh.name = ["barn", "barn lamps", "bulbs"][i];
      mesh.frustumCulled = false; // the shader moves the points
      if (i === 2) mesh.renderOrder = 3;
      barn.add(mesh);
    });
    // The doors only slide straight along the wall, so for them the whole part can move.
    const leaves = ([1, -1] as const).map((side) => {
      const mesh = new Mesh(door(side, boards.day).rotateY(turn).translate(x, 0, z), boards.look);
      mesh.name = `barn door ${side}`;
      mesh.userData.side = side;
      mesh.frustumCulled = false;
      barn.add(mesh);
      return mesh;
    });
    const way = V(Math.sin(turn), 0, Math.cos(turn)), doorway = V(x + LONG * Math.cos(turn), 0, z - LONG * Math.sin(turn));
    return { barn, leaves, way, doorway, drop: () => (leaves.forEach((mesh) => mesh.geometry.dispose()), all.forEach(({ shape, look }) => (shape.dispose(), look.dispose()))) };
  }, [scene]);
  useEffect(() => drop, [drop]);
  const doors = useMemo(() => makeDoors(), []);
  useFrame(({ camera }, delta) => {
    const { at } = him.current, far = (p?: { x: number; z: number }) => (p ? Math.hypot(p.x - doorway.x, p.z - doorway.z) : Infinity);
    const open = doors.step(show.t, Math.min(delta, 0.05), explore ? { him: far(at), eye: far(camera.position), ball: far(ball()), inside: inside(at.x, at.z) } : null, calm);
    for (const leaf of leaves) leaf.position.copy(way).multiplyScalar(-leaf.userData.side * SLIDE * (1 - open));
  });
  return <primitive object={barn} />;
}
