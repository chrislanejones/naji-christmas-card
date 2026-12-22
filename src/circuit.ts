// The card's insides, drawn: what is taped under the farm's right half. A metal foil trace runs out
// to a CR2032 coin battery, a chip board and a little speaker, like a musical card's. One SVG, used
// as the picture on the 3D board's underside and as the plain picture where there is no 3D.

/** The drawing's size. The same shape as half of the glued-in board (17.5 by 23.6 m). */
export const CIRCUIT = { w: 1050, h: 1416 };

const FOIL = "url(#foil)";
const line = (d: string, w = 13) =>
  `<path d="${d}" fill="none" stroke="#7f7a70" stroke-opacity=".35" stroke-width="${w + 5}" stroke-linejoin="round" transform="translate(2 4)"/>` +
  `<path d="${d}" fill="none" stroke="${FOIL}" stroke-width="${w}" stroke-linejoin="round"/>` +
  `<path d="${d}" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="2" stroke-linejoin="round" transform="translate(-${w / 4} -${w / 4})"/>`;
const wire = (d: string, color: string) =>
  `<path d="${d}" fill="none" stroke="#000" stroke-opacity=".22" stroke-width="13" stroke-linecap="round" transform="translate(4 8)"/>` +
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="12" stroke-linecap="round"/>` +
  `<path d="${d}" fill="none" stroke="#fff" stroke-opacity=".32" stroke-width="3" stroke-linecap="round" transform="translate(-2 -3)"/>`;
const solder = (x: number, y: number, r = 15) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="#c79a3c"/><circle cx="${x}" cy="${y}" r="${r * 0.72}" fill="url(#blob)"/>`;
const tape = (x: number, y: number, w: number, h: number, turn: number) => {
  let edge = "";
  for (let i = 0; i <= 8; i++) edge += `L${w / 2 - (i % 2) * 6} ${-h / 2 + (h * i) / 8}`;
  for (let i = 0; i <= 8; i++) edge += `L${-w / 2 + (i % 2) * 6} ${h / 2 - (h * i) / 8}`;
  return `<g transform="translate(${x} ${y}) rotate(${turn})"><path d="M${-w / 2} ${-h / 2}${edge}Z" fill="#e9d9a6" fill-opacity=".72" stroke="#b9a468" stroke-opacity=".35"/><path d="M${-w / 2 + 8} ${-h / 6}H${w / 2 - 8}M${-w / 2 + 8} ${h / 5}H${w / 2 - 8}" stroke="#fff" stroke-opacity=".28" stroke-width="5"/></g>`;
};
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

