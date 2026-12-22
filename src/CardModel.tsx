// The card in 3D: a 5×7 hard card lying on the green table. Shut, it is the same as the page's
// own closed card (which shows while three.js loads), seen from straight above. Opening, the
// cover swings over to the left on its fold and the camera moves back and down to the back
// camera, past the card's bottom edge. The farm then grows up out of the glued-in board (World).
import { Html } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Group, Mesh, MeshBasicMaterial, SRGBColorSpace, Vector3, type PerspectiveCamera } from "three";
import { closedView, coverAngle, EDGE, growView, INNER, PAGE, SPREAD, UNFOLD, unfold, Y, type View } from "./card";
import { CIRCUIT, circuitUrl } from "./circuit";
import { level } from "./strong";
import { smoother } from "./scene";
import { FLAT, peel, show } from "./show";

const PINE = "#1f4a38";
const PINE_SIDE = "#173a2c";
const CREAM = "#ece7da";
const SNOW = "#eef2f6";
const BOARD_SIDE = "#d9d4c6";

/**
 * The farm lying flat, for "How this was made": its ground picture and the snow round it, printed on
 * the board. The farm (World) hands over the picture and the snow's color, and is hidden meanwhile.
 */
export const print = {
  ground: new MeshBasicMaterial({ toneMapped: false }),
  snow: new MeshBasicMaterial({ toneMapped: false, color: SNOW }),
};
/** The ground picture's place on the board: x from -17 to 17, z from -13.6 to 5.6. */
const GROUND = { x: 17, z0: -13.6, z1: 5.6 };

type Props = {
  /** "How this was made" is open: draw the card's insides. */
  made: boolean;
  /** Opened (or opening). Shut, no frames are drawn, so the hand-over is set up again here. */
  open: boolean;
  name: string;
  from: string;
  calm: boolean;
  /** Shown on the board while the farm downloads: the wreath. */
  loader?: ReactNode;
  /** Opened, with the cover's picture drawn and a frame on screen: the page's own card can go. */
  onShown: () => void;
};

/** A box with its top one color and its sides another (unlit, like the farm). */
function boardMaterials(top: string, side: string) {
  const s = new MeshBasicMaterial({ color: side, toneMapped: false });
  const t = new MeshBasicMaterial({ color: top, toneMapped: false });
  return [s, s, t, s, s, s];
}

