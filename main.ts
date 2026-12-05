// Cutest Cat Photo Contest — make.fun entry.
// Draws an original illustration of a cat entirely in code (art/raster.ts, a signed-distance
// rasterizer written for this entry; art/png.ts, its PNG encoder) and writes /output/entry.png.
//
// The moment: a ginger kitten in a wicker basket, caught mid-play. It holds a pink yarn ball on
// the rim, the loose strand trails down the basket, and the tip of its tongue is out. Head slightly
// tilted, eyes huge, warm late-afternoon window light from the upper left. No network, no assets.

import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  Canvas, type RGB, type Shape, hex, mix, mixRGB, smooth, clamp,
  circle, ellipse, rect, capsule, poly, stroke, bezier, union, blend, subtract, intersect, rim, warp, rotate,
} from "./art/raster.ts";
import { encodePng } from "./art/png.ts";

const W = 1024, H = 1024;
const c = new Canvas(W, H);

// Head pivot and tilt: every head feature is drawn upright, then rotated about the pivot.
const HX = 512, HY = 455, TILT = -0.09;
const tilt = (s: Shape): Shape => rotate(s, TILT, HX, HY);
const cosT = Math.cos(TILT), sinT = Math.sin(TILT);
/** Pixel to upright head coordinates (inverse of tilt). */
const local = (x: number, y: number): [number, number] => [
  HX + (x - HX) * cosT + (y - HY) * sinT,
  HY - (x - HX) * sinT + (y - HY) * cosT,
];

// ---------- palette ----------
const P = {
  bgTop: hex("#F7D9AE"), bgBottom: hex("#E7A47F"), glow: hex("#FFF4DA"), bokeh: hex("#FFE8B5"),
  fur: hex("#F2A04E"), furLight: hex("#FFC985"), furShadow: hex("#C46A2C"), stripe: hex("#B65A22"),
  cream: hex("#FFF4E4"), creamShade: hex("#EBD3BA"), earPink: hex("#F6A3A6"),
  eyeRim: hex("#3B2417"), irisIn: hex("#F9DD72"), irisOut: hex("#7FA548"), pupil: hex("#1B120E"),
  nose: hex("#EE8C93"), mouth: hex("#6E3A2D"), tongue: hex("#F2788A"), blush: hex("#FF8C82"),
  yarn: hex("#EC6F92"), yarnDark: hex("#BE4670"), yarnLight: hex("#FFA6C1"),
  wicker: hex("#C98C4F"), wickerDark: hex("#8E5A2E"), wickerLight: hex("#E7B479"),
};

// ---------- background: warm wall, window glow, bokeh ----------
c.wash((x, y) => {
  const t = smooth(0, H, y + 0.15 * x);
  return mixRGB(P.bgTop, P.bgBottom, t);
});
c.fill(circle(150, 90, 330), P.glow, { soft: 520, alpha: 0.85, mode: "screen" });
const bokeh: [number, number, number, number][] = [
  [110, 300, 46, 0.35], [190, 180, 28, 0.4], [880, 140, 54, 0.25], [940, 330, 30, 0.3], [800, 60, 22, 0.35],
  [70, 560, 34, 0.22], [960, 560, 40, 0.2], [300, 70, 20, 0.35], [720, 120, 18, 0.3],
];
for (const [x, y, r, a] of bokeh) c.fill(circle(x, y, r), P.bokeh, { soft: 7, alpha: a, mode: "screen" });

// ---------- basket, back rim (behind the kitten) ----------
const RIM_Y = 835, RIM_RX = 380, RIM_RY = 66, RIM_X0 = 512 - RIM_RX - 6;
const rimOuter = ellipse(512, RIM_Y, RIM_RX, RIM_RY);
c.fill(intersect(rim(rimOuter, 26), rect(0, 0, W, RIM_Y)), (x, y) => wickerPaint(x, y, 0.85));
c.fill(ellipse(512, RIM_Y + 6, RIM_RX - 24, RIM_RY - 20), hex("#5E3A22"));

// ---------- body ----------
const body = ellipse(512, 800, 255, 185);
c.fill(body, (x, y) => furPaint(x, y, 0));
c.fill(ellipse(512, 735, 135, 120), P.cream, { soft: 10 });
// Soft shadow the head throws on the chest.
c.fill(ellipse(512, 690, 190, 45), hex("#B9774A"), { soft: 60, alpha: 0.35, mode: "multiply" });

