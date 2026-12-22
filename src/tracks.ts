// The tiny tracks the hens leave: three toes in front and one behind, left and right in turn. Far apart where one ran
// for it, close together where it strolled. One draw of 2 triangles each; the oldest melts away as the newest is made.
import { DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, Matrix4, PlaneGeometry, ShaderMaterial, Vector3 } from "three";
import type { Farmland } from "./explore";

const MOST = 520;
const SIZE = 0.15; // a little over life size, or nobody would see them

export function makeTracks() {
  const shape = new PlaneGeometry(SIZE, SIZE).rotateX(-Math.PI / 2); // its toes point to -z
  const order = new InstancedBufferAttribute(new Float32Array(MOST).fill(-1), 1).setUsage(DynamicDrawUsage);
  shape.setAttribute("order", order);
  const look = new ShaderMaterial({
    uniforms: { uMade: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute float order;
      uniform float uMade;
      varying vec2 vAt, vSun;
      varying float vLeft;
      void main() {
        vAt = uv * 2.0 - 1.0;
        vec3 sun = vec3(-0.453, 0.665, 0.593); // SUN in World.tsx, turned round
        vSun = normalize(vec2(dot(sun, instanceMatrix[0].xyz), -dot(sun, instanceMatrix[2].xyz)));
        vLeft = order < 0.0 ? 0.0 : 1.0 - smoothstep(${(MOST * 0.6).toFixed(1)}, ${(MOST - 1).toFixed(1)}, uMade - order);
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vAt, vSun;
      varying float vLeft;
      float toe(vec2 p, vec2 tip) { // a thin dent, narrower at the claw
        float k = clamp(dot(p, tip) / dot(tip, tip), 0.0, 1.0);
        return length(p - tip * k) - mix(0.1, 0.045, k);
      }
      float foot(vec2 p) {
        p.y += 0.22;
        return min(min(toe(p, vec2(0.0, 1.0)), toe(p, vec2(-0.6, 0.72))), min(toe(p, vec2(0.6, 0.72)), toe(p, vec2(0.1, -0.5))));
      }
      void main() {
        float d = foot(vAt), soft = max(fwidth(d), 0.03);
        float dent = 1.0 - smoothstep(-soft, soft, d);
        float lip = (1.0 - smoothstep(0.02, 0.14, foot(vAt + vSun * 0.07))) * (1.0 - dent); // the far edge catches the sun
        float dark = dent * 0.46, bright = lip * 0.4, a = max(dark, bright) * vLeft;
        if (a < 0.01) discard;
        gl_FragColor = vec4(mix(vec3(0.2, 0.22, 0.32), vec3(1.0), bright / (dark + bright + 1e-4)), a);
      }`,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -4,
  });
  const mesh = new InstancedMesh(shape, look, MOST);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.count = 0;
  const m = new Matrix4(), side = new Vector3(), up = new Vector3(), back = new Vector3(), way = new Vector3(), made = look.uniforms.uMade;
  return {
    mesh,
    /** One foot down here, `foot` -1 left or 1 right, going this way. */
    press(land: Farmland, x: number, z: number, yaw: number, foot: number) {
      const e = 0.1;
      x += Math.cos(yaw) * foot * 0.05;
      z -= Math.sin(yaw) * foot * 0.05;
      if (land.inBarn(x, z) || land.onTrailer(x, z)) return;
      const y = land.height(x, z), sx = land.height(x + e, z) - land.height(x - e, z), sz = land.height(x, z + e) - land.height(x, z - e);
      if (Number.isNaN(y + sx + sz)) return;
      up.set(-sx, 2 * e, -sz).normalize();
      way.set(Math.sin(yaw), 0, Math.cos(yaw));
      side.crossVectors(way, up).normalize();
      back.crossVectors(side, up);
      const i = made.value % MOST;
      mesh.setMatrixAt(i, m.makeBasis(side, up, back).setPosition(x, y + 0.012, z));
      order.setX(i, made.value++);
      mesh.count = Math.min(MOST, made.value);
      mesh.instanceMatrix.needsUpdate = order.needsUpdate = true;
    },
    clear() {
      made.value = mesh.count = 0;
    },
    drop() {
      shape.dispose();
      look.dispose();
      mesh.dispose();
    },
  };
}
