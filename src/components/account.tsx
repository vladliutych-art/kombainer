"use client";

import { useEffect, useState } from "react";
import { CloudOff, Cloud, LogOut, Loader2, Send } from "lucide-react";
import { useStore } from "@/lib/store";

type TelegramUser = Record<string, string | number>;

declare global {
  interface Window {
    Telegram?: {
      Login?: {
        auth: (opts: { bot_id: number; request_access?: string }, cb: (user: TelegramUser | false) => void) => void;
      };
    };
  }
}

/** Скрипт окна входа Telegram грузим один раз на всю страницу */
let scriptPromise: Promise<void> | null = null;
function loadTelegram() {
  if (window.Telegram?.Login) return Promise.resolve();
  scriptPromise ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://telegram.org/js/telegram-widget.js?22";
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      scriptPromise = null;
      reject(new Error("Не удалось загрузить Telegram. Проверьте интернет."));
    };
    document.head.appendChild(s);
  });
  return scriptPromise;
}

/** Кнопка «Войти через Telegram»: открывает официальное окно входа. После входа страница перезагружается и подтягивает данные аккаунта. */
export function TelegramLogin({ small }: { small?: boolean }) {
  const { botId } = useStore();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Заранее подгружаем скрипт: окно входа должно открыться сразу по нажатию, иначе браузер его заблокирует
  useEffect(() => {
    if (botId) loadTelegram().catch(() => {});
  }, [botId]);

  if (!botId) return <p className="text-sm text-muted">Вход через Telegram скоро заработает.</p>;

  async function onAuth(user: TelegramUser | false) {
    if (!user) return; // человек закрыл окно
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
  }

  return (
    <div>
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          setError(null);
          try {
            if (!window.Telegram?.Login) await loadTelegram();
            window.Telegram!.Login!.auth({ bot_id: botId }, onAuth);
          } catch (e) {
            setError(e instanceof Error ? e.message : "Не удалось открыть Telegram.");
          }
        }}
        className={`inline-flex items-center justify-center gap-2 rounded-lg bg-[#2AABEE] font-semibold text-white transition hover:bg-[#229ED9] disabled:opacity-60 ${
          small ? "px-3 py-1.5 text-xs" : "px-4 py-2 text-sm"
        }`}
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        {busy ? "Входим…" : "Войти через Telegram"}
      </button>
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