export function CardModel({ made, open, name, from, calm, loader, onShown }: Props) {
  const { camera, size } = useThree();
  const cover = useRef<Group>(null);
  const leftShadow = useRef<MeshBasicMaterial>(null);
  const loaderBox = useRef<HTMLDivElement>(null);
  const views = useMemo(() => ({ shut: view(), open: view() }), []);
  const shown = useRef(false);
  const flap = useRef<Group>(null);
  const flat = useRef<Group>(null);
  const under = useRef<Mesh>(null);
  const tapes = useRef<Group>(null);
  const insides = useInsides(made);
  const halves = useMemo(() => [printHalf(-1), printHalf(1)], []);
  const front = useCoverPicture(name, from);

  const outerBox = useMemo(() => new BoxGeometry(PAGE.w, Y.outerT, PAGE.h), []);
  const innerBox = useMemo(() => new BoxGeometry(PAGE.w - 1.5, Y.innerT, INNER.z1 - INNER.z0), []);
  const outerMats = useMemo(() => boardMaterials(PINE, PINE_SIDE), []);
  const innerMats = useMemo(() => boardMaterials(SNOW, BOARD_SIDE), []);
  const shadow = useMemo(() => shadowTexture(), []);

  useFrame((_, delta) => {
    // The cover's swing is wall time, before the clock starts: shut while closed, then open.
    if (show.state === "closed") unfold.u = 0;
    else if (calm) unfold.u = 1;
    else if (unfold.hold > 0) unfold.hold -= Math.min(delta, 0.05);
    else if (!show.manual) unfold.u = Math.min(1, unfold.u + Math.min(delta, 0.05) / UNFOLD); // tests set it
    const u = unfold.u;
    if (cover.current) cover.current.rotation.z = coverAngle(u);
    if (leftShadow.current) leftShadow.current.opacity = 0.42 * u;
    if (loaderBox.current) loaderBox.current.style.opacity = String(Math.min(1, Math.max(0, (u - 0.8) / 0.2)));

    // The board's right half: taped down, or turned over onto the left.
    // Unseen, its picture never reaches the graphics chip.
    if (under.current) under.current.visible = peel.u > 0;
    if (flap.current && flat.current && tapes.current) {
      flap.current.rotation.z = Math.PI * smoother((peel.u - FLAT) / (0.94 - FLAT));
      flat.current.visible = halves[1].visible = halves[1].snow.visible = tapes.current.visible = peel.u >= FLAT;
    }

    // The camera, until the show's clock takes over: straight down on the shut card, then back
    // and down to the back camera as the cover opens.
    if (show.state === "playing" || show.state === "done") return;
    const cam = camera as PerspectiveCamera;
    const aspect = size.width / Math.max(1, size.height);
    const share = Math.min(0.8 * size.height, 0.92 * size.width * 1.4) / size.height;
    closedView(aspect, share, views.shut);
    growView(aspect, views.open);
    const w = smoother(u);
    cam.position.copy(views.shut.at).lerp(views.open.at, w);
    cam.fov = views.shut.fov + (views.open.fov - views.shut.fov) * w;
    cam.updateProjectionMatrix();
    cam.lookAt(views.shut.look.lerp(views.open.look, w));
  }, -0.5);

  // Once opened with the cover's picture on, the 3D card stands in for the page's closed card.
  useEffect(() => {
    if (!open) shown.current = false;
  }, [open]);
  useFrame(() => {
    if (shown.current || !front.ready || show.state === "closed") return;
    shown.current = true;
    requestAnimationFrame(onShown);
  });

  const right = SPREAD.x + PAGE.w / 2;
  const left = SPREAD.x - PAGE.w / 2;
  const innerY = Y.inner - Y.innerT / 2;
  const outerY = Y.outer - Y.outerT / 2;
  const floor = Y.outer - Y.outerT - 0.02;
  // The cover turns about the fold at the inner board's top, so shut it lies on the right page.
  const pivot = Y.inner;
  return (
    <group>
      {/* Soft shadows on the table: the right page's, and the cover's once it lies open. */}
      <mesh rotation-x={-Math.PI / 2} position={[right + 0.5, floor, SPREAD.z + 0.8]}>
        <planeGeometry args={[PAGE.w + 4, PAGE.h + 4]} />
        <meshBasicMaterial map={shadow} transparent opacity={0.42} depthWrite={false} color="#0b2016" toneMapped={false} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[left + 0.5, floor, SPREAD.z + 0.8]}>
        <planeGeometry args={[PAGE.w + 4, PAGE.h + 4]} />
        <meshBasicMaterial ref={leftShadow} map={shadow} transparent opacity={0} depthWrite={false} color="#0b2016" toneMapped={false} />
      </mesh>

      {/* The right page: a plain cream page, with the board's right half taped over it. */}
      <Page x={right} outerY={outerY} innerY={innerY} outerBox={outerBox} outerMats={outerMats} side={1} />
      <group ref={flap} position={[SPREAD.x, Y.inner, 0]}>
        <group position={[-SPREAD.x, -Y.inner, 0]}>
          <mesh geometry={innerBox} material={innerMats} position={[right - 0.75, innerY, (INNER.z0 + INNER.z1) / 2]} />
          <primitive object={halves[1]} />
          <primitive object={halves[1].snow} />
          {/* Its underside: the foil, the battery and the chip board. */}
          <mesh ref={under} visible={false} rotation-x={Math.PI / 2} position={[right - 0.75, Y.inner - Y.innerT - 0.006, (INNER.z0 + INNER.z1) / 2]}>
            <planeGeometry args={[PAGE.w - 1.5, INNER.z1 - INNER.z0]} />
            <meshBasicMaterial map={insides} toneMapped={false} />
          </mesh>
        </group>
      </group>
      {/* The tape that held it, left on the page. */}
      <group ref={tapes} visible={false}>
        {[-11.5, 3.5].map((z, i) => (
          <mesh key={z} rotation={[-Math.PI / 2, 0, i ? 0.12 : -0.08]} position={[INNER.x1 + 0.1, Y.outer + 0.012, z]}>
            <planeGeometry args={[1.9, 1.1]} />
            <meshBasicMaterial color="#dccb95" transparent opacity={0.75} toneMapped={false} />
          </mesh>
        ))}
      </group>
      {/* The farm folded flat, on the left half. */}
      <group ref={flat} visible={false}>
        <primitive object={halves[0]} />
        <primitive object={halves[0].snow} />
      </group>
      {/* The fold line, where the margins show it. */}
      <mesh rotation-x={-Math.PI / 2} position={[SPREAD.x, Y.outer + 0.006, SPREAD.z]}>
        <planeGeometry args={[0.08, PAGE.h - 2 * EDGE]} />
        <meshBasicMaterial color="#b9b29f" toneMapped={false} />
      </mesh>

      {/* The cover: its inside is the left page; its front is the picture. */}
      <group ref={cover} position={[SPREAD.x, pivot, 0]}>
        <group position={[0, -pivot, 0]}>
          <Page x={left} outerY={outerY} innerY={innerY} outerBox={outerBox} innerBox={innerBox} outerMats={outerMats} innerMats={innerMats} side={-1} />
          <mesh rotation-x={Math.PI / 2} position={[left, Y.outer - Y.outerT - 0.004, SPREAD.z]}>
            <planeGeometry args={[PAGE.w, PAGE.h]} />
            <meshBasicMaterial map={front.texture} toneMapped={false} />
          </mesh>
        </group>
      </group>

      {/* Right where "Merry Christmas from Chris, Becky and Naji" writes itself in (the greeting's
          middle in scene.json), and about as big as the words. It stays here, empty, once the wreath
          has gone: taking Html away makes it clean up twice, which threw an error on Close. */}
      <Html transform rotation-x={-Math.PI / 2} position={[6.23, Y.inner + 0.05, -0.5]} distanceFactor={13} pointerEvents="none" zIndexRange={[5, 0]}>
        <div ref={loaderBox} style={{ opacity: 0 }}>
          {loader}
        </div>
      </Html>
    </group>
  );
}

