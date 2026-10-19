"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Download, FileArchive, Import, Move, Plus, RotateCcw, Trash2, X } from "lucide-react";
import { Button, Card, Field, inputCls } from "@/components/ui";
import { ErrorNote } from "@/components/ai";
import { lintText } from "@/lib/cardLint";
import {
  GRADIENTS,
  H,
  NO_TRANSFORM,
  PALETTES,
  SLIDE_NAMES,
  TEMPLATES,
  W,
  defaultSlides,
  renderSlide,
  type Background,
  type Palette,
  type PhotoSource,
  type Slide,
  type SlideData,
} from "@/lib/infographic";
import { loadImage, type Photo } from "./usePhotos";

/** Латиницей: русские имена файлов в архивах на Windows иногда превращаются в «кракозябры» */
const FILE_NAMES: Record<Slide["kind"], string> = { cover: "oblozhka", benefits: "preimushchestva", specs: "harakteristiki", detail: "detali", why: "pochemu-my" };

const BADGES = ["", "Хит", "Новинка", "−20%", "Подарок"];
const MAX_BENEFITS = 5;
type BgChoice = { kind: "palette" } | { kind: "gradient"; id: string } | { kind: "image"; img: HTMLImageElement; url: string };

const toSource = (p: Photo | undefined): PhotoSource | null => (p ? { image: p.img, w: p.img.naturalWidth, h: p.img.naturalHeight } : null);

/** Тексты на слайдах: заполняются из шага «Тексты», правятся здесь */
export interface InfoTexts {
  title: string;
  benefits: string[];
  specs: string;
  badge: string;
}

export const EMPTY_INFO: InfoTexts = { title: "", benefits: [], specs: "", badge: "Хит" };

export interface InfographicsHandle {
  /** Все отмеченные слайды в PNG для общего архива */
  renderSlides: () => Promise<{ name: string; blob: Blob }[]>;
  /** Поставить картинку фоном слайдов (например, ИИ-сцену) */
  setBackground: (img: HTMLImageElement, url: string) => void;
}

interface Props {
  photos: Photo[];
  info: InfoTexts;
  setInfo: (v: InfoTexts) => void;
  onFillFromTexts: (() => void) | null;
}

