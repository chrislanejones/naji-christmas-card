// "Donkey vs Horses", the game on the barn's TV: a racer from the 1990s, 256 by 192, drawn in boxes. Pick a car, and win three
// races against three donkeys, each harder than the last. Only first place goes on to the next one.
// The car goes by itself and you steer: bends push it to the outside, the snow by the road is slow, hay makes the horse stop
// to eat, ice slides, carrots are a turbo, and the donkeys get in the way.
// No three.js here: BarnTv.tsx shows its title in the barn, page/Arcade.tsx plays it, and the unit tests race it.

export const WIDE = 256, HIGH = 192;
export type Part = "title" | "pick" | "race" | "end";
/** What there is to hear. Arcade.tsx plays it. */
export type Heard = "tick" | "go" | "munch" | "bump" | "carrot" | "slip" | "won" | "lost" | "cup" | "pick";
type Pen = Pick<CanvasRenderingContext2D, "fillStyle" | "fillRect">;

// Along the road a unit is about a car's length. Across it, -1 is the left edge and 1 the right.
export const RACES = 3;
const COUNT = 2.4; // seconds of 3, 2, 1
/** The small car (less horsepower) turns and picks up well. The big one is faster, and heavy in the bends. */
const CARS = [
  { top: 6.7, pull: 3.2, turn: 1.95, grip: 9, wide: 0.24, push: 0.85 },
  { top: 7.6, pull: 2.1, turn: 1.85, grip: 6, wide: 0.3, push: 0.98 },
];
/** Each race: how long, how fast the donkeys are, how sharp the bends, how far apart the things on the road, and how much the donkeys block. */
const RACE = [
  { long: 210, fast: [5.2, 5.45, 5.75], bends: 0.85, gap: 9.5, block: 0.25 },
  { long: 225, fast: [5.2, 5.45, 5.7], bends: 0.95, gap: 9, block: 0.35 },
  { long: 240, fast: [5.25, 5.5, 5.75], bends: 1.05, gap: 8.4, block: 0.45 },
];
const LANES = [-0.68, -0.34, 0, 0.34, 0.68];
const DONKEYS = [["#3f7bd8", "#23498c"], ["#3fa65a", "#1f6433"], ["#a05ad0", "#5d2f80"]];
const PLACES = ["1ST", "2ND", "3RD", "4TH"];

const GLYPHS: Record<string, string> = Object.fromEntries(
  `A 0E11111F111111|B 1E11111E11111E|C 0E11101010110E|D 1E11111111111E|E 1F10101E10101F|F 1F10101E101010|G 0E11101713110F|H 1111111F111111|I 0E04040404040E|K 11121418141211
L 1010101010101F|M 111B1515111111|N 11191915131311|O 0E11111111110E|P 1E11111E101010|R 1E11111E141211|S 0F10100E01011E|T 1F040404040404|U 1111111111110E|V 11111111110A04
W 1111111515150A|X 11110A040A1111|Y 11110A04040404|1 040C040404040E|2 0E11010608101F|3 1E01010E01011E|4 02060A121F0202|5 1F101E0101110E|! 04040404040004|> 10181C1E1C1810|- 0000001F000000`
    .split(/[|\n]/).map((g) => g.split(" ") as [string, string]));

const clamp = (v: number, most: number) => Math.max(-most, Math.min(most, v));

type Thing = { kind: "hay" | "ice" | "carrot"; z: number; x: number };

