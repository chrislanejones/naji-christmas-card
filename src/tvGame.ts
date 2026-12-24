// "Donkey vs Horses", the game on the barn's TV: a racer from the 1990s, 256 by 192, drawn in boxes. Title, pick a car, race,
// who won, and round again. You pick the car and
// steer it, with left and right. Leave it alone and it plays itself.
// No three.js here: BarnTv.tsx shows its title in the barn, page/Arcade.tsx plays it, and the unit tests can run a race.

export const WIDE = 256, HIGH = 192;
export type Part = "title" | "pick" | "race" | "end";
type Pen = Pick<CanvasRenderingContext2D, "fillStyle" | "fillRect">;

/** Seconds for each, if nothing is pressed. */
const LONG = { title: 5, pick: 8, race: 21, end: 6 };
/** The three donkeys: how far ahead each starts, and when each car passes it. */
const AHEAD = [2.2, 4.4, 6.6], PASS = [[4.5, 9, 15.5], [3, 5, 7.5]];
/** The big car stops for the hay by the road, and one after the other they go by. */
const HAY = 13, BY = [15.4, 16.6, 17.8];

const GLYPHS: Record<string, string> = Object.fromEntries(
  `A 0E11111F111111|B 1E11111E11111E|C 0E11101010110E|D 1E11111111111E|E 1F10101E10101F|F 1F10101E101010|G 0E11101713110F|H 1111111F111111|I 0E04040404040E|K 11121418141211
L 1010101010101F|M 111B1515111111|N 11191915131311|O 0E11111111110E|P 1E11111E101010|R 1E11111E141211|S 0F10100E01011E|T 1F040404040404|U 1111111111110E|V 11111111110A04
W 1111111515150A|Y 11110A04040404|1 040C040404040E|2 0E11010608101F|3 1E01010E01011E|4 02060A121F0202|! 04040404040004|> 10181C1E1C1810|- 0000001F000000`
    .split(/[|\n]/).map((g) => g.split(" ") as [string, string]));

const ease = (a: number, b: number, t: number) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); };

