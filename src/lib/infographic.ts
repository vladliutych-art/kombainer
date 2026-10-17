/** Отрисовка инфографики на canvas. Размер 900×1200 (3:4) — подходит для WB и Ozon. */

export const W = 900;
export const H = 1200;

export type TemplateId = "minimal" | "side" | "bigtitle" | "bottom";

export const TEMPLATES: { id: TemplateId; name: string; hint: string }[] = [
  { id: "minimal", name: "Минимал", hint: "Заголовок и крупное фото" },
  { id: "side", name: "Преимущества сбоку", hint: "Фото слева, плашки справа" },
  { id: "bigtitle", name: "Крупный заголовок", hint: "Яркий текст на тёмном фоне" },
  { id: "bottom", name: "Плашки снизу", hint: "Фото сверху, преимущества внизу" },
];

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

export interface Design {
  template: TemplateId;
  palette: Palette;
  title: string;
  benefits: string[];
  badge: string;
  image: CanvasImageSource | null;
  imageW: number;
  imageH: number;
  font: string;
}

function font(d: Design, size: number, weight = 800) {
  return `${weight} ${size}px ${d.font}`;
}

/** Переносит текст по словам; если строк больше maxLines — уменьшает шрифт. */
function fitText(
  ctx: CanvasRenderingContext2D,
  d: Design,
  text: string,
  maxW: number,
  size: number,
  maxLines: number,
  weight = 800,
  minSize = 26,
): { lines: string[]; size: number } {
  for (let s = size; s >= minSize; s -= 2) {
    ctx.font = font(d, s, weight);
    const lines = wrap(ctx, text, maxW);
    if (lines.length <= maxLines) return { lines, size: s };
  }
  ctx.font = font(d, minSize, weight);
  const lines = wrap(ctx, text, maxW);
  return { lines: lines.slice(0, maxLines), size: minSize };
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

function drawLines(ctx: CanvasRenderingContext2D, lines: string[], x: number, y: number, lh: number) {
  lines.forEach((l, i) => ctx.fillText(l, x, y + i * lh));
  return y + lines.length * lh;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawPhoto(ctx: CanvasRenderingContext2D, d: Design, x: number, y: number, w: number, h: number) {
  if (!d.image || !d.imageW || !d.imageH) {
    ctx.save();
    ctx.setLineDash([14, 10]);
    ctx.strokeStyle = rgba(d.palette.text, 0.33);
    ctx.lineWidth = 3;
    roundRect(ctx, x + 20, y + 20, w - 40, h - 40, 28);
    ctx.stroke();
    ctx.fillStyle = rgba(d.palette.text, 0.55);
    ctx.font = font(d, 30, 600);
    ctx.textAlign = "center";
    ctx.fillText("Загрузите фото товара", x + w / 2, y + h / 2);
    ctx.restore();
    return;
  }
  const k = Math.min(w / d.imageW, h / d.imageH);
  const iw = d.imageW * k;
  const ih = d.imageH * k;
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.18)";
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 20;
  ctx.drawImage(d.image, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih);
  ctx.restore();
}

/** "#rrggbb" + прозрачность → "rgba(...)" */
function rgba(hex: string, alpha: number) {
  const m = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})/i.exec(hex);
  if (!m) return hex;
  return `rgba(${parseInt(m[1], 16)}, ${parseInt(m[2], 16)}, ${parseInt(m[3], 16)}, ${alpha})`;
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

function drawBadge(ctx: CanvasRenderingContext2D, d: Design, cx: number, cy: number) {
  if (!d.badge.trim()) return;
  const r = 82;
  ctx.save();
  ctx.fillStyle = d.palette.accent;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = d.palette.accentText;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const { lines, size } = fitText(ctx, d, d.badge.toUpperCase(), r * 1.6, 40, 2, 800, 20);
  const lh = size * 1.05;
  lines.forEach((l, i) => ctx.fillText(l, cx, cy - ((lines.length - 1) * lh) / 2 + i * lh));
  ctx.restore();
}

