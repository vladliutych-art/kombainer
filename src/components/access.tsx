"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Clock, KeyRound, Send, XCircle } from "lucide-react";
import { Button } from "./ui";
import { TelegramLogin } from "./account";

type Status = "guest" | "none" | "pending" | "approved" | "rejected" | "disabled";

interface AccessState {
  status: Status;
  limit?: number;
  usedToday?: number;
}

export function useAccess() {
  const [state, setState] = useState<AccessState | null>(null);
  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/access/status", { cache: "no-store" });
      setState(await res.json());
    } catch {
      setState({ status: "guest" });
    }
  }, []);
  useEffect(() => {
    refresh();
  }, [refresh]);

  async function request(): Promise<string | null> {
    const res = await fetch("/api/access/request", { method: "POST" });
    const j = await res.json().catch(() => ({ ok: false, error: "Нет связи с сервером." }));
    if (!j.ok) return j.error ?? "Не удалось отправить заявку.";
    await refresh();
    return null;
  }
  return { state, refresh, request };
}

/** Блок «Доступ к ИИ»: вход через Telegram, заявка или статус. */
export function AccessCard({ compact }: { compact?: boolean }) {
  const { state, request } = useAccess();
  const [open, setOpen] = useState(!compact);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!state) return null;

  if (state.status === "approved")
    return (
      <Box tone="good" icon={<CheckCircle2 className="h-4 w-4" />}>
        <b>Доступ к ИИ открыт.</b> Сегодня использовано {state.usedToday ?? 0} из {state.limit ?? 0} генераций.
      </Box>
    );

  if (state.status === "pending")
    return (
      <Box tone="wait" icon={<Clock className="h-4 w-4" />}>
        <b>Заявка отправлена и ждёт одобрения.</b> Как только доступ откроют, ИИ заработает сам — ничего вводить не нужно. Пока показываем примеры-шаблоны.
      </Box>
    );

  if (state.status === "disabled")
    return (
      <Box tone="wait" icon={<XCircle className="h-4 w-4" />}>
        <b>Доступ к ИИ отключён.</b> Если это ошибка — напишите нам.
      </Box>
    );

  const guest = state.status === "guest";
  return (
    <div className="rounded-lg border border-accent bg-accent-soft/60 p-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <KeyRound className="h-4 w-4 shrink-0 text-accent-ink" />
        <span className="min-w-[13rem] flex-1 text-accent-ink">
          {state.status === "rejected" ? (
            <>
              <b>Прошлая заявка отклонена.</b> Можно отправить новую.
            </>
          ) : (
            <>
              <b>Показан пример-шаблон.</b> Генерация нейросетью сейчас открыта по заявке — это бесплатно.
            </>
          )}
        </span>
        {!open && (
          <Button onClick={() => setOpen(true)}>
            <Send className="h-4 w-4" /> Получить доступ к ИИ
          </Button>
        )}
      </div>
      {open &&
        (guest ? (
          <div className="mt-3">
            <p className="mb-2 text-accent-ink">Войдите через Telegram — заявка отправится от вашего имени, а данные кабинета сохранятся в аккаунте.</p>
            <TelegramLogin />
          </div>
        ) : (
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <Button
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                setError(await request());
                setBusy(false);
              }}
            >
              <Send className="h-4 w-4" /> {busy ? "Отправляем…" : "Отправить заявку"}
            </Button>
            <span className="text-xs text-muted">Администратор увидит ваше имя и Telegram, чтобы связаться по доступу.</span>
            {error && <p className="w-full text-sm text-danger">{error}</p>}
          </div>
        ))}
    </div>
  );
}

function Box({ tone, icon, children }: { tone: "good" | "wait"; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className={`flex items-start gap-2 rounded-lg p-3 text-sm ${tone === "good" ? "bg-brand-soft text-brand" : "bg-accent-soft text-accent-ink"}`}>
      <span className="mt-0.5 shrink-0">{icon}</span>
      <div>{children}</div>
    </div>
  );
}