type PageProps = {
  x: number;
  outerY: number;
  innerY: number;
  outerBox: BoxGeometry;
  /** Its half of the glued-in board, when it is glued. */
  innerBox?: BoxGeometry;
  outerMats: MeshBasicMaterial[];
  innerMats?: MeshBasicMaterial[];
  /** 1 the right page, -1 the left: the glued-in board's half runs right up to the fold. */
  side: 1 | -1;
};

/** One page: the green card stock with its cream face, and its half of the glued-in board. */
function Page({ x, outerY, innerY, outerBox, innerBox, outerMats, innerMats, side }: PageProps) {
  return (
    <group>
      <mesh geometry={outerBox} material={outerMats} position={[x, outerY, SPREAD.z]} />
      {/* The cream face runs right up to the fold; the green stock shows on the other three sides. */}
      <mesh rotation-x={-Math.PI / 2} position={[x - (side * EDGE) / 2, Y.outer + 0.003, SPREAD.z]}>
        <planeGeometry args={[PAGE.w - EDGE, PAGE.h - 2 * EDGE]} />
        <meshBasicMaterial color={CREAM} toneMapped={false} />
      </mesh>
      {innerBox && <mesh geometry={innerBox} material={innerMats} position={[x - (side * 1.5) / 2, innerY, (INNER.z0 + INNER.z1) / 2]} />}
    </group>
  );
}

/** Half of the flat farm, left (-1) or right (1), a hair above the board, with the snow under it. */
function printHalf(side: 1 | -1) {
  const quad = (x: number, z0: number, z1: number, y: number) => {
    const [a, b] = side < 0 ? [-x, 0] : [0, x];
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array([a, y, z0, b, y, z0, a, y, z1, b, y, z1]), 3));
    const [u0, u1] = side < 0 ? [0, 0.5] : [0.5, 1];
    g.setAttribute("uv", new BufferAttribute(new Float32Array([u0, 0, u1, 0, u0, 1, u1, 1]), 2));
    g.setIndex([0, 2, 1, 1, 2, 3]);
    return g;
  };
  const ground = new Mesh(quad(GROUND.x, GROUND.z0, GROUND.z1, Y.inner + 0.04), print.ground);
  return Object.assign(ground, { snow: new Mesh(quad(INNER.x1, INNER.z0, INNER.z1, Y.inner + 0.012), print.snow) });
}