function check(ctx: CanvasRenderingContext2D, d: Design, x: number, y: number, s: number) {
  ctx.save();
  ctx.fillStyle = d.palette.accent;
  ctx.beginPath();
  ctx.arc(x + s / 2, y + s / 2, s / 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = d.palette.accentText;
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
function plate(ctx: CanvasRenderingContext2D, d: Design, text: string, x: number, y: number, w: number, size = 30, measureOnly = false) {
  const pad = 22;
  const icon = size * 1.25;
  const { lines, size: fs } = fitText(ctx, d, text, w - pad * 2 - icon - 16, size, 3, 700, 20);
  const lh = fs * 1.2;
  const h = Math.max(icon, lines.length * lh) + pad * 2;
  if (measureOnly) return h;
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.08)";
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  ctx.fillStyle = d.palette.plate;
  roundRect(ctx, x, y, w, h, 22);
  ctx.fill();
  ctx.restore();
  check(ctx, d, x + pad, y + (h - icon) / 2, icon);
  ctx.fillStyle = d.palette.text;
  ctx.font = font(d, fs, 700);
  ctx.textBaseline = "top";
  ctx.textAlign = "left";
  const ty = y + (h - lines.length * lh) / 2 + (lh - fs) / 2;
  drawLines(ctx, lines, x + pad + icon + 16, ty, lh);
  return h;
}

export function render(ctx: CanvasRenderingContext2D, d: Design) {
  const p = d.palette;
  const benefits = d.benefits.map((b) => b.trim()).filter(Boolean).slice(0, 5);
  ctx.save();
  ctx.clearRect(0, 0, W, H);
  ctx.textBaseline = "top";
  ctx.fillStyle = p.bg;
  ctx.fillRect(0, 0, W, H);

  if (d.template === "minimal") {
    glow(ctx, d.palette.bg2, W / 2, 760, 420);
    ctx.fillStyle = p.text;
    ctx.textAlign = "center";
    const t = fitText(ctx, d, d.title || "Название товара", W - 140, 72, 3);
    drawLines(ctx, t.lines, W / 2, 80, t.size * 1.12);
    drawPhoto(ctx, d, 70, 330, W - 140, H - 400);
    if (benefits[0]) {
      ctx.font = font(d, 30, 700);
      const w = Math.min(W - 160, ctx.measureText(benefits[0]).width + 70);
      ctx.fillStyle = p.accent;
      roundRect(ctx, (W - w) / 2, H - 110, w, 64, 32);
      ctx.fill();
      ctx.fillStyle = p.accentText;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(benefits[0], W / 2, H - 78, W - 200);
    }
    drawBadge(ctx, d, W - 110, 400);
  }

  if (d.template === "side") {
    glow(ctx, d.palette.bg2, 300, 720, 380);
    ctx.fillStyle = p.text;
    ctx.textAlign = "left";
    const t = fitText(ctx, d, d.title || "Название товара", W - 120, 60, 2);
    const yTitle = drawLines(ctx, t.lines, 60, 70, t.size * 1.12);
    ctx.fillStyle = p.accent;
    ctx.fillRect(60, yTitle + 18, 110, 8);
    drawPhoto(ctx, d, 20, yTitle + 80, 470, H - yTitle - 140);
    const colX = 510;
    const colW = W - colX - 50;
    const heights = benefits.map((b) => plate(ctx, d, b, colX, 0, colW, 28, true));
    const total = heights.reduce((a, h) => a + h, 0) + Math.max(0, benefits.length - 1) * 22;
    let y = Math.max(yTitle + 90, (yTitle + 80 + H - 60) / 2 - total / 2);
    benefits.forEach((b, i) => {
      plate(ctx, d, b, colX, y, colW, 28);
      y += heights[i] + 22;
    });
    drawBadge(ctx, d, 130, H - 140);
  }

  if (d.template === "bigtitle") {
    // Тёмный фон: у тёмной палитры это её фон, у светлых — цвет текста.
    const isDark = p.text === "#ffffff";
    ctx.fillStyle = isDark ? p.bg : p.text;
    ctx.fillRect(0, 0, W, H);
    const bright = isDark ? p.accent : p.bg2;
    const dark = {
      ...d,
      palette: { ...p, text: "#ffffff", accent: bright, accentText: isDark ? p.accentText : p.text },
    };
    glow(ctx, bright, W / 2, 830, 420, 0.35);
    ctx.fillStyle = bright;
    ctx.textAlign = "left";
    const t = fitText(ctx, d, (d.title || "Название товара").toUpperCase(), W - 120, 96, 3, 900, 40);
    const yTitle = drawLines(ctx, t.lines, 60, 70, t.size * 1.02);
    if (benefits[0]) {
      ctx.fillStyle = "#ffffff";
      const s = fitText(ctx, d, benefits.slice(0, 2).join(" · "), W - 120, 34, 2, 600, 22);
      drawLines(ctx, s.lines, 60, yTitle + 20, s.size * 1.25);
    }
    drawPhoto(ctx, dark, 60, yTitle + 120, W - 120, H - yTitle - 160);
    drawBadge(ctx, dark, W - 120, H - 150);
  }

  if (d.template === "bottom") {
    const panelH = benefits.length > 2 ? 430 : benefits.length ? 280 : 0;
    glow(ctx, d.palette.bg2, W / 2, (H - panelH) / 2 + 60, 380);
    ctx.fillStyle = p.text;
    ctx.textAlign = "center";
    const t = fitText(ctx, d, d.title || "Название товара", W - 140, 60, 2);
    const yTitle = drawLines(ctx, t.lines, W / 2, 60, t.size * 1.12);
    drawPhoto(ctx, d, 80, yTitle + 30, W - 160, H - panelH - yTitle - 60);
    if (panelH) {
      ctx.fillStyle = p.bg2;
      roundRect(ctx, 30, H - panelH - 10, W - 60, panelH - 20, 36);
      ctx.fill();
      const cols = benefits.length > 2 ? 2 : 1;
      const gap = 20;
      const cw = (W - 120 - gap * (cols - 1)) / cols;
      const items = benefits.slice(0, cols === 2 ? 4 : 2);
      items.forEach((b, i) => {
        const col = i % cols;
        const row = Math.floor(i / cols);
        plate(ctx, d, b, 60 + col * (cw + gap), H - panelH + 20 + row * 175, cw, 27);
      });
    }
    drawBadge(ctx, d, W - 120, yTitle + 110);
  }

  ctx.restore();
}
