// Lays a piece of the page flat on the ground of the 3D view, so it moves with the camera as if it were painted there. The
// piece stays part of the page. `box` covers the view and holds one box, which holds the one that is laid down.
import type { PerspectiveCamera } from "three";

const matrix = (numbers: number[]) => `matrix3d(${numbers.map((n) => (Math.abs(n) < 1e-10 ? 0 : n)).join(",")})`;

/** `at` is where its middle goes, its top to the north (-z), and `pixel` how long one of its pixels is there. */
export function layFlat(box: HTMLElement, camera: PerspectiveCamera, { width, height }: { width: number; height: number }, at: { x: number; y: number; z: number; pixel: number }) {
  const outer = box.firstElementChild as HTMLElement, inner = outer.firstElementChild as HTMLElement;
  camera.updateMatrixWorld();
  const far = (camera.projectionMatrix.elements[5] * height) / 2; // how far off a pixel is a pixel
  box.style.perspective = `${far}px`;
  // The page counts down, the scene up: everything along y changes sign.
  const eye = camera.matrixWorldInverse.elements.map((n, i) => (i % 4 === 1 ? -n : n));
  outer.style.transform = `translateZ(${far}px)${matrix(eye)}translate(${width / 2}px,${height / 2}px)`;
  const p = at.pixel;
  inner.style.transform = `translate(-50%,-50%)${matrix([p, 0, 0, 0, 0, 0, p, 0, 0, p, 0, 0, at.x, at.y, at.z, 1])}`;
}
