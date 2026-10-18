/** Отрисовка инфографики на canvas. Размер 900×1200 (3:4) — подходит для WB и Ozon. */

export const W = 900;
export const H = 1200;

export type CoverTemplate = "minimal" | "side" | "bigtitle" | "bottom";
export type SlideKind = "cover" | "benefits" | "specs" | "detail" | "why";

export const TEMPLATES: { id: CoverTemplate; name: string; hint: string }[] = [
  { id: "minimal", name: "Минимал", hint: "Заголовок и крупное фото" },
  { id: "side", name: "Преимущества сбоку", hint: "Фото слева, плашки справа" },
  { id: "bigtitle", name: "Крупный заголовок", hint: "Яркий текст на тёмном фоне" },
  { id: "bottom", name: "Плашки снизу", hint: "Фото сверху, преимущества внизу" },
];

export const SLIDE_NAMES: Record<SlideKind, string> = {
  cover: "Обложка",
  benefits: "Преимущества",
  specs: "Характеристики",
  detail: "Детали",
  why: "Почему мы",
};

export interface Palette {
  id: string;
  name: string;
  bg: string;
  bg2: string;
  text: string;
  accent: string;
  accentText: string;
  plate: string;
}

export const PALETTES: Palette[] = [
  { id: "forest", name: "Лес", bg: "#eef3ee", bg2: "#d7e6da", text: "#16352a", accent: "#1f4d3a", accentText: "#ffffff", plate: "#ffffff" },
  { id: "sand", name: "Песок", bg: "#f7efe3", bg2: "#ecdcc3", text: "#3b2a17", accent: "#c8873a", accentText: "#ffffff", plate: "#fffaf2" },
  { id: "night", name: "Ночь", bg: "#151a24", bg2: "#263043", text: "#ffffff", accent: "#f2b33d", accentText: "#151a24", plate: "#222b3b" },
  { id: "rose", name: "Роза", bg: "#fbeef0", bg2: "#f4d3d9", text: "#4a1d28", accent: "#c4466a", accentText: "#ffffff", plate: "#ffffff" },
  { id: "ice", name: "Лёд", bg: "#edf4fb", bg2: "#d4e5f6", text: "#14324f", accent: "#2f6fb3", accentText: "#ffffff", plate: "#ffffff" },
];

export interface Gradient {
  id: string;
  name: string;
  from: string;
  to: string;
}

export const GRADIENTS: Gradient[] = [
  { id: "dawn", name: "Рассвет", from: "#fde7d9", to: "#f6c6d0" },
  { id: "mint", name: "Мята", from: "#e3f6ee", to: "#bfe3d3" },
  { id: "sky", name: "Небо", from: "#e6f0fb", to: "#c3d9f2" },
  { id: "cream", name: "Крем", from: "#fbf6ec", to: "#efe2c8" },
  { id: "graphite", name: "Графит", from: "#2c3340", to: "#151a24" },
];

export type Background =
  | { kind: "palette" }
  | { kind: "gradient"; gradient: Gradient }
  | { kind: "image"; image: CanvasImageSource; w: number; h: number };

export interface PhotoSource {
  image: CanvasImageSource;
  w: number;
  h: number;
}

/** Положение фото внутри слайда: сдвиг в пикселях canvas и масштаб. */
export interface PhotoTransform {
  dx: number;
  dy: number;
  scale: number;
}

export const NO_TRANSFORM: PhotoTransform = { dx: 0, dy: 0, scale: 1 };

export interface SlideData {
  palette: Palette;
  background: Background;
  font: string;
  title: string;
  benefits: string[];
  specs: string[];
  badge: string;
}

export interface Slide {
  id: string;
  kind: SlideKind;
  template: CoverTemplate;
  photoIndex: number;
  transform: PhotoTransform;
  enabled: boolean;
}

/** Набор по умолчанию: 5 слайдов в едином стиле. */
export function defaultSlides(): Slide[] {
  const mk = (kind: SlideKind, photoIndex: number, template: CoverTemplate = "side"): Slide => ({
    id: kind,
    kind,
    template,
    photoIndex,
    transform: { ...NO_TRANSFORM },
    enabled: true,
  });
  return [mk("cover", 0, "side"), mk("benefits", 0, "bottom"), mk("specs", 1), mk("detail", 2), mk("why", 0)];
}

