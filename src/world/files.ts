// The farm's files in the 3D scene. downloads.ts fetches them and owns the blob: URLs; three's loaders keep what they made of
// each one under its URL, and share it. So the same farm comes back at once when it is drawn again, and nothing here may be
// disposed of while the card is open. "Try again" is the one time they are let go, once the broken scene is off the page.
import { useGLTF } from "@react-three/drei";
import { useLoader } from "@react-three/fiber";
import { use, useEffect, useMemo } from "react";
import { FileLoader, TextureLoader } from "three";
import { download, type Urls } from "../downloads";
import type { SceneData } from "../scene";
import { readScene } from "../readScene";

let used: Urls | null = null;

/** Waits for the downloads (Suspense), and reads the farm's numbers. Throws when either is no good, and the page shows the picture. */
export function useFarmFiles(): { urls: Urls; scene: SceneData } {
  const urls = use(download());
  useEffect(() => {
    used = urls;
  }, [urls]);
  const text = useLoader(FileLoader, urls.scene);
  const scene = useMemo(() => readScene(String(text)), [text]);
  return { urls, scene };
}

/** For "Try again": forget the last files so the next try parses fresh ones. */
export function forgetDownloads() {
  if (!used) return;
  // One at a time: a list here would name a single cache entry made of all three.
  for (const file of [used.farm, used.words, used.naji]) useGLTF.clear(file);
  useLoader.clear(FileLoader, used.scene);
  useLoader.clear(TextureLoader, used.shade);
  used = null;
}
