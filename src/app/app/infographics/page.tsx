"use client";

import { useEffect, useRef, useState } from "react";
import { Download, Eraser, ImagePlus, Import, Plus, X } from "lucide-react";
import { Button, Card, Field, PageTitle, inputCls } from "@/components/ui";
import { ErrorNote } from "@/components/ai";
import { useStore } from "@/lib/store";
import { H, PALETTES, TEMPLATES, W, render, type Palette, type TemplateId } from "@/lib/infographic";

const BADGES = ["", "Хит", "Новинка", "−20%", "Подарок"];
const MAX_BENEFITS = 5;

interface Photo {
  img: HTMLImageElement;
  url: string;
  file: Blob;
  cutout: boolean;
}

function loadImage(blob: Blob): Promise<{ img: HTMLImageElement; url: string }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => resolve({ img, url });
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Не удалось открыть изображение"));
    };
    img.src = url;
  });
}

export default function InfographicsPage() {
  const { history } = useStore();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [template, setTemplate] = useState<TemplateId>("side");
  const [palette, setPalette] = useState<Palette>(PALETTES[0]);
  const [title, setTitle] = useState("Худи оверсайз с начёсом");
  const [benefits, setBenefits] = useState<string[]>(["Тёплое, но не жаркое", "Не скатывается после стирок", "Плотный хлопок 320 г/м²"]);
  const [badge, setBadge] = useState("Хит");
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [fontFamily, setFontFamily] = useState("sans-serif");
  const [bgState, setBgState] = useState<{ busy: boolean; progress: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Шрифт сайта (Manrope) для canvas
  useEffect(() => {
    document.fonts.ready.then(() => setFontFamily(getComputedStyle(document.body).fontFamily || "sans-serif"));
  }, []);

  useEffect(() => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    render(ctx, {
      template,
      palette,
      title,
      benefits,
      badge,
      image: photo?.img ?? null,
      imageW: photo?.img.naturalWidth ?? 0,
      imageH: photo?.img.naturalHeight ?? 0,
      font: fontFamily,
    });
  }, [template, palette, title, benefits, badge, photo, fontFamily]);

  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo.url); }, [photo]);

  async function onFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    if (!file.type.startsWith("image/")) {
      setError("Это не изображение. Загрузите JPG, PNG или WEBP.");
      return;
    }
    try {
      const { img, url } = await loadImage(file);
      setPhoto({ img, url, file, cutout: false });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не удалось открыть изображение");
    }
    if (fileRef.current) fileRef.current.value = "";
  }

  async function removeBg() {
    if (!photo) return;
    setError(null);
    setBgState({ busy: true, progress: "Загружаем модель…" });
    try {
      // Библиотека под лицензией AGPL-3.0: перед коммерческим запуском купить лицензию IMG.LY или заменить.
      const { removeBackground } = await import("@imgly/background-removal");
      const blob = await removeBackground(photo.file, {
        model: "isnet_quint8",
        output: { format: "image/png" },
        progress: (key, current, total) => {
          const pct = total ? Math.round((current / total) * 100) : 0;
          setBgState({ busy: true, progress: key.startsWith("fetch") ? `Загружаем модель… ${pct}%` : "Убираем фон…" });
        },
      });
      const { img, url } = await loadImage(blob);
      setPhoto({ img, url, file: photo.file, cutout: true });
      setBgState(null);
    } catch (e) {
      console.error(e);
      setBgState(null);
      setError("Не получилось убрать фон. Проверьте интернет (модель скачивается при первом запуске) или загрузите фото без фона (PNG).");
    }
  }

  function importFromCards() {
    const last = history.find((h) => h.kind === "card");
    if (!last || last.kind !== "card") {
      setError("В «Карточках» пока нет сгенерированных карточек.");
      return;
    }
    setError(null);
    setTitle(last.input.name || last.title);
    setBenefits(last.output.benefits.slice(0, MAX_BENEFITS));
  }

  function download() {
    canvasRef.current?.toBlob((blob) => {
      if (!blob) return;
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      const safe = (title || "infografika").replace(/[^\p{L}\p{N}]+/gu, "-").slice(0, 40);
      a.download = `${safe}-${template}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    }, "image/png");
  }

  return (
    <div className="mx-auto max-w-7xl">
      <PageTitle
        title="Инфографика"
        subtitle="Загрузите фото, впишите преимущества и выберите шаблон — получите картинку 900×1200 для карточки WB и Ozon. Фото обрабатывается прямо в браузере."
        actions={
          <Button onClick={download}>
            <Download className="h-4 w-4" /> Скачать PNG
          </Button>
        }
      />
      {error && <div className="mb-4"><ErrorNote text={error} /></div>}

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="flex flex-col gap-4 lg:col-span-5">
          <Card>
            <h2 className="mb-3 font-bold">Фото товара</h2>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => fileRef.current?.click()}>
                <ImagePlus className="h-4 w-4" /> {photo ? "Заменить фото" : "Загрузить фото"}
              </Button>
              <Button variant="secondary" onClick={removeBg} disabled={!photo || photo.cutout || !!bgState?.busy}>
                <Eraser className="h-4 w-4" /> {bgState?.busy ? bgState.progress : photo?.cutout ? "Фон убран" : "Убрать фон"}
              </Button>
            </div>
            <p className="mt-2 text-xs text-muted">
              Лучше всего — товар на однотонном фоне. Первое удаление фона скачивает модель (~40 МБ), дальше быстрее.
            </p>
          </Card>

          <Card>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-bold">Текст</h2>
              <Button variant="ghost" onClick={importFromCards}>
                <Import className="h-4 w-4" /> Взять из «Карточек»
              </Button>
            </div>
            <div className="flex flex-col gap-3">
              <Field label="Заголовок">
                <input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} />
              </Field>
              <div className="flex flex-col gap-1.5">
                <span className="text-sm font-semibold">Преимущества (до {MAX_BENEFITS})</span>
                {benefits.map((b, i) => (
                  <div key={i} className="flex gap-2">
                    <input
                      className={inputCls}
                      value={b}
                      maxLength={60}
                      onChange={(e) => setBenefits(benefits.map((x, j) => (j === i ? e.target.value : x)))}
                    />
                    <button onClick={() => setBenefits(benefits.filter((_, j) => j !== i))} className="rounded-lg px-2 text-muted hover:bg-danger-soft hover:text-danger" aria-label="Удалить">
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
              <Field label="Наклейка">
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
            </div>
          </Card>

          <Card>
            <h2 className="mb-3 font-bold">Шаблон</h2>
            <div className="grid grid-cols-2 gap-2">
              {TEMPLATES.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setTemplate(t.id)}
                  className={`rounded-lg border p-3 text-left ${template === t.id ? "border-brand bg-brand-soft" : "border-border hover:bg-background"}`}
                >
                  <div className="text-sm font-semibold">{t.name}</div>
                  <div className="text-xs text-muted">{t.hint}</div>
                </button>
              ))}
            </div>
            <h2 className="mb-2 mt-5 font-bold">Цвета</h2>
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
          </Card>
        </div>

        <div className="lg:col-span-7">
          <div className="sticky top-6">
            <Card className="flex justify-center bg-background p-4">
              <canvas
                ref={canvasRef}
                width={W}
                height={H}
                className="h-auto w-full max-w-[540px] rounded-lg shadow-sm"
                aria-label="Предпросмотр инфографики"
              />
            </Card>
            <p className="mt-2 text-center text-xs text-muted">
              900×1200 px, формат 3:4. Не размещайте на инфографике цены, контакты и ссылки — площадки за это снижают карточку.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