export function makeGame() {
  const now = { part: "title" as Part, t: 0, car: 0, gone: 0, across: 0 };

  /** How far ahead of the horse donkey `i` is. Behind him it is below 0. */
  const ahead = (i: number) => {
    const pass = PASS[now.car][i];
    if (now.car === 1 && now.t > HAY) return -1.2 + 5 * Math.max(0, now.t - BY[i] + 0.8) ** 1.3;
    return now.t < pass ? AHEAD[i] * (1 - ease(0, pass, now.t) * 0.999) : -0.9 * (now.t - pass);
  };
  const place = () => 1 + AHEAD.filter((_, i) => ahead(i) > 0).length;
  const speed = () => (now.car ? (0.25 + 0.95 * ease(0, 4, now.t)) * (1 - ease(HAY - 1.6, HAY, now.t)) : 0.35 + 0.5 * ease(0, 1.5, now.t));

  const next = () => {
    if (now.part === "end") now.car = 1 - now.car; // the other one, unless you say so
    now.part = now.part === "pick" ? "race" : now.part === "race" ? "end" : "pick";
    now.t = now.gone = now.across = 0;
  };

  return {
    now, place,
    /** `steer`: left or right, -1 to 1. */
    step(dt: number, steer: number) {
      now.t += dt;
      if (now.part === "pick" && steer) now.car = steer < 0 ? 0 : 1;
      if (now.part === "race") {
        now.gone += speed() * dt;
        now.across = Math.max(-1, Math.min(1, now.across + steer * dt * 1.8));
      }
      if (now.t > LONG[now.part]) next();
    },
    /** Start, or a tap on the picture: on with it. `side`: the half that was tapped, 0 or 1, which picks that car first. */
    press(side?: number) {
      if (now.part === "race" || now.t < 0.3) return;
      if (now.part === "pick" && side !== undefined && side !== now.car) now.car = side;
      else next();
    },
    draw(c: Pen) {
      const box = (color: string, x: number, y: number, w: number, h: number) => {
        c.fillStyle = color;
        c.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
      };
      const write = (words: string, middle: number, y: number, size: number, color: string, under?: string) => {
        const x0 = Math.round(middle - ((words.length * 6 - 1) * size) / 2);
        for (const [shade, off] of [[under, Math.max(1, size - 1)], [color, 0]] as const) if (shade) [...words].forEach((letter, i) => {
          const rows = GLYPHS[letter];
          for (let r = 0; rows && r < 7; r++) for (let k = 0; k < 5; k++)
            if ((parseInt(rows.slice(r * 2, r * 2 + 2), 16) >> (4 - k)) & 1) box(shade, x0 + (i * 6 + k) * size + off, y + r * size + off, size, size);
        });
      };
      /** Boxes round a middle at the bottom, `s` dots to each of its own. */
      const at = (x: number, y: number, s: number) => (color: string, l: number, up: number, w: number, h: number) => box(color, x + l * s, y - up * s, w * s, h * s);
      const COAT = ["#a4521f", "#7c3a14", "#4a200c"], GRAY = ["#bdb8af", "#97928a", "#4a4644"];

      /** Out of the roof, from behind: a horse in a Santa hat, or a donkey with those ears. */
      const headBack = (b: ReturnType<typeof at>, donkey: boolean, up: number) => {
        const [coat, shade, mane] = donkey ? GRAY : COAT;
        if (donkey) for (const s of [-1, 1]) {
          b(coat, s * 4.5 - 1.5, up + 25, 3, 13);
          b("#d9b7a8", s * 4.5 - 0.5, up + 23, 1, 9);
        } else for (const s of [-1, 1]) b(coat, s * 4 - 1.5, up + 16, 3, 5);
        b(coat, -5, up + 13, 10, 13);
        b(shade, 3, up + 13, 2, 13);
        b(mane, -1.5, up + 13, 3, 13);
        if (donkey) return;
        b("#d32030", -4, up + 19, 8, 5);
        b("#d32030", -2, up + 22, 6, 3);
        b("#ffffff", -5, up + 15, 10, 3);
        b("#ffffff", 4, up + 21, 3, 3);
      };
      const carBack = (x: number, y: number, s: number, big: boolean, color: string, dark: string, donkey: boolean, bob = 0) => {
        const b = at(x, y - bob, s), w = big ? 22 : 15, h = big ? 15 : 11, top = big ? 13 : 9;
        box("#00000055", x - w * s, y - s, w * 2 * s, 3 * s);
        for (const e of [-1, 1]) b("#15151a", e * (w - 4) - 3, 5, 6, 6);
        headBack(b, donkey, h + top - 3);
        b(color, -w + 4, h + top - 2, w * 2 - 8, top);
        b("#9fd4f2", -w + 7, h + top - 5, w * 2 - 14, top - 5);
        b(color, -w, h + 2, w * 2, h - 2);
        b(dark, -w, 6, w * 2, 3);
        for (const e of [-1, 1]) b("#ff3b2f", e * (w - 4) - 2.5, h - 1, 5, 3);
        b("#f5f1df", -4, h - 3, 8, 3);
      };
      /** From the side, for picking: it faces right. */
      const carSide = (x: number, y: number, s: number, big: boolean, color: string, dark: string, donkey: boolean) => {
        const b = at(x, y, s), w = big ? 25 : 16, h = big ? 11 : 9, roof = big ? 21 : 17, [coat, shade, mane] = donkey ? GRAY : COAT;
        b(coat, -4, roof + 14, 8, 15); // the neck, and a long face
        b(mane, -6, roof + 15, 3, 15);
        b(coat, -3, roof + 18, 10, 8);
        b(coat, 6, roof + 15, 7, 6);
        b(shade, 10, roof + 14, 4, 5);
        b("#101014", 3, roof + 16, 2, 2);
        if (donkey) for (const e of [-4, 0]) b(coat, e, roof + 29, 2.5, 12);
        else {
          b(coat, 0, roof + 21, 2, 4);
          b("#d32030", -5, roof + 23, 9, 4);
          b("#d32030", -8, roof + 24, 5, 4);
          b("#ffffff", -5, roof + 20, 10, 2);
          b("#ffffff", -10, roof + 21, 3, 3);
        }
        b(color, big ? -15 : -9, roof, big ? 28 : 18, roof - h);
        b("#9fd4f2", big ? -12 : -7, roof - 2, big ? 10 : 6, roof - h - 3);
        b("#9fd4f2", big ? 1 : 1, roof - 2, big ? 9 : 6, roof - h - 3);
        b(color, -w, h + 2, w * 2, h - 2);
        b(dark, -w, 6, w * 2, 2);
        b("#ffe58a", w - 3, h, 3, 3);
        for (const e of [-1, 1]) {
          b("#15151a", e * w * 0.6 - 4, 7, 8, 8);
          b("#c9ccd2", e * w * 0.6 - 1.5, 4.5, 3, 3);
        }
        if (big) for (const k of [0, 4]) b("#d0d4da", 15 + k, h + 6, 2, 4); // pipes out of the hood
      };
      const night = () => {
        box("#0a0a20", 0, 0, WIDE, HIGH);
        for (let i = 0; i < 46; i++) box(i % 5 ? "#39406e" : "#aab4e6", (i * 97) % 256, (i * 53) % 128, 1, 1);
      };

      if (now.part === "title") {
        night();
        write("DONKEY", 128, 8, 5, "#ff9a2e", "#a32116");
        write("VS", 128, 47, 2, "#ffffff");
        write("HORSES", 128, 65, 5, "#ff5a4a", "#7a1230");
        box("#3a3d48", 0, 142, WIDE, 18);
        for (let x = 6; x < WIDE; x += 32) box("#f0e6c0", x, 150, 16, 2);
        carSide(72, 150, 1, true, "#3f7bd8", "#23498c", true);
        carSide(186, 150, 1, false, "#e0a21c", "#96650c", false);
        if (now.t % 1.2 < 0.8) write("PRESS START", 128, 169, 2, "#ffe14d");
        return;
      }

      if (now.part === "pick") {
        night();
        write("PICK YOUR CAR", 128, 10, 3, "#ffe14d", "#a32116");
        for (const k of [0, 1]) {
          const on = now.car === k, x = k ? 190 : 66, flash = on && Math.floor(now.t * 5) % 2 === 0;
          box(on ? (flash ? "#ffe14d" : "#ff9a2e") : "#39406e", x - 58, 42, 116, 116);
          box(on ? "#26305e" : "#12142c", x - 55, 45, 110, 110);
          carSide(x - 1, 122, k ? 1.45 : 1.3, k === 1, k ? "#d32f3c" : "#e0a21c", k ? "#84141f" : "#96650c", false);
          write(k ? "MORE" : "LESS", x, 129, 1, on ? "#ffffff" : "#7d86b8");
          write("HORSEPOWER", x, 140, 1, on ? "#ffffff" : "#7d86b8");
        }
        const left = Math.ceil(LONG.pick - now.t);
        write(left > 3 ? "LEFT OR RIGHT" : `GO IN ${left}`, 128, 166, 2, "#ffffff");
        return;
      }

      const won = now.car === 0;
      if (now.part === "end") {
        night();
        write(won ? "HORSES WIN!" : "HEE HAW!", 128, 14, won ? 3 : 4, "#ffe14d", "#a32116");
        write(won ? "1ST PLACE" : "THE DONKEYS WIN", 128, 48, 2, "#ffffff");
        const hop = Math.abs(Math.sin(now.t * 7)) * 5;
        box("#3a3d48", 0, 138, WIDE, 22);
        if (won) carSide(128, 150 - hop, 1.7, false, "#e0a21c", "#96650c", false);
        else [["#3f7bd8", "#23498c"], ["#3fa65a", "#1f6433"], ["#a05ad0", "#5d2f80"]].forEach(([a, b], i) => carSide(44 + i * 84, 150 - Math.abs(Math.sin(now.t * 7 + i)) * 5, 1.25, false, a, b, true));
        write(won ? "LESS IS MORE" : "HORSE STOPPED FOR HAY", 128, 170, won ? 2 : 1, "#ffffff");
        return;
      }

      // The race. A row of the road is `p` big, from far (0) to near (1), and 1 / p - 1 away.
      const SKY = 78, DEEP = HIGH - SKY, bend = Math.sin(now.gone * 0.55) * 80 * ease(0, 3, now.t), braked = won ? 0 : ease(HAY - 1.6, HAY, now.t);
      const wide = (p: number) => 5 + p * 112, middle = (p: number) => 128 + bend * (1 - p) ** 2 - braked * 62 * p;
      ["#4a7fd0", "#6b9be0", "#92b8ec", "#bcd3f2", "#f0dcc4"].forEach((color, i) => box(color, 0, i * 16, WIDE, 17));
      for (let x = 0; x < WIDE; x += 2) { // the Blue Ridge, sliding by in the bends
        const a = (x + now.gone * 26 + bend * 0.6) * 0.045, up = 11 + 6 * Math.sin(a) + 4 * Math.sin(a * 2.3 + 1);
        box("#6f86b8", x, SKY - up, 2, up);
        box("#8fa2cb", x, SKY - up, 2, 2);
      }
      for (let y = 0; y < DEEP; y += y < 24 ? 1 : 2) {
        const h = y < 24 ? 1 : 2, p = (y + 1) / DEEP, stripe = Math.floor((1 / p - 1) * 1.1 + now.gone * 14) % 2 === 0, w = wide(p), m = middle(p), rim = 1 + p * 11;
        box(stripe ? "#f4f8ff" : "#dfe8f6", 0, SKY + y, WIDE, h);
        box(stripe ? "#d32f3c" : "#ffffff", m - w - rim, SKY + y, (w + rim) * 2, h);
        box(stripe ? "#565a66" : "#4d515c", m - w, SKY + y, w * 2, h);
        if (stripe) box("#f0e6c0", m - p * 3, SKY + y, 1 + p * 6, h);
      }
      // What stands by the road, and the donkeys, the farthest first.
      const things: [number, () => void][] = [];
      for (let k = 0; k < 9; k++) {
        const far = ((k * 1.1 - now.gone * 12.7) % 9.9 + 9.9) % 9.9, p = 1 / (1 + far), side = k % 2 ? 1 : -1;
        things.push([far, () => {
          const b = at(middle(p) + side * (wide(p) + 34 * p + 6), SKY + p * DEEP, p * 1.7);
          if (k % 3 === 2) {
            b("#c99a35", -9, 11, 18, 11);
            b("#e8c25c", -9, 11, 18, 3);
            for (const e of [-4, 3]) b("#8d2f22", e, 11, 1.5, 11);
          } else {
            b("#5a3a22", -2, 6, 4, 6);
            [[15, 14], [11, 24], [7, 33]].forEach(([w, up]) => { b("#1f6b3c", -w, up, w * 2, 10); b("#ffffff", -w + 1, up, w * 2 - 2, 2.5); });
          }
        }]);
      }
      [["#3f7bd8", "#23498c"], ["#3fa65a", "#1f6433"], ["#a05ad0", "#5d2f80"]].forEach(([a, b], i) => {
        const far = ahead(i), p = 1 / (1 + Math.max(-0.4, far)) * 0.8;
        if (far > -0.38 && far < 12) things.push([far, () => carBack(middle(p) + (i % 2 ? -0.5 : 0.52) * wide(p) + (braked ? 26 * p : 0), SKY + p * DEEP, p * 1.75, false, a, b, true, Math.sin(now.t * 21 + i) * p)]);
      });
      const me = () => {
        const x = 128 - bend * 0.22 * (1 - braked) + braked * -66 + now.across * 62 * (1 - braked), run = speed();
        carBack(x, HIGH - 14, won ? 1.6 : 1.5, !won, won ? "#e0a21c" : "#d32f3c", won ? "#96650c" : "#84141f", false, Math.sin(now.t * 24) * 1.2 * Math.min(1, run));
        if (braked < 1) return;
        const b = at(x + 46, HIGH - 12, 1.6);
        b("#c99a35", -9, 12, 18, 12);
        b("#e8c25c", -9, 12, 18, 3);
        if (Math.floor(now.t * 3) % 2) write("MUNCH", x + 40, 96, 2, "#ffffff", "#a32116");
      };
      things.sort((a, b) => b[0] - a[0]).forEach(([far, draw]) => far >= 0 && draw());
      me();
      things.forEach(([far, draw]) => far < 0 && draw());
      box("#0a0a20", 0, 0, WIDE, 16);
      write(["1ST", "2ND", "3RD", "4TH"][place() - 1], 30, 1, 2, "#ffe14d");
      write(won ? "LESS HORSEPOWER" : "MORE HORSEPOWER", 160, 1, 2, "#ffffff");
      if (now.t < 1.6) write("GO!", 128, 36, 6, "#ffe14d", "#a32116");
    },
  };
}
