"use client";

import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { Download, Eraser, ImagePlus, Loader2, RefreshCw, Sparkles } from "lucide-react";
import { Button, Card, Field, inputCls } from "@/components/ui";
import { ErrorNote } from "@/components/ai";
import { AccessCard } from "@/components/access";
import { DEFAULT_SCENE_LAYOUT, H, W, opaqueBounds, renderScene, type PhotoSource, type SceneLayout } from "@/lib/infographic";
import { SCENES } from "@/lib/scenes";

export interface ScenePhoto {
  id: string;
  img: HTMLImageElement;
  url: string;
  cutout: boolean;
}

/**
 * «Товар в сцене»: нейросеть рисует только фон-сцену, а товар остаётся настоящим —
 * мы ставим вырезанное фото поверх и добавляем тень.
 */
export interface SceneHandle {
  /** Нарисовать сцену (для «Сделать всё сразу»). true — получилось */
  generate: (sceneId: string) => Promise<boolean>;
  /** Готовое главное фото в JPEG или null, если сцены ещё нет */
  toBlob: () => Promise<Blob | null>;
}

interface Props {
  photos: ScenePhoto[];
  busyPhotoId: string | null;
  /** Убрать фон у фото. true — получилось */
  onRemoveBg: (id: string) => Promise<boolean>;
  onUseAsBackground: (img: HTMLImageElement, url: string) => void;
  fileName: string;
}