/** The card's insides as a picture, drawn the first time About opens. Slow devices get a blank side. */
function useInsides(wanted: boolean) {
  const { gl, invalidate } = useThree();
  const texture = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = level === 0 ? 8 : CIRCUIT.w;
    c.height = level === 0 ? 8 : CIRCUIT.h;
    const g = c.getContext("2d")!;
    g.fillStyle = "#e6dfcd";
    g.fillRect(0, 0, c.width, c.height);
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    t.center.set(0.5, 0.5);
    t.rotation = Math.PI; // like the cover, it lies face down until it turns over
    t.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
    return t;
  }, [gl]);
  const drawn = useRef(false);
  useEffect(() => {
    if (!wanted || drawn.current || level === 0) return;
    drawn.current = true;
    const img = new Image();
    img.onload = () => {
      (texture.image as HTMLCanvasElement).getContext("2d")!.drawImage(img, 0, 0, CIRCUIT.w, CIRCUIT.h);
      texture.needsUpdate = true;
      invalidate();
    };
    img.src = circuitUrl();
  }, [wanted, texture, invalidate]);
  return texture;
}

function view(): View {
  return { at: new Vector3(), look: new Vector3(), fov: 30 };
}

/** A soft dark rectangle, blurred at its edges, for the card's shadow on the table. */
function shadowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  g.filter = "blur(14px)";
  g.fillStyle = "#fff";
  g.fillRect(34, 34, 188, 188);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

/** The cover's front, drawn like the page's closed card: green, stitched edge, Naji, the greeting. */
function useCoverPicture(name: string, from: string) {
  const state = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 1000;
    c.height = 1400;
    const texture = new CanvasTexture(c);
    texture.colorSpace = SRGBColorSpace;
    texture.center.set(0.5, 0.5);
    texture.rotation = Math.PI; // the cover lies face down while open: shut, it turns over
    texture.anisotropy = 8;
    return { canvas: c, texture, ready: false };
  }, []);
  useEffect(() => {
    let live = true;
    const img = new Image();
    img.src = `${import.meta.env.BASE_URL}naji-hat.jpg`;
    Promise.all([img.decode().catch(() => {}), document.fonts.load('110px "Pacifico"').catch(() => {})]).then(() => {
      if (!live) return;
      drawCover(state.canvas, img, name, from);
      state.texture.needsUpdate = true;
      state.ready = true;
    });
    return () => {
      live = false;
    };
  }, [state, name, from]);
  return state;
}

function drawCover(c: HTMLCanvasElement, img: HTMLImageElement, name: string, from: string) {
  const g = c.getContext("2d")!;
  const W = c.width, H = c.height;
  g.fillStyle = PINE;
  g.fillRect(0, 0, W, H);
  g.strokeStyle = "rgba(243,233,214,0.78)";
  g.lineWidth = 7;
  g.setLineDash([26, 16]);
  g.strokeRect(46, 46, W - 92, H - 92);
  // Naji in his hat, in a stitched ring.
  const r = 230, cx = W / 2, cy = H * 0.36;
  g.setLineDash([22, 14]);
  g.beginPath();
  g.arc(cx, cy, r + 14, 0, Math.PI * 2);
  g.stroke();
  g.save();
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.clip();
  g.fillStyle = "#173a2c";
  g.fillRect(cx - r, cy - r, 2 * r, 2 * r);
  if (img.naturalWidth) g.drawImage(img, cx - r, cy - r, 2 * r, 2 * r);
  g.restore();
  // The greeting.
  g.setLineDash([]);
  g.fillStyle = "#f3e9d6";
  g.textAlign = "center";
  g.textBaseline = "middle";
  const lines = name ? ["Merry Christmas,", name] : ["Merry", "Christmas"];
  let size = 118;
  g.font = `${size}px Pacifico, Georgia, cursive`;
  while (Math.max(...lines.map((l) => g.measureText(l).width)) > W - 180 && size > 60) {
    size -= 4;
    g.font = `${size}px Pacifico, Georgia, cursive`;
  }
  lines.forEach((l, i) => g.fillText(l, cx, H * 0.7 + i * size * 1.3));
  if (!from) return;
  const y = H * 0.7 + lines.length * size * 1.3;
  for (size = 58; size > 26; size -= 2) {
    g.font = `${size}px Pacifico, Georgia, cursive`;
    if (g.measureText(`from ${from}`).width < W - 180) break;
  }
  g.fillText(`from ${from}`, cx, y);
}
