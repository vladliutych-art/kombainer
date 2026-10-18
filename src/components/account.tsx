"use client";

import { useEffect, useRef, useState } from "react";
import { CloudOff, Cloud, LogOut, Loader2 } from "lucide-react";
import { useStore } from "@/lib/store";

type TelegramUser = Record<string, string | number>;

declare global {
  interface Window {
    onKombainerTelegramAuth?: (user: TelegramUser) => void;
  }
}

/** Официальная кнопка «Войти через Telegram». После входа страница перезагружается и подтягивает данные аккаунта. */
export function TelegramLogin({ size = "large" }: { size?: "large" | "medium" | "small" }) {
  const { bot } = useStore();
  const box = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!bot || !box.current) return;
    window.onKombainerTelegramAuth = async (user) => {
      setBusy(true);
      setError(null);
      try {
        const res = await fetch("/api/auth/telegram", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(user),
        });
        const j = await res.json();
        if (!j.ok) throw new Error(j.error);
        window.location.reload();
      } catch (e) {
        setError(e instanceof Error && e.message ? e.message : "Не удалось войти. Попробуйте ещё раз.");
        setBusy(false);
      }
    };
    const s = document.createElement("script");
    s.src = "https://telegram.org/js/telegram-widget.js?22";
    s.async = true;
    s.setAttribute("data-telegram-login", bot);
    s.setAttribute("data-size", size);
    s.setAttribute("data-radius", "8");
    s.setAttribute("data-userpic", "false");
    s.setAttribute("data-onauth", "onKombainerTelegramAuth(user)");
    const el = box.current;
    el.innerHTML = "";
    el.appendChild(s);
    return () => {
      el.innerHTML = "";
    };
  }, [bot, size]);

  if (!bot) return <p className="text-sm text-muted">Вход через Telegram скоро заработает.</p>;
  return (
    <div>
      <div ref={box} className={busy ? "pointer-events-none opacity-50" : ""} />
      {busy && (
        <p className="mt-2 flex items-center gap-1.5 text-sm text-muted">
          <Loader2 className="h-4 w-4 animate-spin" /> Входим…
        </p>
      )}
      {error && <p className="mt-2 text-sm text-danger">{error}</p>}
    </div>
  );
}

const SYNC_TEXT = {
  off: "",
  saving: "Сохраняем в аккаунт…",
  saved: "Данные сохранены в аккаунте",
  error: "Не удалось сохранить в аккаунт — данные пока только в этом браузере",
};

/** Кто вошёл, состояние сохранения и кнопка «Выйти». */
export function AccountStatus({ compact }: { compact?: boolean }) {
  const { account, syncStatus, logout } = useStore();
  if (!account) return null;
  return (
    <div className="flex items-center gap-2 text-sm">
      {account.photo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={account.photo} alt="" className="h-8 w-8 shrink-0 rounded-full" referrerPolicy="no-referrer" />
      ) : (
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand-soft font-bold text-brand">{account.name.slice(0, 1).toUpperCase()}</span>
      )}
      <div className="min-w-0 flex-1">
        <div className="truncate font-semibold">{account.name}</div>
        <div className={`flex items-center gap-1 text-xs ${syncStatus === "error" ? "text-danger" : "text-muted"}`}>
          {syncStatus === "error" ? <CloudOff className="h-3 w-3 shrink-0" /> : <Cloud className="h-3 w-3 shrink-0" />}
          <span className="truncate">{compact && syncStatus === "error" ? "Не сохранено" : SYNC_TEXT[syncStatus] || (account.username ? `@${account.username}` : "")}</span>
        </div>
      </div>
      <button
        onClick={() => {
          if (window.confirm("Выйти из аккаунта? Данные останутся в аккаунте, а из этого браузера будут убраны.")) logout();
        }}
        title="Выйти"
        aria-label="Выйти из аккаунта"
        className="rounded-lg p-2 text-muted hover:bg-brand-soft hover:text-foreground"
      >
        <LogOut className="h-4 w-4" />
      </button>
    </div>
  );
}
