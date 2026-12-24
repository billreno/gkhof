// Animated looping highlight clips for "Today's Stars".
// Each clip is built from the keeper's own editorial poster: the striped
// background is reconstructed behind the figure, and the die-cut keeper and
// ball are separated into cutouts. The ball flies in from off the play, meets
// the keeper's gloves at the original poster pose, and the loop eases back out.
// Shared by the Today's Stars modal (60fps) and the Research Library monitors.

const W = 720;
const H = 960;
const CYCLE = 3.2;

type Clip = {
  ball: [number, number];
  box: [number, number, number, number];
  bg?: HTMLImageElement;
  fig?: HTMLImageElement;
  ballImg?: HTMLImageElement;
  poster?: HTMLImageElement;
  ready: boolean;
};

const BALLS: Record<string, { ball: [number, number]; box: [number, number, number, number] }> = {
  "ann-katrin-berger": { ball: [654, 264], box: [605, 215, 704, 314] },
  "ayaka-yamashita": { ball: [636, 420], box: [587, 371, 686, 470] },
  "cata-coll": { ball: [624, 612], box: [575, 563, 674, 662] },
  "cecilie-fiskerstrand": { ball: [216, 132], box: [167, 83, 266, 182] },
  "christiane-endler": { ball: [240, 126], box: [191, 77, 290, 176] },
  "claudia-dickey": { ball: [240, 504], box: [191, 455, 290, 554] },
  "hannah-hampton": { ball: [594, 156], box: [545, 107, 644, 206] },
  "jane-campbell": { ball: [624, 594], box: [575, 545, 674, 644] },
  "kailen-sheridan": { ball: [642, 198], box: [593, 149, 692, 248] },
  "laura-giuliani": { ball: [252, 156], box: [203, 107, 302, 206] },
  "mandy-mcglynn": { ball: [104, 292], box: [55, 243, 154, 342] },
  "misa-rodriguez": { ball: [642, 162], box: [593, 113, 692, 212] },
};

const clips = new Map<string, Clip>();
const listeners = new Set<() => void>();

function loadImage(src: string, done: (img: HTMLImageElement) => void): void {
  const img = new Image();
  img.decoding = "async";
  img.onload = () => done(img);
  img.src = src;
}

function clipFor(slug: string): Clip {
  let clip = clips.get(slug);
  if (clip) return clip;
  const spec = BALLS[slug] ?? BALLS["ann-katrin-berger"];
  const key = BALLS[slug] ? slug : "ann-katrin-berger";
  clip = { ball: spec.ball, box: spec.box, ready: false };
  clips.set(slug, clip);
  const c = clip;
  const base = `${import.meta.env.BASE_URL}art/stars/`;
  let pending = 3;
  const one = () => {
    pending -= 1;
    if (pending === 0) {
      c.ready = true;
      listeners.forEach((fn) => fn());
    }
  };
  loadImage(`${base}clips/${key}-bg.webp`, (img) => { c.bg = img; one(); });
  loadImage(`${base}clips/${key}-fig.webp`, (img) => { c.fig = img; one(); });
  loadImage(`${base}clips/${key}-ball.webp`, (img) => { c.ballImg = img; one(); });
  loadImage(`${base}${key}.webp`, (img) => { c.poster = img; });
  return clip;
}

/** Notifies when a clip's cutouts finish loading (used to repaint static frames). */
export function onStarClipReady(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

const smooth = (t: number) => {
  const x = t < 0 ? 0 : t > 1 ? 1 : t;
  return x * x * (3 - 2 * x);
};

/**
 * Renders one frame of a Today's Stars looping highlight clip at time `tSec`
 * into the target rectangle `(dx, dy, dw, dh)` on `ctx`.
 */
export function drawStarClip(
  ctx: CanvasRenderingContext2D,
  slug: string,
  tSec: number,
  dx = 0,
  dy = 0,
  dw = ctx.canvas.width,
  dh = ctx.canvas.height,
): void {
  const clip = clipFor(slug);
  ctx.save();
  ctx.beginPath();
  ctx.rect(dx, dy, dw, dh);
  ctx.clip();
  ctx.translate(dx, dy);
  ctx.scale(dw / W, dh / H);

  if (!clip.ready || !clip.bg || !clip.fig || !clip.ballImg) {
    if (clip.poster) ctx.drawImage(clip.poster, 0, 0, W, H);
    ctx.restore();
    return;
  }

  const p = (((tSec / CYCLE) % 1) + 1) % 1;
  // 1 = ball furthest from the keeper, 0 = contact (the original poster pose).
  // Brief hold at contact so the save reads clearly.
  let away: number;
  if (p < 0.42) away = 1 - smooth(p / 0.42);
  else if (p < 0.58) away = 0;
  else away = smooth((p - 0.58) / 0.42);

  const [bx, by] = clip.ball;
  // Fly in from whichever side of the ball has open background, so the ball
  // stays fully inside the frame at the far end of its path.
  const TRAVEL = 130;
  const M = 62;
  let vx = bx - W / 2;
  let vy = by - H / 2;
  const len = Math.hypot(vx, vy) || 1;
  vx /= len;
  vy /= len;
  const fits = (dx: number, dy: number) => {
    const x = bx + dx * TRAVEL;
    const y = by + dy * TRAVEL;
    return x >= M && x <= W - M && y >= M && y <= H - M;
  };
  if (!fits(vx, vy)) {
    const base = Math.atan2(vy, vx);
    let picked = false;
    for (const off of [0.6, -0.6, 1.1, -1.1, 1.6, -1.6, 2.2, -2.2, Math.PI]) {
      const a = base + off;
      const dx = Math.cos(a);
      const dy = Math.sin(a);
      if (fits(dx, dy)) {
        vx = dx;
        vy = dy;
        picked = true;
        break;
      }
    }
    if (!picked) {
      vx = -vx;
      vy = -vy;
    }
  }

  ctx.drawImage(clip.bg, 0, 0, W, H);

  // Ball: travels in along the line from the poster centre, spinning.
  const travel = TRAVEL * away;
  const [x0, y0, x1, y1] = clip.box;
  const bw = x1 - x0;
  const bh = y1 - y0;
  ctx.save();
  // Keep the whole ball inside the frame wherever it travels.
  const pad = 8;
  const px = Math.min(Math.max(bx + vx * travel, bw / 2 + pad), W - bw / 2 - pad);
  const py = Math.min(Math.max(by + vy * travel - 18 * away * (1 - away) * 2, bh / 2 + pad), H - bh / 2 - pad);
  ctx.translate(px, py);
  ctx.rotate((p * Math.PI * 2) * (vx >= 0 ? -1 : 1) * 0.0 + away * (vx >= 0 ? 1.2 : -1.2));
  ctx.drawImage(clip.ballImg, -bw / 2, -bh / 2, bw, bh);
  ctx.restore();

  // Keeper: eases back slightly while the ball is away, then meets it.
  const kShift = 26 * away;
  const kRot = (-0.035 * away) * (vx >= 0 ? 1 : -1);
  ctx.save();
  ctx.translate(W / 2 - vx * kShift, H / 2 - vy * kShift + 10 * away);
  ctx.rotate(kRot);
  ctx.translate(-W / 2, -H / 2);
  ctx.drawImage(clip.fig, 0, 0, W, H);
  ctx.restore();

  ctx.restore();

  ctx.restore();
}

