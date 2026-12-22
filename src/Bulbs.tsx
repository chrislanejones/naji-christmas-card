// The barn's string lights: each bulb is one dot, a bright middle in a soft amber glow, all in one draw and with no triangles.
// Inside most are off, as it is still light out. Along the front they are on, in Christmas colors. The light they throw on the boards and the floor is painted into farm.glb (tools/lamps.mjs), so there is no live light here.
import { useEffect, useMemo } from "react";
import { BufferGeometry, CatmullRomCurve3, Color, DoubleSide, Float32BufferAttribute, LatheGeometry, Mesh, MeshBasicMaterial, Points, PointsMaterial, SphereGeometry, TubeGeometry, Vector2, Vector3 } from "three";
import { popUp } from "./pop";
import type { SceneData } from "./scene";
import { joined, painted, V } from "./shapes";

const WIDE = 0.62; // meters, glow and all
/** The kinds, as tools/lamps.mjs wrote them in scene.json: off, amber, red, green, gold, blue. */
const KINDS = ["#000000", "#ffb347", "#ff2a1c", "#1fd04a", "#ffc02e", "#2f74ff"].map((c) => new Color(c));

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
        .replace("gl_PointSize = size;", "vTint = tint;\ngl_PointSize = size * projectionMatrix[1][1] * (tint.r + tint.b > 0.0 ? 1.0 : 0.5);");
      shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vTint;").replace(
        "#include <map_particle_fragment>",
        /* glsl */ `float far = length(gl_PointCoord - 0.5) * 2.0;
        float shine = 1.0 - smoothstep(0.0, 0.1, length(gl_PointCoord - vec2(0.47, 0.46)));
        if (vTint.r + vTint.b > 0.0) {
          // On: a bright middle, its own color round that, and a soft glow.
          float glass = 1.0 - smoothstep(0.15, 0.2, far);
          diffuseColor.rgb = mix(vTint, mix(vTint, vec3(1.0, 0.95, 0.85), 0.85 * shine + 0.12), glass);
          diffuseColor.a = max(glass, 0.62 * pow(max(0.0, 1.0 - far), 2.6));
        } else {
          // Off: only the glass.
          diffuseColor.rgb = mix(vec3(0.1, 0.065, 0.04), vec3(0.5, 0.42, 0.33), shine);
          diffuseColor.a = 1.0 - smoothstep(0.22, 0.28, far);
        }`,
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

/** An old barn lamp over the doorway: a black bent pipe, a round shade of green enamel, white inside, and a big bulb. It is off. */
export function YardLamp({ scene }: { scene: SceneData }) {
  const { lamp, drop } = useMemo(() => {
    const [x, , z] = scene.spots.barn as number[], angle = scene.spots.barnAisle as number, front = (scene.spots.barnSize as number[])[0] / 2;
    // Out from the wall, up, and across. The day's light is in the colors, from above and the left, with a glint on the enamel.
    const OUT = 0.58, RIM = 3.2, BLACK = "#1f2123", n = new Vector3(), sun = new Vector3(0.55, 0.7, -0.45).normalize();
    const shaded = (shape: BufferGeometry, paint: string, glint = 0) => {
      const normal = shape.getAttribute("normal");
      return painted(shape, (_, i) => {
        const facing = Math.max(0, n.fromBufferAttribute(normal, i).dot(sun));
        return new Color(paint).multiplyScalar(0.5 + 0.85 * facing).addScalar(glint * facing ** 9);
      });
    };
    const turned = (line: number[][], sides: number) => new LatheGeometry(line.map(([r, y]) => new Vector2(r, y)), sides).translate(OUT, RIM, 0);
    // From the round plate on the wall the pipe dips, climbs over in an arch, and comes straight down.
    const pipe = new TubeGeometry(new CatmullRomCurve3([[0.05, 3.63], [0.13, 3.62], [0.24, 3.68], [0.36, 3.79], [0.46, 3.83], [0.54, 3.79], [OUT, 3.7], [OUT, 3.55]].map(([a, y]) => V(a, y, 0))), 20, 0.02, 7);
    const plate = new LatheGeometry([[0, 0.075], [0.035, 0.07], [0.065, 0.045], [0.078, 0.022], [0.108, 0.018], [0.115, 0]].map(([r, y]) => new Vector2(r, y)).reverse(), 16).rotateZ(-Math.PI / 2).translate(0, 3.63, 0);
    const shade = [[0.285, 0], [0.272, 0.045], [0.235, 0.095], [0.18, 0.13], [0.115, 0.153], [0.085, 0.172], [0.075, 0.215]];
    const shape = joined([
      shaded(pipe, BLACK, 0.12),
      shaded(plate, BLACK, 0.12),
      shaded(turned([[0.082, 0.205], [0.084, 0.225], [0.07, 0.232], [0.056, 0.31], [0.03, 0.325], [0.03, 0.39]], 14), BLACK, 0.12), // the socket's cap
      shaded(turned(shade, 24), "#1f5a34", 0.4),
      painted(turned(shade.map(([r, y]) => [r - 0.006, y - 0.002]), 24), (p) => new Color("#eceae2").multiplyScalar(0.92 - 2.2 * (p.y - RIM))),
      painted(new SphereGeometry(0.1, 14, 9).translate(OUT, RIM + 0.045, 0), (p) => new Color("#c9b48c").multiplyScalar(0.62 + 0.5 * Math.max(0, (p.x - OUT) * 5 - (p.z * 4)))), // the big round bulb, off
    ].map((p) => (p.deleteAttribute("uv"), p)));
    shape.translate(front + 0.02, 0, 0).rotateY(angle).translate(x, 0, z);
    const look = popUp(new MeshBasicMaterial({ vertexColors: true, side: DoubleSide, toneMapped: false }), "barn");
    const lamp = new Mesh(shape, look);
    lamp.name = "yard lamp";
    lamp.frustumCulled = false; // the shader moves the points
    return { lamp, drop: () => [shape, look].forEach((it) => it.dispose()) };
  }, [scene]);
  useEffect(() => drop, [drop]);
  return <primitive object={lamp} />;
}
