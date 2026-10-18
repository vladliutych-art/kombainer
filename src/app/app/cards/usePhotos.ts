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
      setError("Не получилось убрать фон. Проверьте интернет (модель скачивается при первом запуске) или загрузите фото без фона (PNG).");
      return null;
    } finally {
      setBgBusy(null);
    }
  }

  return { photos, latest, addPhotos, removePhoto, removeBg, bgBusy, error, setError };
}
