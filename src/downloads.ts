// The card's downloads, counted byte by byte for the wreath loader. No three.js here, so the
// cover can show the progress without loading the 3D code.
//
// Each file is fetched once, kept as a blob, and handed to the 3D scene as a blob: URL, so
// three.js never downloads it a second time.

const BASE = import.meta.env.BASE_URL;

/** The files the 3D card needs, by what the code calls them. */
export const FILES = {
  farm: "farm.glb",
  words: "greeting.glb",
  naji: "naji.glb",
  scene: "scene.json",
  shade: "card-shade.webp",
} as const;
export type FileKey = keyof typeof FILES;
export type Urls = Record<FileKey, string>;

// Their sizes on disk, read by vite.config.ts at build time, so progress is weighted by size.
declare const __CARD_SIZES__: Record<string, number>;
const SIZES: Record<string, number> = typeof __CARD_SIZES__ === "undefined" ? {} : __CARD_SIZES__;

type Progress = { got: number; total: number };
let progress: Progress = { got: 0, total: 1 };
let pending: Promise<Urls> | null = null;
let made: string[] = [];
const listeners = new Set<() => void>();

function emit(next: Progress) {
  progress = next;
  for (const listen of listeners) listen();
}

/** 0 to 1: how much of the card has downloaded, weighted by file size. */
export function downloaded() {
  return Math.min(1, progress.got / Math.max(1, progress.total));
}

/** Called whenever more bytes arrive. Returns the unsubscribe. */
export function onProgress(listen: () => void) {
  listeners.add(listen);
  return () => void listeners.delete(listen);
}

async function fetchOne(name: string, count: (bytes: number) => void): Promise<Blob> {
  const response = await fetch(`${BASE}${name}`);
  if (!response.ok) throw new Error(`${name}: ${response.status}`);
  const type = response.headers.get("content-type") ?? "";
  if (!response.body) {
    const blob = await response.blob();
    count(blob.size);
    return blob;
  }
  const reader = response.body.getReader();
  const parts: BlobPart[] = [];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    count(value.byteLength);
  }
  return new Blob(parts, { type });
}

/** Starts the downloads (once) and resolves with a blob: URL for each file. */
export function download(): Promise<Urls> {
  if (pending) return pending;
  const keys = Object.keys(FILES) as FileKey[];
  const weight = (k: FileKey) => SIZES[FILES[k]] ?? 100_000;
  const total = keys.reduce((sum, k) => sum + weight(k), 0);
  const got: Record<string, number> = {};
  emit({ got: 0, total });
  const count = (k: FileKey) => (bytes: number) => {
    // Never count past a file's own size, in case the server sends it bigger than expected.
    got[k] = Math.min(weight(k), (got[k] ?? 0) + bytes);
    emit({ got: Object.values(got).reduce((a, b) => a + b, 0), total });
  };
  pending = Promise.all(keys.map((k) => fetchOne(FILES[k], count(k)))).then((blobs) => {
    const urls = {} as Urls;
    keys.forEach((k, i) => {
      // GLTFLoader reads the extension to pick a parser, so keep the name on the URL.
      urls[k] = `${URL.createObjectURL(blobs[i])}#${FILES[k]}`;
      made.push(urls[k].split("#")[0]);
    });
    emit({ got: total, total });
    return urls;
  });
  return pending;
}

/** For "Try again": forget a failed or finished set of downloads and start over. */
export function restartDownloads() {
  for (const url of made) URL.revokeObjectURL(url);
  made = [];
  pending = null;
  emit({ got: 0, total: 1 });
  return download();
}