// ---------- ears ----------
const earL = poly([[300, 340], [338, 150], [462, 268]], 22);
const earR = poly([[724, 340], [686, 150], [562, 268]], 22);
// Ears: lit toward the tip, shaded toward the base where the head overlaps, with a darker outline.
for (const ear of [earL, earR]) {
  c.fill(tilt(ear), (x, y, d) => {
    const [, ly] = local(x, y);
    const col = mixRGB(furPaint(x, y, 0), P.furShadow, smooth(200, 330, ly) * 0.35);
    return mixRGB(col, P.furShadow, smooth(-10, 0, d) * 0.5);
  });
}
const innerL = poly([[332, 318], [352, 202], [430, 278]], 12);
const innerR = poly([[692, 318], [672, 202], [594, 278]], 12);
for (const inner of [innerL, innerR]) c.fill(tilt(inner), (x, y) => {
  const [, ly] = local(x, y);
  return mixRGB(P.earPink, P.cream, smooth(330, 190, ly) * 0.45);
}, { soft: 3 });
// Ear tufts.
for (const [x0, y0, x1, y1] of [[360, 300, 372, 236], [380, 304, 398, 246], [664, 300, 652, 236], [644, 304, 626, 246]]) {
  c.fill(tilt(capsule(x0, y0, x1, y1, 3, 0.8)), P.cream, { alpha: 0.85 });
}

// ---------- head: big round skull flowing into full cheeks in one smooth chin arc ----------
// (Review: separate cheek lobes plus tufts made the lower head lumpy. One wide, low ellipse blended
// into the skull with a large radius gives a single continuous cheek-to-chin curve.)
const headCore = blend(ellipse(HX, HY, 258, 212), ellipse(HX, HY + 70, 250, 150), 90);
const head = tilt(headCore);
c.fill(head, (x, y, d) => furPaint(x, y, d));

// Fur depth: short strands combed outward from the face centre, light on the lit side and darker
// on the shaded side, kept off the eyes and muzzle so the face stays clean at thumbnail size.
let seed = 11;
const rnd = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647);
for (let i = 0; i < 260; i++) {
  const a = rnd() * Math.PI * 2, r = 0.55 + rnd() * 0.42;
  const lx = HX + Math.cos(a) * 250 * r, ly = HY + 30 + Math.sin(a) * 200 * r;
  if (Math.abs(lx - HX) < 200 && ly > HY - 90 && ly < HY + 190) continue; // eyes + muzzle zone
  const len = 14 + rnd() * 14, dx = Math.cos(a) * len, dy = Math.sin(a) * len;
  const lit = ((HX - lx) * 0.7 + (HY - ly) * 0.7) / 300;
  // Thin and faint: they should read as texture at full size and vanish at thumbnail size.
  const strand = intersect(tilt(capsule(lx, ly, lx + dx, ly + dy, 1.6, 0.4)), head);
  c.fill(strand, lit > 0 ? P.furLight : P.furShadow, { alpha: 0.16 + 0.12 * rnd(), soft: 1.6 });
}

// Tabby stripes on the forehead and cheeks, clipped to the head.
const stripes = union(
  capsule(HX, HY - 205, HX, HY - 120, 15, 7),
  capsule(HX - 52, HY - 196, HX - 36, HY - 128, 12, 5),
  capsule(HX + 52, HY - 196, HX + 36, HY - 128, 12, 5),
  capsule(HX - 255, HY + 20, HX - 190, HY + 40, 9, 4),
  capsule(HX - 250, HY + 70, HX - 192, HY + 70, 8, 3),
  capsule(HX + 255, HY + 20, HX + 190, HY + 40, 9, 4),
  capsule(HX + 250, HY + 70, HX + 192, HY + 70, 8, 3),
);
c.fill(intersect(tilt(stripes), head), P.stripe, { soft: 4, alpha: 0.55 });

// Rim light on the window side.
c.fill(rim(head, 14), (x, y) => {
  const lit = clamp(((HX - x) * 0.7 + (HY - y) * 0.7) / 300);
  return [...P.furLight, lit * 0.5];
}, { soft: 10, mode: "screen" });

// White muzzle and chin.
const muzzle = union(ellipse(HX - 52, HY + 108, 82, 64), ellipse(HX + 52, HY + 108, 82, 64), ellipse(HX, HY + 160, 72, 46));
c.fill(tilt(muzzle), (x, y) => {
  const [, ly] = local(x, y);
  return mixRGB(P.cream, P.creamShade, smooth(HY + 110, HY + 210, ly) * 0.6);
}, { soft: 6 });

// Blush.
for (const sx of [-1, 1]) c.fill(tilt(ellipse(HX + sx * 168, HY + 104, 50, 28)), P.blush, { soft: 34, alpha: 0.42 });

