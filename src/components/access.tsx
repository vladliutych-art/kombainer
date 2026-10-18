"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Clock, KeyRound, Send, XCircle } from "lucide-react";
import { Button, Field, inputCls } from "./ui";

const TOKEN_KEY = "kombainer.clientToken";

/** Случайный идентификатор этого браузера: по нему админ выдаёт доступ к ИИ. */
export function getClientToken(): string {
  try {
    let t = localStorage.getItem(TOKEN_KEY);
    if (!t || !/^[A-Za-z0-9_-]{16,64}$/.test(t)) {
      t = crypto.randomUUID().replace(/-/g, "");
      localStorage.setItem(TOKEN_KEY, t);
    }
    return t;
  } catch {
    return "";
  }
}

type Status = "none" | "pending" | "approved" | "rejected" | "disabled";

interface AccessState {
  status: Status;
  limit?: number;
  usedToday?: number;
}

export function useAccess() {
  const [state, setState] = useState<AccessState | null>(null);
  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/access/status", { headers: { "x-client-token": getClientToken() }, cache: "no-store" });
      setState(await res.json());
    } catch {
      setState({ status: "none" });
    }
  }, []);
  useEffect(() => {
    refresh();
  }, [refresh]);

  async function request(name: string, contact: string): Promise<string | null> {
    const res = await fetch("/api/access/request", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-client-token": getClientToken() },
      body: JSON.stringify({ name, contact }),
    });
    const j = await res.json().catch(() => ({ ok: false, error: "Нет связи с сервером." }));
    if (!j.ok) return j.error ?? "Не удалось отправить заявку.";
    await refresh();
    return null;
  }
  return { state, refresh, request };
}

/** Блок «Доступ к ИИ»: форма заявки или статус. */
export function AccessCard({ compact }: { compact?: boolean }) {
  const { state, request } = useAccess();
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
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

  return (
    <div className="rounded-lg border border-accent bg-accent-soft/60 p-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <KeyRound className="h-4 w-4 shrink-0 text-[#8a5a00]" />
        <span className="flex-1 text-[#6b4700]">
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
      {open && (
        <form
          className="mt-3 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError(await request(name, contact));
            setBusy(false);
          }}
        >
          <Field label="Как к вам обращаться">
            <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="Иван" required minLength={2} />
          </Field>
          <Field label="Telegram или почта">
            <input className={inputCls} value={contact} onChange={(e) => setContact(e.target.value)} maxLength={120} placeholder="@ivan" required minLength={3} />
          </Field>
          <Button type="submit" disabled={busy}>
            <Send className="h-4 w-4" /> {busy ? "Отправляем…" : "Отправить заявку"}
          </Button>
          <p className="text-xs text-muted sm:col-span-3">Контакт нужен, только чтобы связаться с вами по доступу. Его видит лишь администратор сервиса.</p>
          {error && <p className="text-sm text-danger sm:col-span-3">{error}</p>}
        </form>
      )}
    </div>
  );
}

function Box({ tone, icon, children }: { tone: "good" | "wait"; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className={`flex items-start gap-2 rounded-lg p-3 text-sm ${tone === "good" ? "bg-brand-soft text-brand" : "bg-accent-soft text-[#6b4700]"}`}>
      <span className="mt-0.5 shrink-0">{icon}</span>
      <div>{children}</div>
    </div>
  );
}
