// The barn's string lights: each bulb is one dot, a bright middle in a soft amber glow, all in one draw and with no triangles.
// The light they throw on the boards and the floor is painted into farm.glb (tools/lamps.mjs), so there is no live light here.
import { useEffect, useMemo } from "react";
import { BufferGeometry, CanvasTexture, Float32BufferAttribute, Points, PointsMaterial, SRGBColorSpace } from "three";
import { popUp } from "./pop";

const WIDE = 0.62; // meters, glow and all

function picture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const c = canvas.getContext("2d")!;
  const soft = c.createRadialGradient(64, 64, 6, 64, 64, 64);
  soft.addColorStop(0, "rgb(255 176 74 / 0.75)");
  soft.addColorStop(0.2, "rgb(255 160 58 / 0.34)");
  soft.addColorStop(0.5, "rgb(255 146 44 / 0.1)");
  soft.addColorStop(1, "rgb(255 140 40 / 0)");
  c.fillStyle = soft;
  c.fillRect(0, 0, 128, 128);
  const bulb = c.createRadialGradient(64, 64, 2, 64, 64, 11);
  bulb.addColorStop(0, "rgb(255 250 226)");
  bulb.addColorStop(0.6, "rgb(255 226 156)");
  bulb.addColorStop(0.85, "rgb(255 196 100)");
  bulb.addColorStop(1, "rgb(255 180 80 / 0)");
  c.fillStyle = bulb;
  c.fillRect(0, 0, 128, 128);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  return map;
}

export function Bulbs({ at }: { at: number[][] }) {
  const { bulbs, drop } = useMemo(() => {
    const shape = new BufferGeometry().setAttribute("position", new Float32BufferAttribute(at.flat(), 3)), map = picture();
    const look = popUp(new PointsMaterial({ map, size: WIDE, transparent: true, depthWrite: false, toneMapped: false, fog: false }), "barn");
    const popped = look.onBeforeCompile;
    look.onBeforeCompile = (shader, renderer) => {
      popped.call(look, shader, renderer);
      // three.js sizes dots as if every camera saw 90 degrees.
      shader.vertexShader = shader.vertexShader.replace("gl_PointSize = size;", "gl_PointSize = size * projectionMatrix[1][1];");
    };
    look.customProgramCacheKey = () => "pop-bulbs";
    const bulbs = new Points(shape, look);
    bulbs.name = "bulbs";
    bulbs.frustumCulled = false; // the shader moves the points
    bulbs.renderOrder = 3;
    return { bulbs, drop: () => [shape, map, look].forEach((x) => x.dispose()) };
  }, [at]);
  useEffect(() => drop, [drop]);
  return <primitive object={bulbs} />;
}