// ---------- eyes ----------
function eye(ex: number, ey: number): void {
  const rx = 70, ry = 76;
  c.fill(tilt(ellipse(ex, ey, rx + 7, ry + 7)), P.eyeRim);
  c.fill(tilt(ellipse(ex, ey, rx, ry)), (x, y) => {
    const [lx, ly] = local(x, y);
    const r = Math.hypot((lx - ex) / rx, (ly - ey) / ry);
    const base = mixRGB(P.irisIn, P.irisOut, smooth(0.25, 1.0, r));
    // Upper lid shadow.
    return mixRGB(base, P.eyeRim, smooth(ey - ry * 0.35, ey - ry, ly) * 0.55);
  });
  c.fill(tilt(ellipse(ex + 2, ey + 4, 47, 58)), P.pupil);
  // Catch-lights: one big window reflection, one small, plus a thin lit crescent at the bottom.
  c.fill(intersect(tilt(rim(ellipse(ex + 2, ey + 4, 47, 58), 7)), tilt(rect(ex - 40, ey + 30, ex + 44, ey + 70))), P.irisIn, { soft: 3, alpha: 0.5 });
  c.fill(tilt(circle(ex - 24, ey - 28, 22)), [1, 1, 1]);
  c.fill(tilt(circle(ex + 22, ey + 20, 9)), [1, 1, 1], { alpha: 0.95 });
}
eye(HX - 112, HY + 4);
eye(HX + 112, HY + 4);

// ---------- nose, mouth, blep ----------
c.fill(tilt(poly([[HX - 22, HY + 82], [HX + 22, HY + 82], [HX, HY + 106]], 8)), P.nose);
c.fill(tilt(ellipse(HX - 6, HY + 80, 8, 4)), [1, 1, 1], { alpha: 0.6, soft: 3 });
c.fill(tilt(ellipse(HX, HY + 146, 17, 15)), (x, y) => {
  const [lx] = local(x, y);
  return mixRGB(P.tongue, hex("#D85A6C"), smooth(-3, 3, -Math.abs(lx - HX) + 2) * 0.35);
});
const mouthPath = union(
  stroke([[HX, HY + 110], [HX, HY + 126]], 5),
  stroke(bezier([HX, HY + 126], [HX - 6, HY + 142], [HX - 26, HY + 146], [HX - 38, HY + 132]), 5),
  stroke(bezier([HX, HY + 126], [HX + 6, HY + 142], [HX + 26, HY + 146], [HX + 38, HY + 132]), 5),
);
c.fill(tilt(mouthPath), P.mouth);

// Whiskers.
for (const s of [-1, 1]) {
  for (const [dy, len, bend] of [[-6, 210, -30], [16, 220, 0], [38, 200, 26]] as const) {
    const x0 = HX + s * 72, y0 = HY + 118 + dy;
    const pts = bezier([x0, y0], [x0 + s * len * 0.4, y0 + bend * 0.3 - 8], [x0 + s * len * 0.75, y0 + bend * 0.8 - 6], [x0 + s * len, y0 + bend]);
    c.fill(tilt(stroke(pts, 3.2, 1.2)), [1, 1, 1], { alpha: 0.85 });
  }
}

// ---------- basket front wall and rim (in front of the kitten) ----------
// Front wall: from the rim's lower arc down, its sides following the rim's outer ends (no flat shoulders).
const front = subtract(rect(RIM_X0, RIM_Y, W - RIM_X0, H + 40), ellipse(512, RIM_Y, RIM_RX - 4, RIM_RY - 4));
const rimEdge = ellipse(512, RIM_Y, RIM_RX + 6, RIM_RY + 6);
c.fill(front, (x, y) => {
  // The rolled rim shades the reeds just below it.
  const under = smooth(46, 0, rimEdge.sdf(x, y));
  return mixRGB(wickerPaint(x, y, 1), hex("#5E3A22"), under * 0.55);
});
// Rolled, braided rim along the front arc: a lit tube with diagonal twists.
const frontRim = intersect(rim(ellipse(512, RIM_Y, RIM_RX + 6, RIM_RY + 6), 36), rect(0, RIM_Y - 2, W, H));
c.fill(frontRim, (x, y, d) => {
  const across = clamp(-d / 36); // 0 at outer edge, 1 at inner edge
  const tube = Math.sin(Math.PI * across);
  const twist = 0.5 + 0.5 * Math.sin((x + y * 0.6) / 9);
  const base = mixRGB(P.wickerDark, P.wickerLight, 0.25 + 0.6 * tube * (0.65 + 0.35 * twist));
  return base;
});