function font(f: string, size: number, weight = 800) {
  return `${weight} ${size}px ${f}`;
}

/** "#rrggbb" + прозрачность → "rgba(...)" */
function rgba(hex: string, alpha: number) {
  const m = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})/i.exec(hex);
  if (!m) return hex;
  return `rgba(${parseInt(m[1], 16)}, ${parseInt(m[2], 16)}, ${parseInt(m[3], 16)}, ${alpha})`;
}

function isDark(hex: string) {
  const m = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})/i.exec(hex);
  if (!m) return false;
  const [r, g, b] = [1, 2, 3].map((i) => parseInt(m[i], 16));
  return 0.299 * r + 0.587 * g + 0.114 * b < 128;
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number) {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (ctx.measureText(next).width > maxW && line) {
      lines.push(line);
      line = w;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

/** Переносит текст по словам; если строк больше maxLines — уменьшает шрифт. */
function fitText(ctx: CanvasRenderingContext2D, f: string, text: string, maxW: number, size: number, maxLines: number, weight = 800, minSize = 26) {
  for (let s = size; s >= minSize; s -= 2) {
    ctx.font = font(f, s, weight);
    const lines = wrap(ctx, text, maxW);
    if (lines.length <= maxLines) return { lines, size: s };
  }
  ctx.font = font(f, minSize, weight);
  return { lines: wrap(ctx, text, maxW).slice(0, maxLines), size: minSize };
}

function drawLines(ctx: CanvasRenderingContext2D, lines: string[], x: number, y: number, lh: number) {
  lines.forEach((l, i) => ctx.fillText(l, x, y + i * lh));
  return y + lines.length * lh;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function glow(ctx: CanvasRenderingContext2D, color: string, cx: number, cy: number, r: number, alpha = 1) {
  const g = ctx.createRadialGradient(cx, cy, 10, cx, cy, r);
  g.addColorStop(0, rgba(color, alpha));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
}

function drawCover(ctx: CanvasRenderingContext2D, src: CanvasImageSource, sw: number, sh: number) {
  const k = Math.max(W / sw, H / sh);
  ctx.drawImage(src, (W - sw * k) / 2, (H - sh * k) / 2, sw * k, sh * k);
}

/** Фон слайда. Возвращает палитру, подходящую к фону (тёмный фон → светлый текст). */
function drawBackground(ctx: CanvasRenderingContext2D, d: SlideData): Palette {
  const p = d.palette;
  const bg = d.background;
  if (bg.kind === "gradient") {
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, bg.gradient.from);
    g.addColorStop(1, bg.gradient.to);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    const dark = isDark(bg.gradient.to);
    // На тёмном фоне тёмный акцент не виден — берём яркий
    const accent = isDark(p.accent) ? "#f2b33d" : p.accent;
    const accentText = isDark(p.accent) ? "#151a24" : p.accentText;
    return dark
      ? { ...p, text: "#ffffff", accent, accentText, bg2: rgba("#ffffff", 0.12), plate: rgba("#ffffff", 0.12) }
      : { ...p, text: isDark(p.text) ? p.text : "#1c1f1a", bg2: rgba("#ffffff", 0.55), plate: "#ffffff" };
  }
  if (bg.kind === "image") {
    drawCover(ctx, bg.image, bg.w, bg.h);
    // Полупрозрачная подложка, чтобы текст читался на любом фото
    ctx.fillStyle = rgba(isDark(p.text) ? "#ffffff" : "#000000", 0.35);
    ctx.fillRect(0, 0, W, H);
    return { ...p, bg2: rgba(p.plate, 0.6) };
  }
  ctx.fillStyle = p.bg;
  ctx.fillRect(0, 0, W, H);
  return p;
}

interface Ctx {
  ctx: CanvasRenderingContext2D;
  f: string;
  p: Palette;
  photo: PhotoSource | null;
  t: PhotoTransform;
}

function drawPhoto(c: Ctx, x: number, y: number, w: number, h: number, shadow = true) {
  const { ctx, p, photo, t } = c;
  if (!photo || !photo.w || !photo.h) {
    ctx.save();
    ctx.setLineDash([14, 10]);
    ctx.strokeStyle = rgba(p.text.startsWith("#") ? p.text : "#888888", 0.33);
    ctx.lineWidth = 3;
    roundRect(ctx, x + 20, y + 20, w - 40, h - 40, 28);
    ctx.stroke();
    ctx.fillStyle = p.text;
    ctx.globalAlpha = 0.55;
    ctx.font = font(c.f, 30, 600);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Загрузите фото товара", x + w / 2, y + h / 2);
    ctx.restore();
    return;
  }
  const k = Math.min(w / photo.w, h / photo.h) * t.scale;
  const iw = photo.w * k;
  const ih = photo.h * k;
  ctx.save();
  if (shadow) {
    ctx.shadowColor = "rgba(0,0,0,0.18)";
    ctx.shadowBlur = 40;
    ctx.shadowOffsetY = 20;
  }
  ctx.drawImage(photo.image, x + (w - iw) / 2 + t.dx, y + (h - ih) / 2 + t.dy, iw, ih);
  ctx.restore();
}

function drawBadge(c: Ctx, text: string, cx: number, cy: number) {
  if (!text.trim()) return;
  const { ctx, p } = c;
  const r = 82;
  ctx.save();
  ctx.fillStyle = p.accent;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = p.accentText;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const { lines, size } = fitText(ctx, c.f, text.toUpperCase(), r * 1.6, 40, 2, 800, 20);
  const lh = size * 1.05;
  lines.forEach((l, i) => ctx.fillText(l, cx, cy - ((lines.length - 1) * lh) / 2 + i * lh));
  ctx.restore();
}

function check(c: Ctx, x: number, y: number, s: number) {
  const { ctx, p } = c;
  ctx.save();
  ctx.fillStyle = p.accent;
  ctx.beginPath();
  ctx.arc(x + s / 2, y + s / 2, s / 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = p.accentText;
  ctx.lineWidth = s / 9;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(x + s * 0.28, y + s * 0.52);
  ctx.lineTo(x + s * 0.44, y + s * 0.67);
  ctx.lineTo(x + s * 0.73, y + s * 0.36);
  ctx.stroke();
  ctx.restore();
}

/** Плашка с галочкой и переносом текста. Возвращает высоту. */
function plate(c: Ctx, text: string, x: number, y: number, w: number, size = 30, measureOnly = false) {
  const { ctx, p } = c;
  const pad = 22;
  const icon = size * 1.25;
  const { lines, size: fs } = fitText(ctx, c.f, text, w - pad * 2 - icon - 16, size, 3, 700, 20);
  const lh = fs * 1.2;
  const h = Math.max(icon, lines.length * lh) + pad * 2;
  if (measureOnly) return h;
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.08)";
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  ctx.fillStyle = p.plate;
  roundRect(ctx, x, y, w, h, 22);
  ctx.fill();
  ctx.restore();
  check(c, x + pad, y + (h - icon) / 2, icon);
  ctx.fillStyle = isDark(p.plate.startsWith("#") ? p.plate : "#ffffff") ? "#ffffff" : isDark(p.text) ? p.text : "#1c1f1a";
  ctx.font = font(c.f, fs, 700);
  ctx.textBaseline = "top";
  ctx.textAlign = "left";
  const ty = y + (h - lines.length * lh) / 2 + (lh - fs) / 2;
  drawLines(ctx, lines, x + pad + icon + 16, ty, lh);
  return h;
}

function heading(c: Ctx, text: string, y: number, align: "left" | "center" = "left", size = 60) {
  const { ctx, p } = c;
  ctx.fillStyle = p.text;
  ctx.textAlign = align;
  ctx.textBaseline = "top";
  const t = fitText(ctx, c.f, text, W - 120, size, 2);
  return drawLines(ctx, t.lines, align === "center" ? W / 2 : 60, y, t.size * 1.12);
}

/** Рисует один слайд. */
export function renderSlide(ctx: CanvasRenderingContext2D, d: SlideData, slide: Slide, photo: PhotoSource | null) {
  const benefits = d.benefits.map((b) => b.trim()).filter(Boolean).slice(0, 5);
  const specs = d.specs.map((s) => s.trim()).filter(Boolean).slice(0, 8);
  const title = d.title.trim() || "Название товара";
  ctx.save();
  ctx.clearRect(0, 0, W, H);
  ctx.textBaseline = "top";
  const base: Palette = drawBackground(ctx, d);
  const c: Ctx = { ctx, f: d.font, p: base, photo, t: slide.transform };
  const bgIsPalette = d.background.kind === "palette";

  if (slide.kind === "cover") renderCover(c, d, slide.template, title, benefits, bgIsPalette);

  if (slide.kind === "benefits") {
    renderCover(c, d, "bottom", "Преимущества", benefits.length ? benefits : ["Добавьте преимущества"], bgIsPalette, false);
  }

  if (slide.kind === "specs") {
    if (bgIsPalette) glow(ctx, c.p.bg2, W / 2, 360, 360);
    const yTitle = heading(c, "Характеристики", 60, "center");
    drawPhoto(c, 150, yTitle + 10, W - 300, 380);
    const rows = specs.length ? specs : ["Состав: …", "Размеры: …", "Цвета: …"];
    let y = yTitle + 420;
    const rowH = Math.min(88, (H - 60 - y) / rows.length);
    rows.forEach((s, i) => {
      const [k, ...rest] = s.split(/:\s*/);
      const v = rest.join(": ");
      ctx.fillStyle = i % 2 ? rgba("#ffffff", 0) : c.p.bg2;
      roundRect(ctx, 60, y, W - 120, rowH - 8, 16);
      ctx.fill();
      ctx.textBaseline = "middle";
      const fs = Math.min(30, rowH * 0.36);
      ctx.font = font(c.f, fs, v ? 600 : 700);
      ctx.fillStyle = c.p.text;
      ctx.globalAlpha = v ? 0.7 : 1;
      ctx.textAlign = "left";
      ctx.fillText(v ? k : s, 90, y + (rowH - 8) / 2, v ? 340 : W - 180);
      ctx.globalAlpha = 1;
      if (v) {
        ctx.font = font(c.f, fs, 800);
        ctx.textAlign = "right";
        ctx.fillText(v, W - 90, y + (rowH - 8) / 2, W - 520);
      }
      y += rowH;
    });
  }

  if (slide.kind === "detail") {
    drawPhoto(c, 0, 0, W, H - 260, false);
    ctx.fillStyle = c.p.accent;
    roundRect(ctx, 40, H - 240, W - 80, 200, 32);
    ctx.fill();
    ctx.fillStyle = c.p.accentText;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    const caption = benefits[0] ?? title;
    const t = fitText(ctx, c.f, caption, W - 160, 52, 2);
    const lh = t.size * 1.12;
    drawLines(ctx, t.lines, 80, H - 140 - (t.lines.length * lh) / 2, lh);
  }

  if (slide.kind === "why") {
    const yTitle = heading(c, "Почему выбирают нас", 60, "center", 64);
    const items = (benefits.length ? benefits : ["Добавьте преимущества"]).slice(0, 4);
    const photoH = photo ? 380 : 0;
    if (photo) drawPhoto(c, 200, yTitle + 10, W - 400, photoH);
    const gap = 24;
    const cw = (W - 120 - gap) / 2;
    const top = yTitle + photoH + 40;
    const ch = Math.min(260, (H - 60 - top - gap) / 2);
    items.forEach((b, i) => {
      const x = 60 + (i % 2) * (cw + gap);
      const y = top + Math.floor(i / 2) * (ch + gap);
      ctx.save();
      ctx.shadowColor = "rgba(0,0,0,0.08)";
      ctx.shadowBlur = 18;
      ctx.fillStyle = c.p.plate;
      roundRect(ctx, x, y, cw, ch, 28);
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = c.p.accent;
      ctx.font = font(c.f, 64, 900);
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(String(i + 1).padStart(2, "0"), x + 28, y + 24);
      ctx.fillStyle = isDark(c.p.plate.startsWith("#") ? c.p.plate : "#ffffff") ? "#ffffff" : isDark(c.p.text) ? c.p.text : "#1c1f1a";
      const t = fitText(ctx, c.f, b, cw - 56, 32, 3, 700, 20);
      drawLines(ctx, t.lines, x + 28, y + 110, t.size * 1.2);
    });
  }

  if (slide.kind === "cover") drawBadgeFor(c, d, slide.template);
  ctx.restore();
}

function drawBadgeFor(c: Ctx, d: SlideData, template: CoverTemplate) {
  const pos: Record<CoverTemplate, [number, number]> = {
    minimal: [W - 110, 400],
    side: [130, H - 140],
    bigtitle: [W - 120, H - 150],
    bottom: [W - 120, 280],
  };
  if (template === "bigtitle") {
    const p = c.p;
    const dark = p.text === "#ffffff" || isDark(p.bg);
    drawBadge({ ...c, p: { ...p, accent: dark ? p.accent : p.bg2, accentText: dark ? p.accentText : p.text } }, d.badge, ...pos[template]);
  } else drawBadge(c, d.badge, ...pos[template]);
}

function renderCover(c: Ctx, d: SlideData, template: CoverTemplate, title: string, benefits: string[], bgIsPalette: boolean, badgeSpace = true) {
  const { ctx } = c;
  const p = c.p;

  if (template === "minimal") {
    if (bgIsPalette) glow(ctx, p.bg2, W / 2, 760, 420);
    ctx.fillStyle = p.text;
    ctx.textAlign = "center";
    const t = fitText(ctx, c.f, title, W - 140, 72, 3);
    drawLines(ctx, t.lines, W / 2, 80, t.size * 1.12);
    drawPhoto(c, 70, 330, W - 140, H - 400);
    if (benefits[0]) {
      ctx.font = font(c.f, 30, 700);
      const w = Math.min(W - 160, ctx.measureText(benefits[0]).width + 70);
      ctx.fillStyle = p.accent;
      roundRect(ctx, (W - w) / 2, H - 110, w, 64, 32);
      ctx.fill();
      ctx.fillStyle = p.accentText;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(benefits[0], W / 2, H - 78, W - 200);
    }
  }

  if (template === "side") {
    if (bgIsPalette) glow(ctx, p.bg2, 300, 720, 380);
    ctx.fillStyle = p.text;
    ctx.textAlign = "left";
    const t = fitText(ctx, c.f, title, W - 120, 60, 2);
    const yTitle = drawLines(ctx, t.lines, 60, 70, t.size * 1.12);
    ctx.fillStyle = p.accent;
    ctx.fillRect(60, yTitle + 18, 110, 8);
    drawPhoto(c, 20, yTitle + 80, 470, H - yTitle - 140);
    const colX = 510;
    const colW = W - colX - 50;
    const heights = benefits.map((b) => plate(c, b, colX, 0, colW, 28, true));
    const total = heights.reduce((a, h) => a + h, 0) + Math.max(0, benefits.length - 1) * 22;
    let y = Math.max(yTitle + 90, (yTitle + 80 + H - 60) / 2 - total / 2);
    benefits.forEach((b, i) => {
      plate(c, b, colX, y, colW, 28);
      y += heights[i] + 22;
    });
  }

  if (template === "bigtitle") {
    // Тёмный фон: у тёмной палитры это её фон, у светлых — цвет текста
    const dark = p.text === "#ffffff" || isDark(p.bg);
    if (bgIsPalette) {
      ctx.fillStyle = dark ? p.bg : p.text;
      ctx.fillRect(0, 0, W, H);
    }
    const bright = dark ? p.accent : p.bg2.startsWith("#") ? p.bg2 : "#f2b33d";
    const darkCtx: Ctx = { ...c, p: { ...p, text: "#ffffff", accent: bright, accentText: dark ? p.accentText : p.text } };
    if (bgIsPalette) glow(ctx, bright, W / 2, 830, 420, 0.35);
    ctx.fillStyle = bgIsPalette ? bright : p.text;
    ctx.textAlign = "left";
    const t = fitText(ctx, c.f, title.toUpperCase(), W - 120, 96, 3, 900, 40);
    const yTitle = drawLines(ctx, t.lines, 60, 70, t.size * 1.02);
    if (benefits[0]) {
      ctx.fillStyle = bgIsPalette ? "#ffffff" : p.text;
      const s = fitText(ctx, c.f, benefits.slice(0, 2).join(" · "), W - 120, 34, 2, 600, 22);
      drawLines(ctx, s.lines, 60, yTitle + 20, s.size * 1.25);
    }
    drawPhoto(darkCtx, 60, yTitle + 120, W - 120, H - yTitle - 160);
  }

  if (template === "bottom") {
    const panelH = benefits.length > 2 ? 430 : benefits.length ? 280 : 0;
    if (bgIsPalette) glow(ctx, p.bg2, W / 2, (H - panelH) / 2 + 60, 380);
    ctx.fillStyle = p.text;
    ctx.textAlign = "center";
    const t = fitText(ctx, c.f, title, W - (badgeSpace ? 300 : 140), 60, 2);
    const yTitle = drawLines(ctx, t.lines, W / 2, 60, t.size * 1.12);
    drawPhoto(c, 80, yTitle + 30, W - 160, H - panelH - yTitle - 60);
    if (panelH) {
      ctx.fillStyle = p.bg2;
      roundRect(ctx, 30, H - panelH - 10, W - 60, panelH - 20, 36);
      ctx.fill();
      const cols = benefits.length > 2 ? 2 : 1;
      const gap = 20;
      const cw = (W - 120 - gap * (cols - 1)) / cols;
      benefits.slice(0, cols === 2 ? 4 : 2).forEach((b, i) => {
        const col = i % cols;
        const row = Math.floor(i / cols);
        plate(c, b, 60 + col * (cw + gap), H - panelH + 20 + row * 175, cw, 27);
      });
    }
  }
}

/** Где в картинке сам товар: рамка непрозрачных пикселей (у фото без фона много пустых полей). */
export function opaqueBounds(src: PhotoSource): { x: number; y: number; w: number; h: number } {
  const full = { x: 0, y: 0, w: src.w, h: src.h };
  const k = Math.min(1, 300 / Math.max(src.w, src.h));
  const cw = Math.max(1, Math.round(src.w * k));
  const ch = Math.max(1, Math.round(src.h * k));
  const cv = document.createElement("canvas");
  cv.width = cw;
  cv.height = ch;
  const c = cv.getContext("2d", { willReadFrequently: true });
  if (!c) return full;
  c.drawImage(src.image, 0, 0, cw, ch);
  const { data } = c.getImageData(0, 0, cw, ch);
  let x0 = cw, y0 = ch, x1 = -1, y1 = -1;
  for (let y = 0; y < ch; y++)
    for (let x = 0; x < cw; x++)
      if (data[(y * cw + x) * 4 + 3] > 16) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
  if (x1 < 0) return full;
  return { x: x0 / k, y: y0 / k, w: (x1 - x0 + 1) / k, h: (y1 - y0 + 1) / k };
}

export interface SceneLayout {
  /** Размер товара: 1 — обычный */
  scale: number;
  /** Где стоит низ товара: доля высоты кадра */
  floor: number;
}

export const DEFAULT_SCENE_LAYOUT: SceneLayout = { scale: 1, floor: 0.86 };

/** Товар в ИИ-сцене: фон на весь кадр, товар стоит на поверхности, под ним мягкая тень. */
export function renderScene(
  ctx: CanvasRenderingContext2D,
  scene: PhotoSource,
  photo: PhotoSource | null,
  bounds: { x: number; y: number; w: number; h: number } | null,
  layout: SceneLayout,
) {
  ctx.save();
  ctx.clearRect(0, 0, W, H);
  drawCover(ctx, scene.image, scene.w, scene.h);
  if (photo && bounds) {
    const k = Math.min((W * 0.62) / bounds.w, (H * 0.55) / bounds.h) * layout.scale;
    const iw = bounds.w * k;
    const ih = bounds.h * k;
    const x = (W - iw) / 2;
    const bottom = H * layout.floor;
    // Контактная тень: тёмный овал прямо под товаром
    const sw = iw * 0.9;
    const sh = Math.max(18, iw * 0.09);
    const g = ctx.createRadialGradient(W / 2, bottom, 1, W / 2, bottom, sw / 2);
    g.addColorStop(0, "rgba(0,0,0,0.38)");
    g.addColorStop(0.55, "rgba(0,0,0,0.16)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.save();
    ctx.translate(W / 2, bottom);
    ctx.scale(1, sh / sw);
    ctx.translate(-W / 2, -bottom);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(W / 2, bottom, sw / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Мягкая общая тень и сам товар
    ctx.shadowColor = "rgba(0,0,0,0.22)";
    ctx.shadowBlur = 36;
    ctx.shadowOffsetY = 14;
    ctx.drawImage(photo.image, bounds.x, bounds.y, bounds.w, bounds.h, x, bottom - ih, iw, ih);
  }
  ctx.restore();
}