/** The chip board: green, with real-looking parts. Drawn 520 by 380 from its own corner. */
function board() {
  const copper = (d: string) => `<path d="${d}" fill="none" stroke="#4fa36c" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/>`;
  const via = (x: number, y: number) => `<circle cx="${x}" cy="${y}" r="7" fill="#d2b15c"/><circle cx="${x}" cy="${y}" r="3" fill="#173f29"/>`;
  const smd = (x: number, y: number, turn: number, body: string, mark = "") =>
    `<g transform="translate(${x} ${y}) rotate(${turn})"><rect x="-25" y="-12" width="50" height="28" rx="3" fill="#000" opacity=".28"/><rect x="-25" y="-13" width="50" height="26" rx="3" fill="#d9dcdf"/><rect x="-15" y="-13" width="30" height="26" fill="${body}"/><text y="6" text-anchor="middle" font-family="monospace" font-size="15" fill="#e8e8e8">${mark}</text></g>`;
  // The chip: legs on two sides, a dent at one end, a dot by leg one.
  const legs = range(8)
    .map((i) => {
      const x = 172 + i * 25;
      return `<rect x="${x}" y="112" width="12" height="22" rx="2" fill="url(#leg)"/><rect x="${x}" y="246" width="12" height="22" rx="2" fill="url(#leg)"/>`;
    })
    .join("");
  return `
  <rect x="6" y="14" width="520" height="380" rx="20" fill="#000" opacity=".3" filter="url(#soft)"/>
  <rect width="520" height="380" rx="20" fill="url(#pcb)" stroke="#123c26" stroke-width="4"/>
  <rect x="7" y="7" width="506" height="366" rx="15" fill="none" stroke="#5db27c" stroke-opacity=".35" stroke-width="2"/>
  ${copper("M34 90H110V150L150 190H172")}${copper("M34 190H96L130 224V292H190V262")}${copper("M34 290H70L96 316H240V262")}
  ${copper("M184 112V70H300V40")}${copper("M234 112V88H356V70")}${copper("M284 112V100H410V152")}${copper("M359 112L392 80H486V130")}
  ${copper("M364 262V300H420V330")}${copper("M314 262V330H350")}${copper("M368 190H430L486 230")}${copper("M264 262V346H470V300")}
  ${[[110, 90], [96, 190], [240, 316], [300, 40], [356, 70], [410, 152], [314, 330], [430, 190], [470, 346]].map(([x, y]) => via(x, y)).join("")}
  ${[[30, 30], [490, 30], [30, 350], [490, 350]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="15" fill="#d2b15c"/><circle cx="${x}" cy="${y}" r="9" fill="#f2efe6"/>`).join("")}
  <rect x="166" y="138" width="212" height="122" rx="6" fill="#000" opacity=".35"/>${legs}
  <rect x="162" y="130" width="212" height="120" rx="6" fill="url(#chip)"/>
  <path d="M162 176a14 14 0 0 1 0 28Z" fill="#0c0d0e"/><circle cx="184" cy="232" r="6" fill="#4a4e53"/>
  <text x="270" y="184" text-anchor="middle" font-family="monospace" font-size="25" fill="#aeb4ba">NAJI-14.2H</text>
  <text x="270" y="214" text-anchor="middle" font-family="monospace" font-size="18" fill="#7f868d">4 HOOF DRIVE</text>
  ${smd(76, 126, 90, "#26292c", "472")}${smd(60, 240, 90, "#26292c", "103")}${smd(232, 54, 0, "#a77b4e")}${smd(420, 112, 0, "#26292c", "220")}${smd(394, 340, 0, "#a77b4e")}
  <g transform="translate(446 268)"><circle r="37" cx="4" cy="8" fill="#000" opacity=".3"/><circle r="36" fill="#c9ced3"/><circle r="31" fill="url(#coin)"/><path d="M-31 0A31 31 0 0 1 0 -31V31A31 31 0 0 1 -31 0Z" fill="#26364d" opacity=".9"/></g>
  <g transform="translate(150 336)"><rect x="-46" y="-13" width="92" height="30" rx="14" fill="#000" opacity=".25"/><rect x="-44" y="-15" width="88" height="28" rx="14" fill="#c9ced3" stroke="#8d949b" stroke-width="2"/><text y="6" text-anchor="middle" font-family="monospace" font-size="15" fill="#5d646b">12.25</text></g>
  <circle cx="486" cy="180" r="13" fill="#ffd9d2"/><circle cx="486" cy="180" r="9" fill="#e23b2e"/><circle cx="483" cy="177" r="3" fill="#fff"/>
  <g font-family="monospace" font-size="16" fill="#e6f0e6" opacity=".9"><text x="54" y="96">+</text><text x="54" y="196">-</text><text x="420" y="48">MERRY</text><text x="24" y="330"></text><text x="196" y="366">REV 12-25</text></g>`;
}

const defs = `<defs>
  <linearGradient id="foil" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e3e6e9"/><stop offset=".35" stop-color="#a9b0b7"/><stop offset=".6" stop-color="#f1f3f5"/><stop offset="1" stop-color="#9aa1a8"/></linearGradient>
  <linearGradient id="pcb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2f8152"/><stop offset="1" stop-color="#1f5f3b"/></linearGradient>
  <linearGradient id="chip" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#34383c"/><stop offset="1" stop-color="#17191b"/></linearGradient>
  <linearGradient id="leg" x1="0" x2="1"><stop offset="0" stop-color="#8f979e"/><stop offset=".5" stop-color="#f3f5f6"/><stop offset="1" stop-color="#8f979e"/></linearGradient>
  <radialGradient id="coin" cx="36%" cy="30%" r="80%"><stop offset="0" stop-color="#fbfcfd"/><stop offset=".55" stop-color="#cbd0d5"/><stop offset="1" stop-color="#8f979f"/></radialGradient>
  <radialGradient id="blob" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#a6adb3"/></radialGradient>
  <radialGradient id="cone" cx="42%" cy="38%" r="65%"><stop offset="0" stop-color="#5b5f64"/><stop offset="1" stop-color="#26282b"/></radialGradient>
  <filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="9"/></filter>