// ---------- yarn: the ball resting on the rim, its loose strand trailing down the basket ----------
const BX = 690, BY = 838, BR = 78;
// Contact shadows on the rim: under the ball and under both paws.
for (const [sx, sy, rx, ry] of [[BX + 4, BY + BR - 6, 70, 14], [410, 918, 58, 12], [590, 892, 54, 12]] as const) {
  c.fill(ellipse(sx, sy, rx, ry), hex("#4A2C18"), { soft: 18, alpha: 0.55, mode: "multiply" });
}
// The strand leaves the ball's lower right, drapes over the rim and hangs down the wall in a lazy S.
const strandPts = bezier([BX + 62, BY + 36], [BX + 100, BY + 60], [BX + 96, BY + 96], [BX + 84, BY + 130], 20)
  .concat(bezier([BX + 84, BY + 130], [BX + 70, BY + 170], [BX + 120, BY + 170], [BX + 108, BY + 200], 16).slice(1));
c.fill(stroke(strandPts, 10, 8), P.yarnDark);
c.fill(stroke(strandPts, 6.5, 5), P.yarn);
c.fill(stroke(strandPts, 2.2), P.yarnLight, { alpha: 0.8 });

c.fill(circle(BX, BY, BR), (x, y) => {
  const lit = clamp(((BX - 30 - x) ** 2 + (BY - 35 - y) ** 2) ** 0.5 / (BR * 1.5));
  return mixRGB(P.yarnLight, P.yarnDark, smooth(0.1, 1, lit));
});
const ball = circle(BX, BY, BR - 2);
for (let i = 0; i < 7; i++) {
  const ang = -0.9 + i * 0.32;
  const band = rotate(rim(ellipse(BX, BY, BR * 0.95, BR * (0.25 + 0.08 * (i % 3))), 4), ang, BX, BY);
  c.fill(intersect(band, ball), i % 2 ? P.yarnDark : P.yarnLight, { alpha: 0.55 });
}

// ---------- paws on the rim, one hugging the ball ----------
function paw(px: number, py: number, ang: number): void {
  const shape = rotate(ellipse(px, py, 60, 42), ang, px, py);
  c.fill(shape, (x, y) => mixRGB(P.cream, P.creamShade, smooth(py - 20, py + 40, y) * 0.7));
  for (const dx of [-20, 0, 20]) {
    c.fill(rotate(capsule(px + dx, py + 14, px + dx * 1.1, py + 34, 3, 1.5), ang, px, py), P.creamShade, { alpha: 0.9 });
  }
}
paw(410, 888, 0.1);
paw(588, 858, -0.35);

// Slight vignette to hold the eye on the face.
c.fill(subtract(rect(-200, -200, W + 200, H + 200), ellipse(512, 520, 640, 620)), hex("#8A5236"), { soft: 420, alpha: 0.55, mode: "multiply" });

// ---------- paint helpers ----------
function furPaint(x: number, y: number, d: number): RGB {
  const lit = clamp(0.5 + ((HX - x) * 0.55 + (HY - 60 - y) * 0.75) / 520);
  let col = mixRGB(P.furShadow, P.furLight, lit);
  col = mixRGB(col, P.fur, 0.35);
  // Darker just inside the silhouette, so the shape reads at thumbnail size.
  return mixRGB(col, P.furShadow, smooth(-26, 0, d) * 0.25);
}
/** Basket weave: rows of rounded reeds passing over and under vertical stakes. */
function wickerPaint(x: number, y: number, light: number): RGB {
  const ROW = 30, COL = 52;
  const ry = (y - RIM_Y) / ROW, row = Math.floor(ry), fy = ry - row;
  const cx = (x + (row % 2) * (COL / 2)) / COL, fx = cx - Math.floor(cx);
  const reed = Math.sin(Math.PI * fy) ** 0.6;          // round across the reed
  const over = 0.72 + 0.28 * Math.sin(Math.PI * fx);   // brighter where it crosses over a stake
  const gap = smooth(0.0, 0.08, fy) * smooth(1.0, 0.92, fy);
  const base = mixRGB(P.wickerDark, P.wickerLight, reed * over * gap);
  const shade = clamp(light - (y - RIM_Y) / 650);
  return mixRGB(P.wickerDark, base, shade);
}

// ---------- output ----------
const png = encodePng(c.toRGB8(), W, H);
const outDir = process.env.OUTPUT_DIR ?? "/output";
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "entry.png"), png);
console.log(`entry.png ${W}x${H}, ${png.length} bytes, ${c.shapesDrawn} fills`);
if (png.length > 1_048_576) throw new Error("over the 1 MiB gate");