export const ScenePanel = forwardRef<SceneHandle, Props>(function ScenePanel({ photos, busyPhotoId, onRemoveBg, onUseAsBackground, fileName }, ref) {
  const [photoId, setPhotoId] = useState<string | null>(null);
  const [scene, setScene] = useState(SCENES[0].id);
  const [custom, setCustom] = useState("");
  const [result, setResult] = useState<{ img: HTMLImageElement; url: string } | null>(null);
  const [layout, setLayout] = useState<SceneLayout>(DEFAULT_SCENE_LAYOUT);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [locked, setLocked] = useState(false);
  const [remaining, setRemaining] = useState<number | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  const photo = photos.find((p) => p.id === photoId) ?? photos[0];
  const source: PhotoSource | null = photo ? { image: photo.img, w: photo.img.naturalWidth, h: photo.img.naturalHeight } : null;
  // Рамку товара считаем один раз на фото: по ней товар ставится ровно на поверхность
  const bounds = useMemo(() => (source && photo?.cutout ? opaqueBounds(source) : source ? { x: 0, y: 0, w: source.w, h: source.h } : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [photo?.id, photo?.cutout, photo?.img]);

  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (ctx && result) renderScene(ctx, { image: result.img, w: result.img.naturalWidth, h: result.img.naturalHeight }, source, bounds, layout);
  });

  async function generate(sceneId = scene, customText = custom): Promise<boolean> {
    setBusy(true);
    setError(null);
    setLocked(false);
    try {
      // Без вырезанного товара в сцене будет белый прямоугольник — сначала убираем фон
      if (photo && !photo.cutout && !(await onRemoveBg(photo.id))) {
        setError("Не получилось убрать фон у фото, поэтому товар будет выглядеть прямоугольником. Попробуйте другое фото — лучше на белом фоне.");
        return false;
      }
      const res = await fetch("/api/ai/scene", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(customText.trim() ? { custom: customText.trim() } : { scene: sceneId }),
      });
      const j = await res.json().catch(() => ({ ok: false, error: "Нет связи с сервером." }));
      if (j.locked) {
        setLocked(true);
        return false;
      }
      if (!j.ok) throw new Error(j.error);
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("Не удалось открыть картинку."));
        img.src = j.image;
      });
      setResult({ img, url: j.image });
      setRemaining(j.remaining ?? null);
      return true;
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : "Не удалось создать фон.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  /** Рисуем заново в отдельном canvas: так фото готово, даже если превью ещё не показано */
  function toBlob(): Promise<Blob | null> {
    if (!result) return Promise.resolve(null);
    const cv = document.createElement("canvas");
    cv.width = W;
    cv.height = H;
    const ctx = cv.getContext("2d");
    if (!ctx) return Promise.resolve(null);
    renderScene(ctx, { image: result.img, w: result.img.naturalWidth, h: result.img.naturalHeight }, source, bounds, layout);
    return new Promise((r) => cv.toBlob(r, "image/jpeg", 0.92));
  }

  useImperativeHandle(ref, () => ({
    generate: (id) => {
      setScene(id);
      setCustom("");
      return generate(id, "");
    },
    toBlob,
  }));

  function download() {
    canvas.current?.toBlob(
      (blob) => {
        if (!blob) return;
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `${fileName}-v-scene.jpg`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      },
      "image/jpeg",
      0.92,
    );
  }

  return (
    <Card>
      <h2 className="mb-1 flex items-center gap-2 font-bold">
        <Sparkles className="h-4 w-4 text-brand" /> Товар в сцене
        <span className="rounded bg-brand-soft px-1.5 py-0.5 text-[10px] font-semibold uppercase text-brand">ИИ · бета</span>
      </h2>
      <p className="mb-4 text-sm text-muted">
        Нейросеть рисует только фон, а товар остаётся вашим настоящим фото — покупатель увидит именно то, что получит.
      </p>

      {photos.length === 0 ? (
        <p className="flex items-center gap-2 rounded-lg bg-background p-3 text-sm text-muted">
          <ImagePlus className="h-4 w-4 shrink-0" /> Сначала загрузите фото товара в шаге 1.
        </p>
      ) : (
        <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_260px]">
          <div className="flex min-h-[200px] items-center justify-center rounded-lg bg-background p-3">
            {result ? (
              <canvas ref={canvas} width={W} height={H} className="h-auto w-full max-w-[420px] rounded-lg shadow-sm" aria-label="Товар в сцене" />
            ) : (
              <p className="max-w-[260px] text-center text-sm text-muted">Выберите сцену и нажмите «Создать фон» — через несколько секунд здесь появится фото товара в интерьере.</p>
            )}
          </div>

          <div className="flex min-w-0 flex-col gap-4">
            {photos.length > 1 && (
              <Field label="Какое фото поставить">
                <div className="flex flex-wrap gap-2">
                  {photos.map((p, n) => (
                    <button
                      key={p.id}
                      onClick={() => setPhotoId(p.id)}
                      className={`h-14 w-14 overflow-hidden rounded-lg border-2 bg-white ${p.id === photo?.id ? "border-brand" : "border-border"}`}
                      aria-label={`Фото ${n + 1}`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={p.url} alt="" className="h-full w-full object-contain" />
                    </button>
                  ))}
                </div>
              </Field>
            )}
            {photo && !photo.cutout && (
              <div className="rounded-lg bg-accent-soft p-2.5 text-xs text-accent-ink">
                Уберите фон у фото — тогда товар встанет в сцену естественно.
                <div className="mt-2">
                  <Button variant="secondary" onClick={() => onRemoveBg(photo.id)} disabled={busyPhotoId === photo.id}>
                    <Eraser className="h-4 w-4" /> {busyPhotoId === photo.id ? "Убираем фон…" : "Убрать фон"}
                  </Button>
                </div>
              </div>
            )}

            <Field label="Сцена">
              <select className={inputCls} value={scene} onChange={(e) => setScene(e.target.value)} disabled={!!custom.trim()}>
                {SCENES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Или опишите свою" hint="Например: подоконник с цветами, утро">
              <input className={inputCls} value={custom} onChange={(e) => setCustom(e.target.value)} maxLength={300} placeholder="Необязательно" />
            </Field>

            <Button onClick={() => generate()} disabled={busy}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : result ? <RefreshCw className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
              {busy ? "Рисуем сцену…" : result ? "Другой вариант" : "Создать фон"}
            </Button>
            {remaining != null && <p className="-mt-2 text-xs text-muted">Сегодня осталось ИИ-фонов: {remaining}</p>}
            {locked && <AccessCard compact />}
            {error && <ErrorNote text={error} />}

            {result && (
              <>
                <Field label={`Размер товара: ${Math.round(layout.scale * 100)}%`}>
                  <input type="range" min={40} max={150} value={Math.round(layout.scale * 100)} onChange={(e) => setLayout({ ...layout, scale: Number(e.target.value) / 100 })} />
                </Field>
                <Field label="Где стоит товар">
                  <input type="range" min={55} max={98} value={Math.round(layout.floor * 100)} onChange={(e) => setLayout({ ...layout, floor: Number(e.target.value) / 100 })} />
                </Field>
                <Button variant="secondary" onClick={download}>
                  <Download className="h-4 w-4" /> Скачать фото
                </Button>
                <Button variant="ghost" onClick={() => onUseAsBackground(result.img, result.url)}>
                  <ImagePlus className="h-4 w-4" /> Сделать фоном слайдов
                </Button>
              </>
            )}
          </div>
        </div>
      )}
    </Card>
  );
});