</defs>`;

/** The whole underside as an SVG document. `paper`: false leaves the background clear. */
export function circuitSvg(paper = true) {
  const { w, h } = CIRCUIT;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${defs}
  ${paper ? `<rect width="${w}" height="${h}" fill="#e6dfcd"/>${range(26).map((i) => `<path d="M0 ${27 + i * 54}H${w}" stroke="#cfc5ad" stroke-opacity=".3" stroke-width="14"/>`).join("")}` : ""}
  ${line("M250 1010V930H120V300H250")}
  ${line("M420 1090H560V860H200V400H250")}
  ${line("M770 300H930V120H600V60H120V170")}
  ${line("M120 170H70V1330H980V560H900")}
  ${tape(95, 640, 120, 54, 4)}${tape(955, 850, 120, 54, -6)}${tape(620, 78, 110, 52, 86)}${tape(560, 1330, 120, 54, 92)}
  <g transform="translate(250 210)">${board()}</g>
  ${wire("M770 500C860 520 700 690 742 800", "#b0412e")}
  ${wire("M770 440C930 450 940 640 850 800", "#22262b")}
  ${solder(284, 300)}${solder(284, 400)}${solder(736, 440)}${solder(736, 340)}${solder(752, 500, 12)}
  <g transform="translate(790 930)">
    <circle cx="8" cy="16" r="152" fill="#000" opacity=".3" filter="url(#soft)"/>
    <circle r="150" fill="#b9bfc5"/><circle r="140" fill="#2b2e31"/><circle r="118" fill="url(#cone)"/>
    ${[104, 88, 72].map((r) => `<circle r="${r}" fill="none" stroke="#6b7076" stroke-opacity=".5" stroke-width="3"/>`).join("")}
    <circle r="44" fill="#3a3e42" stroke="#6b7076" stroke-width="3"/><circle cx="-12" cy="-14" r="16" fill="#fff" opacity=".12"/>
    ${solder(-46, -128, 12)}${solder(60, -124, 12)}
  </g>
  <g transform="translate(300 1130)">
    <circle cx="8" cy="18" r="172" fill="#000" opacity=".3" filter="url(#soft)"/>
    <circle r="170" fill="#25282b"/><circle r="150" fill="#33373b"/>
    <circle r="140" fill="url(#coin)" stroke="#7e868d" stroke-width="3"/><circle r="122" fill="none" stroke="#9aa2a9" stroke-width="3"/>
    <text y="-58" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-weight="700" font-size="58" fill="#737b83">+</text>
    <text y="74" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-weight="700" font-size="36" fill="#737b83">CR2032</text>
    <text y="102" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="22" fill="#8b939a">3 VOLTS</text>
    <path d="M-196 -22H120Q150 -22 150 0T120 22H-196Z" fill="#000" opacity=".22" transform="translate(4 9)"/>
    <path d="M-196 -22H120Q150 -22 150 0T120 22H-196Z" fill="${FOIL}" stroke="#838b92" stroke-width="2"/>
    <circle cx="-172" r="9" fill="#7e868d"/><circle cx="96" r="12" fill="none" stroke="#8b939a" stroke-width="3"/>
  </g>
  ${solder(250, 1002, 16)}${solder(456, 1090, 16)}
  ${tape(262, 214, 150, 62, -38)}${tape(760, 586, 150, 62, -38)}${tape(790, 1096, 190, 60, 0)}
  </svg>`;
}

export const circuitUrl = (paper = true) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(circuitSvg(paper))}`;
