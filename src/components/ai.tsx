"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Copy, History, Info, Trash2 } from "lucide-react";
import type { AiResponse } from "@/lib/ai/schemas";
import type { HistoryItem } from "@/lib/types";
import { Card } from "./ui";

/** Код доступа к нейросети из настроек (хранится в браузере). */
function accessCode(): string {
  try {
    return (JSON.parse(localStorage.getItem("kombainer.settings") ?? "{}").aiAccessCode ?? "").trim();
  } catch {
    return "";
  }
}

export async function callAi<T>(path: string, body: unknown): Promise<AiResponse<T>> {
  try {
    const res = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-access-code": accessCode() },
      body: JSON.stringify(body),
    });
    return (await res.json()) as AiResponse<T>;
  } catch {
    return { ok: false, error: "Нет связи с сервером. Проверьте интернет и попробуйте снова." };
  }
}

export function newId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function CopyButton({ text, label = "Скопировать" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        } catch {
          // буфер обмена недоступен — пользователь скопирует вручную
        }
      }}
      className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 py-1 text-xs font-semibold hover:bg-brand-soft"
    >
      {done ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
      {done ? "Скопировано" : label}
    </button>
  );
}

export function StatusNote({ demo, remaining, locked }: { demo: boolean; remaining: number | null; locked?: boolean }) {
  if (demo && locked)
    return (
      <div className="flex items-start gap-2 rounded-lg bg-accent-soft p-3 text-sm text-[#6b4700]">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        <div>
          <b>Показан пример-шаблон.</b> Генерация нейросетью пока доступна по коду доступа — введите его в{" "}
          <Link href="/app/settings" className="font-semibold underline">
            Настройках
          </Link>
          . Нет кода? Напишите нам.
        </div>
      </div>
    );
  if (demo)
    return (
      <div className="flex items-start gap-2 rounded-lg bg-accent-soft p-3 text-sm text-[#6b4700]">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        <div>
          <b>Генерация в стадии доработки.</b> Сейчас показан пример-шаблон по вашим данным. Скоро здесь будет уникальный текст от ИИ.
        </div>
      </div>
    );
  if (remaining != null)
    return <div className="text-xs text-muted">Осталось генераций сегодня: {remaining}</div>;
  return null;
}

export function ErrorNote({ text }: { text: string }) {
  return <div className="rounded-lg border border-danger/30 bg-danger-soft p-3 text-sm text-danger">{text}</div>;
}

export function HistoryList({
  items,
  onOpen,
  onRemove,
}: {
  items: HistoryItem[];
  onOpen: (item: HistoryItem) => void;
  onRemove: (id: string) => void;
}) {
  return (
    <Card>
      <h2 className="mb-3 flex items-center gap-2 font-bold">
        <History className="h-4 w-4" /> История
      </h2>
      {items.length === 0 ? (
        <p className="text-sm text-muted">Здесь появятся ваши прошлые генерации.</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {items.map((h) => (
            <li key={h.id} className="group flex items-center gap-2">
              <button
                onClick={() => onOpen(h)}
                className="min-w-0 flex-1 rounded-md px-2 py-1.5 text-left text-sm hover:bg-brand-soft"
              >
                <div className="truncate font-medium">{h.title}</div>
                <div className="text-xs text-muted">
                  {new Date(h.createdAt).toLocaleString("ru-RU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                  {h.demo && " · пример"}
                </div>
              </button>
              <button
                onClick={() => onRemove(h.id)}
                aria-label="Удалить из истории"
                className="rounded-md p-1.5 text-muted opacity-0 hover:bg-danger-soft hover:text-danger group-hover:opacity-100"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
