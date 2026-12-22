// How near the camera starts to see, so that close surfaces do not flicker against each other on phones.
import { useFrame } from "@react-three/fiber";
import type { PerspectiveCamera } from "three";

/**
 * Phones tell close surfaces apart badly when the camera is made to see from 10 cm to 400 m: the paper
 * flickered against the card under it. From far off nothing is near, so start seeing further out.
 */
export function Depth() {
  useFrame(({ camera }) => {
    const cam = camera as PerspectiveCamera;
    const { x, y, z } = cam.position;
    // How far the camera is from everything on the table, a swinging page (19 high) included.
    const away = Math.hypot(Math.max(0, Math.abs(x) - 20), Math.max(0, y - 20), Math.max(0, Math.abs(z + 4) - 15));
    const near = Math.max(0.15, away * 0.6);
    if (Math.abs(near - cam.near) < near * 0.02) return;
    cam.near = near;
    cam.updateProjectionMatrix();
  }, -0.5);
  return null;
}