/** `chance`: from 0 to 1, for where things lie. The tests bring their own. */
export function makeGame(chance: () => number = Math.random) {
  /** `t`: seconds in this part. `gone`: how far along the road. `x`: where across it. `race`: 0 to 2. `place`: where you came in, 1 to 4. */
  const now = { part: "title" as Part, t: 0, car: 0, race: 0, gone: 0, x: 0, speed: 0, place: 4 };
  const donkeys = DONKEYS.map(() => ({ z: 0, x: 0, to: 0, speed: 0, think: 0 }));
  let things: Thing[] = [], sideways = 0, eating = 0, turbo = 0, slip = 0, shaken = 0, held = 0;
  const heard: Heard[] = [];

  const place = () => 1 + donkeys.filter((d) => d.z > now.gone).length;
  /** How sharp the road bends there: more than 0 is to the right. Straight at the start. */
  const bendAt = (z: number) => (Math.sin(z * 0.075 + now.race * 2) * 0.75 + Math.sin(z * 0.031 + now.race) * 0.45) * RACE[now.race].bends * Math.min(1, Math.max(0, z) / 30);

  function line() {
    const { long, gap } = RACE[now.race];
    Object.assign(now, { gone: 0, x: 0.45, speed: 0 });
    sideways = eating = turbo = slip = shaken = 0;
    donkeys.forEach((d, i) => Object.assign(d, { z: 1.7 * (i + 1), x: i % 2 ? 0.45 : -0.45, to: i % 2 ? 0.45 : -0.45, speed: 0, think: 1 + i }));
    things = [];
    for (let z = 24; z < long - 8; z += gap * (0.75 + chance() * 0.5)) {
      const dice = chance(), lane = Math.floor(chance() * 5) % 5;
      things.push({ kind: dice < 0.5 ? "hay" : dice < 0.72 ? "ice" : "carrot", z, x: LANES[lane] });
      if (now.race && dice < 0.24) things.push({ kind: "hay", z, x: LANES[(lane + 2) % 5] }); // two together, and always a way past
    }
  }
  function go(part: Part) {
    if (part === "race") line();
    now.part = part;
    now.t = 0;
  }

  function race(dt: number, steer: number) {
    const car = CARS[now.car], { long, fast, block } = RACE[now.race];
    const before = now.t - dt;
    for (const k of [0, 1, 2]) if (before <= k * 0.8 && now.t > k * 0.8) heard.push("tick");
    if (now.t < COUNT) return;
    if (before < COUNT) heard.push("go");

    // The horse.
    [eating, turbo, slip, shaken] = [eating, turbo, slip, shaken].map((left) => Math.max(0, left - dt));
    const snow = Math.abs(now.x) > 0.95, top = eating ? 0.8 : (snow ? car.top * 0.45 : car.top) + (turbo && !snow ? 2.6 : 0);
    if (now.speed < top) now.speed = Math.min(top, now.speed + car.pull * (turbo ? 3 : 1) * dt);
    else now.speed = Math.max(top, now.speed - (eating ? 30 : 7) * dt);
    const quick = now.speed / 7;
    sideways += (steer * car.turn * Math.min(1, quick * 1.6) - sideways) * Math.min(1, (slip ? 0.7 : car.grip) * dt);
    now.x = clamp(now.x + (sideways - bendAt(now.gone) * quick * quick * car.push) * dt, 1.25);
    const from = now.gone;
    now.gone += now.speed * dt;

    things = things.filter(({ kind, z, x }) => {
      if (z <= from || z > now.gone) return z > from - 1.5;
      if (Math.abs(x - now.x) > car.wide + (kind === "hay" ? 0.13 : 0.16)) return true;
      if (kind === "hay") {
        eating = 0.9;
        turbo = 0;
      } else if (kind === "ice") slip = 0.9;
      else turbo = 1.7;
      heard.push(kind === "hay" ? "munch" : kind === "ice" ? "slip" : "carrot");
      return kind === "ice";
    });

    // The donkeys. They wait a little for a horse far behind, and hurry after one ahead.
    donkeys.forEach((d, i) => {
      const lead = d.z - now.gone, want = fast[i] * (lead > 14 ? 0.92 : lead < -2 ? 1.05 : 1);
      d.speed = Math.min(want, d.speed + 2.4 * dt);
      d.think -= dt;
      if (d.think < 0) {
        d.think = 1.2 + chance() * 1.6;
        d.to = lead > 0 && lead < 5 && chance() < block ? clamp(now.x, 0.7) : LANES[Math.floor(chance() * 5) % 5];
      }
      const hay = things.find((it) => it.kind === "hay" && it.z > d.z && it.z < d.z + 4 && Math.abs(it.x - d.x) < 0.45);
      const to = hay ? (hay.x > 0 ? hay.x - 0.6 : hay.x + 0.6) : d.to;
      d.x += clamp(to - d.x, (hay ? 1.1 : 0.6) * dt);
      d.z += d.speed * dt;
      // Into each other: the one behind loses speed, and both go sideways.
      const gap = d.z - now.gone, beside = now.x - d.x;
      if (Math.abs(gap) > 0.75 || Math.abs(beside) > car.wide + 0.2 || shaken) return;
      shaken = 0.5;
      heard.push("bump");
      sideways = beside < 0 ? -1.3 : 1.3;
      d.to = clamp(d.x - Math.sign(sideways) * 0.35, 0.75);
      if (gap > 0) {
        now.speed = Math.min(now.speed, d.speed * 0.7);
        turbo = 0;
      } else d.speed *= 0.75;
    });

    if (now.gone < long) return;
    now.place = place();
    heard.push(now.place > 1 ? "lost" : now.race === RACES - 1 ? "cup" : "won");
    go("end");
  }

  return {
    now, place, heard,
    /** What lies on the road and who is on it, for the tests. */
    road: () => ({ things, donkeys, bend: bendAt(now.gone), long: RACE[now.race].long }),
    /** `steer`: left or right, -1 to 1. */
    step(dt: number, steer: number) {
      now.t += dt;
      const fresh = steer !== 0 && held === 0;
      held = steer;
      if (now.part === "title" && fresh && now.t > 0.3) go("pick");
      else if (now.part === "pick" && steer) {
        const car = steer < 0 ? 0 : 1;
        if (car !== now.car) heard.push("pick");
        now.car = car;
      } else if (now.part === "race") race(dt, steer);
    },
    /** Start, or a tap on the picture: on with it. `side`: the half that was tapped, 0 or 1, which picks that car first. */
    press(side?: number) {
      if (now.part === "race" || now.t < (now.part === "end" ? 1 : 0.3)) return;
      heard.push("pick");
      if (now.part === "pick" && side !== undefined && side !== now.car) now.car = side;
      else if (now.part === "end") {
        if (now.place === 1) now.race = (now.race + 1) % RACES;
        go("pick");
      } else go(now.part === "title" ? "pick" : "race");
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
          write(k ? "MORE HORSEPOWER" : "LESS HORSEPOWER", x, 129, 1, on ? "#ffffff" : "#7d86b8");
          write(k ? "FAST BUT HEAVY" : "TURNS WELL", x, 141, 1, on ? "#ffffff" : "#7d86b8");
        }
        write(`RACE ${now.race + 1} OF ${RACES}`, 128, 161, 1, "#ffe14d");
        if (now.t % 1.2 < 0.9) write("TAP OR ENTER TO GO", 128, 172, 2, "#ffffff");
        return;
      }

      const paint = now.car ? ["#d32f3c", "#84141f"] : ["#e0a21c", "#96650c"];
      const carrot = (b: ReturnType<typeof at>, up: number) => {
        for (const [w, u] of [[6, 14], [5, 10], [3, 6], [1.5, 2]]) b("#ff7a1c", -w, up + u, w * 2, 4.5);
        b("#ffb060", -3, up + 13, 2, 8);
        for (const e of [-5, -1, 3]) b("#3fae4e", e, up + 21, 2.5, 7);
      };
      if (now.part === "end") {
        night();
        const won = now.place === 1, cup = won && now.race === RACES - 1, hop = (i: number) => Math.abs(Math.sin(now.t * 7 + i)) * 5;
        write(won ? "HORSES WIN!" : "HEE HAW!", 128, 12, won ? 3 : 4, "#ffe14d", "#a32116");
        write(cup ? "THE GOLDEN CARROT" : won ? `RACE ${now.race + 1} WON` : `YOU CAME ${PLACES[now.place - 1]}`, 128, 46, 2, "#ffffff");
        box("#3a3d48", 0, 138, WIDE, 22);
        if (won) carSide(cup ? 92 : 128, 150 - hop(0), 1.7, now.car === 1, paint[0], paint[1], false);
        else DONKEYS.forEach(([a, b], i) => carSide(44 + i * 84, 150 - hop(i), 1.25, false, a, b, true));
        if (cup) {
          const b = at(196, 150, 1.9);
          b("#c9ccd2", -12, 6, 24, 6);
          b("#eef0f4", -8, 10, 16, 4);
          carrot(b, 10);
        }
        if (now.t > 1 && now.t % 1.2 < 0.9) write(cup ? "TAP TO PLAY AGAIN" : won ? "TAP FOR NEXT RACE" : "TAP TO TRY AGAIN", 128, 170, 2, "#ffffff");
        return;
      }

      // The race. A row of the road is `p` big, from far (0) to near (1). What is `far` ahead of the horse is `size(far)` big.
      const { long } = RACE[now.race], SKY = 78, DEEP = HIGH - SKY, ME = 0.86, DEPTH = 0.42, bend = bendAt(now.gone + 7) * 72;
      const size = (far: number) => ME / (1 + far * DEPTH);
      const wide = (p: number) => 5 + p * 112, middle = (p: number) => 128 + bend * (1 - p) ** 2;
      ["#4a7fd0", "#6b9be0", "#92b8ec", "#bcd3f2", "#f0dcc4"].forEach((color, i) => box(color, 0, i * 16, WIDE, 17));
      for (let x = 0; x < WIDE; x += 2) { // the Blue Ridge, sliding by in the bends
        const a = (x + now.gone * 2 + bend * 0.6) * 0.045, up = 11 + 6 * Math.sin(a) + 4 * Math.sin(a * 2.3 + 1);
        box("#6f86b8", x, SKY - up, 2, up);
        box("#8fa2cb", x, SKY - up, 2, 2);
      }
      for (let y = 0; y < DEEP; y += y < 24 ? 1 : 2) {
        const h = y < 24 ? 1 : 2, p = (y + 1) / DEEP, z = (ME / p - 1) / DEPTH + now.gone, stripe = Math.floor(z * 0.7) % 2 === 0, w = wide(p), m = middle(p), rim = 1 + p * 11;
        box(stripe ? "#f4f8ff" : "#dfe8f6", 0, SKY + y, WIDE, h);
        box(stripe ? "#d32f3c" : "#ffffff", m - w - rim, SKY + y, (w + rim) * 2, h);
        box(stripe ? "#565a66" : "#4d515c", m - w, SKY + y, w * 2, h);
        if (stripe) box("#f0e6c0", m - p * 3, SKY + y, 1 + p * 6, h);
        const end = z - long;
        if (end > -0.05 && end < 1.6) for (let k = 0; k < 10; k++) box((k + (end < 0.75 ? 0 : 1)) % 2 ? "#101014" : "#ffffff", m - w + (k * w) / 5, SKY + y, w / 5 + 1, h); // the finish
      }
      // What stands by the road or lies on it, and the donkeys, the farthest first.
      const seen: [number, () => void][] = [];
      const bale = (b: ReturnType<typeof at>) => {
        b("#c99a35", -9, 11, 18, 11);
        b("#e8c25c", -9, 11, 18, 3);
        for (const e of [-4, 3]) b("#8d2f22", e, 11, 1.5, 11);
      };
      for (let k = 0; k < 12; k++) {
        const far = (((k * 2.5 - now.gone) % 30) + 30) % 30 - 0.4, p = size(far), side = k % 2 ? 1 : -1;
        seen.push([far, () => {
          const b = at(middle(p) + side * (wide(p) * 1.12 + 34 * p + 4), SKY + p * DEEP, p * 1.8);
          b("#5a3a22", -2, 6, 4, 6);
          [[15, 14], [11, 24], [7, 33]].forEach(([w, up]) => { b("#1f6b3c", -w, up, w * 2, 10); b("#ffffff", -w + 1, up, w * 2 - 2, 2.5); });
        }]);
      }
      for (const { kind, z, x } of things) {
        const far = z - now.gone, p = size(far);
        if (far > -0.3 && far < 34) seen.push([far, () => {
          const b = at(middle(p) + x * wide(p), SKY + p * DEEP, p * 1.7 + 0.1);
          if (kind === "hay") bale(b);
          else if (kind === "carrot") carrot(b, 3 + Math.sin(now.t * 6) * 2);
          else {
            b("#7fc4ea", -15, 4, 30, 4);
            b("#c8ecfb", -11, 5, 22, 5);
            b("#ffffff", -5, 4, 7, 1);
          }
        }]);
      }
      donkeys.forEach(({ z, x }, i) => {
        const far = z - now.gone, p = size(Math.max(-0.9, far)), [a, b] = DONKEYS[i];
        if (far > -0.85 && far < 34) seen.push([far, () => carBack(middle(p) + x * wide(p), SKY + p * DEEP, p * 1.75, false, a, b, true, now.t > COUNT ? Math.sin(now.t * 21 + i) * p : 0)]);
      });
      const me = () => {
        const x = middle(ME) + now.x * wide(ME) + (slip ? Math.sin(now.t * 30) * 3 : 0), y = SKY + ME * DEEP, rough = Math.abs(now.x) > 0.95 ? 3 : 1.2;
        if (turbo) for (const e of [-1, 1]) at(x, y, 1.6)(Math.floor(now.t * 12) % 2 ? "#ffe14d" : "#ff7a1c", e * 8 - 3, 3, 6, 5);
        carBack(x, y, 1.5, now.car === 1, paint[0], paint[1], false, Math.sin(now.t * 24) * rough * Math.min(1, now.speed / 5));
        if (eating) {
          bale(at(x, y + 4, 1.5));
          write("MUNCH", clamp(x - 128, 90) + 128, 92, 2, "#ffffff", "#a32116");
        } else if (turbo) write("TURBO!", clamp(x - 128, 84) + 128, 92, 2, "#ffe14d", "#a32116");
      };
      seen.sort((a, b) => b[0] - a[0]).forEach(([far, draw]) => far >= 0 && draw());
      me();
      seen.forEach(([far, draw]) => far < 0 && draw());

      // Along the top: the place, the race, and how far everyone has come.
      box("#0a0a20", 0, 0, WIDE, 24);
      write(PLACES[place() - 1], 30, 2, 2, "#ffe14d");
      write(`RACE ${now.race + 1} OF ${RACES}`, 208, 5, 1, "#ffffff");
      box("#39406e", 20, 20, 216, 2);
      box("#ffffff", 236, 17, 2, 6);
      [...donkeys.map((d, i) => [d.z, DONKEYS[i][0]] as const), [now.gone, paint[0]] as const].forEach(([z, color], i) => box(color, 18 + 216 * Math.min(1, z / long), i === 3 ? 17 : 18, 5, i === 3 ? 7 : 5));
      if (now.t < COUNT) write(String(3 - Math.floor(now.t / 0.8)), 128, 40, 6, "#ffe14d", "#a32116");
      else if (now.t < COUNT + 1) write("GO!", 128, 40, 6, "#ffe14d", "#a32116");
    },
  };
}
