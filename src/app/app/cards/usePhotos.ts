"use client";

import { useRef, useState } from "react";

export const MAX_PHOTOS = 5;

export interface Photo {
  id: string;
  img: HTMLImageElement;
  url: string;
  file: Blob;
  cutout: boolean;
}

export function loadImage(blob: Blob): Promise<{ img: HTMLImageElement; url: string }> {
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

/**
 * Запасное удаление фона: убираем светлый однотонный фон, «заливая» его от краёв кадра.
 * Подходит для фото поставщиков на белом фоне. null — если фон по краям не светлый.
 */
async function removeLightBackground(img: HTMLImageElement): Promise<Blob | null> {
  const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.round(img.naturalWidth * k);
  const h = Math.round(img.naturalHeight * k);
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h);
  const px = data.data;
  const light = (i: number) => {
    const r = px[i], g = px[i + 1], b = px[i + 2];
    return Math.min(r, g, b) > 222 && Math.max(r, g, b) - Math.min(r, g, b) < 28;
  };
  // По краям кадра должен быть светлый фон, иначе этот способ не подходит
  let edge = 0, edgeLight = 0;
  for (let x = 0; x < w; x += 4) for (const y of [0, h - 1]) { edge++; if (light((y * w + x) * 4)) edgeLight++; }
  for (let y = 0; y < h; y += 4) for (const x of [0, w - 1]) { edge++; if (light((y * w + x) * 4)) edgeLight++; }
  if (edgeLight / edge < 0.7) return null;

  const seen = new Uint8Array(w * h);
  const stack: number[] = [];
  const push = (x: number, y: number) => {
    const p = y * w + x;
    if (!seen[p] && light(p * 4)) {
      seen[p] = 1;
      stack.push(p);
    }
  };
  for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
  for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
  while (stack.length) {
    const p = stack.pop()!;
    const x = p % w, y = (p - x) / w;
    if (x > 0) push(x - 1, y);
    if (x < w - 1) push(x + 1, y);
    if (y > 0) push(x, y - 1);
    if (y < h - 1) push(x, y + 1);
  }
  // Фон прозрачный, у краёв товара — полупрозрачная кромка, чтобы не было «лесенки»
  for (let p = 0; p < w * h; p++) {
    if (seen[p]) px[p * 4 + 3] = 0;
    else {
      const x = p % w, y = (p - x) / w;
      const near = (x > 0 && seen[p - 1]) || (x < w - 1 && seen[p + 1]) || (y > 0 && seen[p - w]) || (y < h - 1 && seen[p + w]);
      if (near) px[p * 4 + 3] = 140;
    }
  }
  ctx.putImageData(data, 0, 0);
  return new Promise((r) => cv.toBlob(r, "image/png"));
}

/** Фото товара на всю страницу карточки: загрузка, удаление, удаление фона в браузере. */
export function usePhotos() {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [bgBusy, setBgBusy] = useState<{ id: string; progress: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Актуальный список для цепочки «сделать всё сразу», где состояние ещё не перерисовалось
  const latest = useRef<Photo[]>([]);
  latest.current = photos;

  async function addPhotos(files: FileList | File[] | null) {
    if (!files) return;
    setError(null);
    const added: Photo[] = [];
    for (const f of Array.from(files).slice(0, MAX_PHOTOS - latest.current.length)) {
      if (!f.type.startsWith("image/")) continue;
      try {
        const { img, url } = await loadImage(f);
        added.push({ id: `${Date.now()}-${Math.random()}`, img, url, file: f, cutout: false });
      } catch {
        setError(`Не удалось открыть ${f.name}`);
      }
    }
    setPhotos((p) => [...p, ...added]);
  }

  function removePhoto(id: string) {
    setPhotos((all) => all.filter((x) => x.id !== id));
  }

  /** Убирает фон. Возвращает обновлённое фото или null при ошибке. */
  async function removeBg(photo: Photo): Promise<Photo | null> {
    if (photo.cutout) return photo;
    setError(null);
    setBgBusy({ id: photo.id, progress: "Загружаем модель…" });
    try {
      // Библиотека под лицензией AGPL-3.0: перед коммерческим запуском купить лицензию IMG.LY или заменить.
      const { removeBackground } = await import("@imgly/background-removal");
      const blob = await removeBackground(photo.file, {
        model: "isnet_quint8",
        output: { format: "image/png" },
        progress: (key, current, total) => {
          const pct = total ? Math.round((current / total) * 100) : 0;
          setBgBusy({ id: photo.id, progress: key.startsWith("fetch") ? `Модель… ${pct}%` : "Убираем фон…" });
        },
      });
      const { img, url } = await loadImage(blob);
      const next = { ...photo, img, url, cutout: true };
      setPhotos((all) => all.map((p) => (p.id === photo.id ? next : p)));
      latest.current = latest.current.map((p) => (p.id === photo.id ? next : p));
      return next;
    } catch (e) {
      console.error(e);
      // Нейросеть не справилась (нет интернета, мало памяти) — пробуем убрать светлый однотонный фон
      try {
        const blob = await removeLightBackground(photo.img);
        if (blob) {
          const { img, url } = await loadImage(blob);
          const next = { ...photo, img, url, cutout: true };
          setPhotos((all) => all.map((p) => (p.id === photo.id ? next : p)));
          latest.current = latest.current.map((p) => (p.id === photo.id ? next : p));
          return next;
        }
      } catch (e2) {
        console.error(e2);
      }
      setError("Не получилось убрать фон. Проверьте интернет (модель скачивается при первом запуске) или загрузите фото на белом фоне или без фона (PNG).");
      return null;
    } finally {
      setBgBusy(null);
    }
  }

  return { photos, latest, addPhotos, removePhoto, removeBg, bgBusy, error, setError };
}
