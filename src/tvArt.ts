// The barn's TV: how its game draws, in boxes on 256 by 192 dots, and its title. BarnTv.tsx shows the title. The game itself
// (tvGame.ts) is only fetched once it starts.

export const WIDE = 256, HIGH = 192;
export type Pen = Pick<CanvasRenderingContext2D, "fillStyle" | "fillRect">;

const GLYPHS: Record<string, string> = Object.fromEntries(
  `A 0E11111F111111|B 1E11111E11111E|C 0E11101010110E|D 1E11111111111E|E 1F10101E10101F|F 1F10101E101010|G 0E11101713110F|H 1111111F111111|I 0E04040404040E|K 11121418141211
L 1010101010101F|M 111B1515111111|N 11191915131311|O 0E11111111110E|P 1E11111E101010|R 1E11111E141211|S 0F10100E01011E|T 1F040404040404|U 1111111111110E|V 11111111110A04
W 1111111515150A|X 11110A040A1111|Y 11110A04040404|1 040C040404040E|2 0E11010608101F|3 1E01010E01011E|4 02060A121F0202|5 1F101E0101110E|! 04040404040004|> 10181C1E1C1810|- 0000001F000000`
    .split(/[|\n]/).map((g) => g.split(" ") as [string, string]));

/** What the game draws with, on this canvas. */
export function brush(c: Pen) {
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

  /** A head and neck from the side, looking right: a horse in a Santa hat, or a donkey. */
  const headSide = (b: ReturnType<typeof at>, donkey: boolean, roof: number) => {
    const [coat, shade, mane] = donkey ? GRAY : COAT;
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
  };
  /** From the side, for picking: it faces right. */
  const carSide = (x: number, y: number, s: number, big: boolean, color: string, dark: string, donkey: boolean) => {
    const b = at(x, y, s), w = big ? 25 : 16, h = big ? 11 : 9, roof = big ? 21 : 17;
    headSide(b, donkey, roof);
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
  return { box, write, at, COAT, GRAY, headSide, carSide, night };
}

/** The title, `t` seconds in. It looks like a fight, and doesn't let on that it is a car race: picking the car is the surprise. */
export function title(c: Pen, t: number) {
  const { box, write, at, headSide, night } = brush(c);
  night();
  // Nose to nose, and staring.
  const donkey = at(88, 166, 2.5), horse = at(168, 166, 2.5);
  headSide(donkey, true, 0);
  headSide((color, l, up, w, h) => horse(color, -l - w, up, w, h), false, 0);
  write("DONKEY", 128, 6, 4, "#ff9a2e", "#a32116");
  write("VS", 128, 37, 2, "#ffffff");
  write("HORSES", 128, 54, 4, "#ff5a4a", "#7a1230");
  box("#0a0a20", 0, 164, WIDE, HIGH - 164);
  if (t % 1.2 < 0.8) write("PRESS START", 128, 171, 2, "#ffe14d");
}