export const InfographicsEditor = forwardRef<InfographicsHandle, Props>(function InfographicsEditor({ photos, info, setInfo, onFillFromTexts }, ref) {
  const bgInput = useRef<HTMLInputElement>(null);
  const [slides, setSlides] = useState<Slide[]>(defaultSlides);
  const [active, setActive] = useState<string>("cover");
  const [palette, setPalette] = useState<Palette>(PALETTES[0]);
  const [bg, setBg] = useState<BgChoice>({ kind: "palette" });
  const [fontFamily, setFontFamily] = useState("sans-serif");
  const { title, benefits, specs, badge } = info;
  const setTitle = (v: string) => setInfo({ ...info, title: v });
  const setBenefits = (v: string[]) => setInfo({ ...info, benefits: v });
  const setSpecs = (v: string) => setInfo({ ...info, specs: v });
  const setBadge = (v: string) => setInfo({ ...info, badge: v });
  const [zipBusy, setZipBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    document.fonts.ready.then(() => setFontFamily(getComputedStyle(document.body).fontFamily || "sans-serif"));
  }, []);

  const background: Background =
    bg.kind === "gradient"
      ? { kind: "gradient", gradient: GRADIENTS.find((g) => g.id === bg.id) ?? GRADIENTS[0] }
      : bg.kind === "image"
        ? { kind: "image", image: bg.img, w: bg.img.naturalWidth, h: bg.img.naturalHeight }
        : { kind: "palette" };

  const data: SlideData = {
    palette,
    background,
    font: fontFamily,
    title,
    benefits,
    specs: specs.split("\n"),
    badge,
  };

  const photoFor = (s: Slide) => toSource(photos[s.photoIndex] ?? photos[0]);
  const activeSlide = slides.find((s) => s.id === active) ?? slides[0];
  const updateSlide = (id: string, patch: Partial<Slide>) => setSlides((all) => all.map((s) => (s.id === id ? { ...s, ...patch } : s)));

  function renderToBlob(s: Slide): Promise<Blob | null> {
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    if (!ctx) return Promise.resolve(null);
    renderSlide(ctx, data, s, photoFor(s));
    return new Promise((r) => canvas.toBlob(r, "image/png"));
  }

  async function renderSlides() {
    const out: { name: string; blob: Blob }[] = [];
    for (const [n, s] of slides.filter((x) => x.enabled).entries()) {
      const blob = await renderToBlob(s);
      if (blob) out.push({ name: `${n + 1}-${FILE_NAMES[s.kind]}.png`, blob });
    }
    return out;
  }

  useImperativeHandle(ref, () => ({
    renderSlides,
    setBackground: (img, url) => setBg({ kind: "image", img, url }),
  }));

  const safeName = (title || "infografika").replace(/[^\p{L}\p{N}]+/gu, "-").slice(0, 40);

  function save(blob: Blob, name: string) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  async function downloadZip() {
    const list = slides.filter((s) => s.enabled);
    if (!list.length) {
      setError("Отметьте хотя бы один слайд для скачивания.");
      return;
    }
    setZipBusy(true);
    try {
      const { default: JSZip } = await import("jszip");
      const zip = new JSZip();
      for (const f of await renderSlides()) zip.file(f.name, f.blob);
      save(await zip.generateAsync({ type: "blob" }), `${safeName}-infografika.zip`);
    } catch (e) {
      console.error(e);
      setError("Не удалось собрать архив. Попробуйте скачать слайды по одному.");
    }
    setZipBusy(false);
  }

  const lintIssues = [
    ...lintText(title).map((i) => ({ ...i, where: "Заголовок" })),
    ...benefits.flatMap((b, n) => lintText(b).map((i) => ({ ...i, where: `Преимущество ${n + 1}` }))),
    ...lintText(specs).map((i) => ({ ...i, where: "Характеристики" })),
  ];

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted">5 слайдов 900×1200 в едином стиле. Всё рисуется в браузере, фото никуда не отправляются.</p>
        <Button variant="secondary" onClick={downloadZip} disabled={zipBusy}>
          <FileArchive className="h-4 w-4" /> {zipBusy ? "Собираем архив…" : `Скачать слайды (${slides.filter((s) => s.enabled).length})`}
        </Button>
      </div>
      {error && <div className="mb-4"><ErrorNote text={error} /></div>}

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="flex flex-col gap-4 lg:col-span-4">
          <Card>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-bold">Тексты на слайдах</h2>
              {onFillFromTexts && (
                <Button variant="ghost" onClick={onFillFromTexts}>
                  <Import className="h-4 w-4" /> Из шага «Тексты»
                </Button>
              )}
            </div>
            <div className="flex flex-col gap-3">
              <Field label="Заголовок">
                <input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} />
              </Field>
              <div className="flex flex-col gap-1.5">
                <span className="text-sm font-semibold">Преимущества (до {MAX_BENEFITS})</span>
                {benefits.map((b, n) => (
                  <div key={n} className="flex gap-2">
                    <input className={inputCls} value={b} maxLength={60} onChange={(e) => setBenefits(benefits.map((x, j) => (j === n ? e.target.value : x)))} />
                    <button onClick={() => setBenefits(benefits.filter((_, j) => j !== n))} className="rounded-lg px-2 text-muted hover:bg-danger-soft hover:text-danger" aria-label="Удалить">
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ))}
                {benefits.length < MAX_BENEFITS && (
                  <button onClick={() => setBenefits([...benefits, ""])} className="inline-flex w-fit items-center gap-1 text-sm font-semibold text-brand hover:underline">
                    <Plus className="h-4 w-4" /> Добавить
                  </button>
                )}
              </div>
              <Field label="Характеристики" hint="Каждая с новой строки в виде «Название: значение»">
                <textarea rows={4} className={inputCls} value={specs} onChange={(e) => setSpecs(e.target.value)} />
              </Field>
              <Field label="Наклейка на обложке">
                <div className="flex flex-wrap gap-2">
                  {BADGES.map((b) => (
                    <button
                      key={b || "none"}
                      onClick={() => setBadge(b)}
                      className={`rounded-full px-3 py-1 text-sm font-semibold ${badge === b ? "bg-brand text-white" : "border border-border hover:bg-brand-soft"}`}
                    >
                      {b || "Без наклейки"}
                    </button>
                  ))}
                </div>
              </Field>
              {lintIssues.length > 0 ? (
                <ul className="flex flex-col gap-1 rounded-lg bg-danger-soft/60 p-2.5 text-xs">
                  {lintIssues.map((i) => (
                    <li key={i.where + i.text} className={`flex items-start gap-1.5 ${i.level === "error" ? "text-danger" : "text-accent-ink"}`}>
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> <span><b>{i.where}:</b> {i.text}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="flex items-center gap-1.5 text-xs text-success">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Нарушений в текстах не найдено
                </div>
              )}
            </div>
          </Card>

          <Card>
            <h2 className="mb-2 font-bold">Цвета</h2>
            <div className="flex flex-wrap gap-2">
              {PALETTES.map((p) => (
                <button
                  key={p.id}
                  onClick={() => setPalette(p)}
                  className={`flex items-center gap-2 rounded-full border py-1 pl-1 pr-3 text-sm ${palette.id === p.id ? "border-brand ring-2 ring-brand/20" : "border-border"}`}
                >
                  <span className="flex">
                    <span className="h-5 w-5 rounded-full border border-black/10" style={{ background: p.bg }} />
                    <span className="-ml-1.5 h-5 w-5 rounded-full border border-black/10" style={{ background: p.accent }} />
                  </span>
                  {p.name}
                </button>
              ))}
              <label className={`flex items-center gap-2 rounded-full border py-1 pl-1 pr-3 text-sm ${palette.id === "custom" ? "border-brand" : "border-border"}`}>
                <input
                  type="color"
                  value={palette.accent}
                  onChange={(e) => setPalette({ ...palette, id: "custom", name: "Свой", accent: e.target.value })}
                  className="h-6 w-6 cursor-pointer rounded-full border-0 bg-transparent p-0"
                />
                Свой акцент
              </label>
            </div>
            <h2 className="mb-2 mt-4 font-bold">Фон</h2>
            <input
              ref={bgInput}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (f) {
                  try {
                    const { img, url } = await loadImage(f);
                    setBg({ kind: "image", img, url });
                  } catch {
                    setError("Не удалось открыть картинку для фона.");
                  }
                }
                e.target.value = "";
              }}
            />
            <div className="flex flex-wrap gap-2">
              <BgButton active={bg.kind === "palette"} onClick={() => setBg({ kind: "palette" })} style={{ background: palette.bg }} label="Из палитры" />
              {GRADIENTS.map((g) => (
                <BgButton
                  key={g.id}
                  active={bg.kind === "gradient" && bg.id === g.id}
                  onClick={() => setBg({ kind: "gradient", id: g.id })}
                  style={{ background: `linear-gradient(135deg, ${g.from}, ${g.to})` }}
                  label={g.name}
                />
              ))}
              <BgButton
                active={bg.kind === "image"}
                onClick={() => bgInput.current?.click()}
                style={bg.kind === "image" ? { backgroundImage: `url(${bg.url})`, backgroundSize: "cover" } : { background: "#fff" }}
                label={bg.kind === "image" ? "Своё фото ✓" : "Своё фото…"}
              />
            </div>
          </Card>
        </div>

        <div className="flex flex-col gap-4 lg:col-span-8">
          <Card>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-bold">Слайды — нажмите, чтобы настроить</h2>
              <span className="text-xs text-muted">Галочка — слайд попадёт в архив</span>
            </div>
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
              {slides.map((s, n) => (
                <div key={s.id} className="flex flex-col gap-1">
                  <button
                    onClick={() => setActive(s.id)}
                    className={`overflow-hidden rounded-lg border-2 ${s.id === activeSlide.id ? "border-brand" : "border-transparent hover:border-border"} ${s.enabled ? "" : "opacity-40"}`}
                  >
                    <SlideCanvas data={data} slide={s} photo={photoFor(s)} />
                  </button>
                  <label className="flex items-center gap-1.5 text-xs">
                    <input type="checkbox" checked={s.enabled} onChange={(e) => updateSlide(s.id, { enabled: e.target.checked })} />
                    {n + 1}. {SLIDE_NAMES[s.kind]}
                  </label>
                </div>
              ))}
            </div>
          </Card>

          <Card>
            <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_240px]">
              <div className="flex justify-center rounded-lg bg-background p-3">
                <EditableCanvas
                  data={data}
                  slide={activeSlide}
                  photo={photoFor(activeSlide)}
                  onMove={(dx, dy) => updateSlide(activeSlide.id, { transform: { ...activeSlide.transform, dx, dy } })}
                />
              </div>
              <div className="flex flex-col gap-4">
                <h2 className="font-bold">{SLIDE_NAMES[activeSlide.kind]}</h2>
                {activeSlide.kind === "cover" && (
                  <Field label="Шаблон обложки">
                    <select className={inputCls} value={activeSlide.template} onChange={(e) => updateSlide(activeSlide.id, { template: e.target.value as Slide["template"] })}>
                      {TEMPLATES.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                  </Field>
                )}
                <Field label="Фото на слайде">
                  <select
                    className={inputCls}
                    value={Math.min(activeSlide.photoIndex, Math.max(0, photos.length - 1))}
                    onChange={(e) => updateSlide(activeSlide.id, { photoIndex: Number(e.target.value) })}
                    disabled={photos.length < 2}
                  >
                    {photos.length === 0 && <option value={0}>Нет фото</option>}
                    {photos.map((_, n) => (
                      <option key={n} value={n}>
                        Фото {n + 1}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label={`Размер фото: ${Math.round(activeSlide.transform.scale * 100)}%`}>
                  <input
                    type="range"
                    min={50}
                    max={200}
                    value={Math.round(activeSlide.transform.scale * 100)}
                    onChange={(e) => updateSlide(activeSlide.id, { transform: { ...activeSlide.transform, scale: Number(e.target.value) / 100 } })}
                  />
                </Field>
                <p className="flex items-start gap-1.5 text-xs text-muted">
                  <Move className="mt-0.5 h-3.5 w-3.5 shrink-0" /> Перетащите фото мышкой на картинке слева, чтобы сдвинуть.
                </p>
                <div className="flex flex-col gap-2">
                  <Button variant="secondary" onClick={() => updateSlide(activeSlide.id, { transform: { ...NO_TRANSFORM } })}>
                    <RotateCcw className="h-4 w-4" /> Сбросить положение
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={async () => {
                      const blob = await renderToBlob(activeSlide);
                      if (blob) save(blob, `${safeName}-${activeSlide.kind}.png`);
                    }}
                  >
                    <Download className="h-4 w-4" /> Скачать этот слайд
                  </Button>
                  {slides.length > 1 && (
                    <Button variant="ghost" onClick={() => updateSlide(activeSlide.id, { enabled: !activeSlide.enabled })}>
                      <Trash2 className="h-4 w-4" /> {activeSlide.enabled ? "Не включать в архив" : "Включить в архив"}
                    </Button>
                  )}
                </div>
              </div>
            </div>
            <p className="mt-3 text-center text-xs text-muted">
              900×1200 px, 3:4. Не размещайте на инфографике цены, контакты и ссылки — площадки за это снижают карточку.
            </p>
          </Card>

        </div>
      </div>
    </div>
  );
});

function BgButton({ active, onClick, style, label }: { active: boolean; onClick: () => void; style: React.CSSProperties; label: string }) {
  return (
    <button onClick={onClick} className={`flex items-center gap-2 rounded-full border py-1 pl-1 pr-3 text-sm ${active ? "border-brand ring-2 ring-brand/20" : "border-border"}`}>
      <span className="h-5 w-5 rounded-full border border-black/10" style={style} />
      {label}
    </button>
  );
}

function SlideCanvas({ data, slide, photo }: { data: SlideData; slide: Slide; photo: PhotoSource | null }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (ctx) renderSlide(ctx, data, slide, photo);
  });
  return <canvas ref={ref} width={W} height={H} className="block h-auto w-full" aria-label={SLIDE_NAMES[slide.kind]} />;
}

/** Большой предпросмотр: фото можно перетаскивать мышкой. */
function EditableCanvas({
  data,
  slide,
  photo,
  onMove,
}: {
  data: SlideData;
  slide: Slide;
  photo: PhotoSource | null;
  onMove: (dx: number, dy: number) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ x: number; y: number; dx: number; dy: number } | null>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (ctx) renderSlide(ctx, data, slide, photo);
  });
  return (
    <canvas
      ref={ref}
      width={W}
      height={H}
      className={`h-auto w-full max-w-[460px] touch-none rounded-lg shadow-sm ${photo ? "cursor-move" : ""}`}
      aria-label="Предпросмотр слайда"
      onPointerDown={(e) => {
        if (!photo) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { x: e.clientX, y: e.clientY, dx: slide.transform.dx, dy: slide.transform.dy };
      }}
      onPointerMove={(e) => {
        if (!drag.current) return;
        const k = W / e.currentTarget.getBoundingClientRect().width;
        onMove(drag.current.dx + (e.clientX - drag.current.x) * k, drag.current.dy + (e.clientY - drag.current.y) * k);
      }}
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
    />
  );
}
