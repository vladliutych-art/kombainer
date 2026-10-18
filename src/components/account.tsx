"use client";

import { useEffect, useRef, useState } from "react";
import { CloudOff, Cloud, LogOut, Loader2, Send } from "lucide-react";
import { useStore } from "@/lib/store";

/**
 * Кнопка «Войти через Telegram»: открывает чат с ботом, человек нажимает Start и «Войти»,
 * а страница тем временем ждёт подтверждения и сама входит.
 */
export function TelegramLogin({ small }: { small?: boolean }) {
  const { bot } = useStore();
  const [link, setLink] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => () => stop(), []);

  function stop() {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
  }

  async function check() {
    try {
      const { status } = await (await fetch("/api/auth/tg/poll", { cache: "no-store" })).json();
      if (status === "ok") {
        stop();
        window.location.reload();
      } else if (status === "expired") {
        stop();
        setLink(null);
        setError("Время на вход вышло. Нажмите кнопку ещё раз.");
      }
    } catch {
      // нет связи — попробуем на следующем круге
    }
  }

  function waitForLogin() {
    stop();
    const started = Date.now();
    timer.current = setInterval(() => {
      if (Date.now() - started > 10 * 60 * 1000) {
        stop();
        setLink(null);
        setError("Время на вход вышло. Нажмите кнопку ещё раз.");
        return;
      }
      check();
    }, 2000);
  }

  // Вернулись из Telegram на вкладку — проверяем сразу, не дожидаясь таймера
  useEffect(() => {
    if (!link) return;
    const onVisible = () => document.visibilityState === "visible" && check();
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [link]);

  if (!bot) return <p className="text-sm text-muted">Вход через Telegram скоро заработает.</p>;

  async function onClick() {
    setError(null);
    setBusy(true);
    // Окно открываем сразу по нажатию, иначе браузер посчитает его рекламой и заблокирует
    const win = window.open("", "_blank");
    try {
      const j = await (await fetch("/api/auth/tg/start", { method: "POST" })).json();
      if (!j.ok) throw new Error(j.error);
      setLink(j.url);
      if (win) win.location.href = j.url;
      waitForLogin();
    } catch (e) {
      win?.close();
      setError(e instanceof Error && e.message ? e.message : "Не удалось начать вход. Попробуйте ещё раз.");
    } finally {
      setBusy(false);
    }
  }

  const btn = `inline-flex items-center justify-center gap-2 rounded-lg bg-[#2AABEE] font-semibold text-white transition hover:bg-[#229ED9] disabled:opacity-60 ${
    small ? "px-3 py-1.5 text-xs" : "px-4 py-2 text-sm"
  }`;

  if (link)
    return (
      <div className={small ? "text-xs" : "text-sm"}>
        <p className="flex items-center gap-1.5 font-semibold">
          <Loader2 className="h-4 w-4 shrink-0 animate-spin" /> Ждём подтверждения в Telegram…
        </p>
        <p className="mt-1 text-muted">
          В чате с ботом нажмите <b>Start</b>, затем <b>«Войти в Комбайнер»</b>. Эта страница войдёт сама.
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          <a href={link} target="_blank" rel="noreferrer" className={btn}>
            <Send className="h-4 w-4" /> Открыть Telegram ещё раз
          </a>
          <button
            type="button"
            onClick={() => {
              stop();
              setLink(null);
            }}
            className="rounded-lg px-3 py-1.5 font-semibold text-muted hover:bg-brand-soft"
          >
            Отмена
          </button>
        </div>
      </div>
    );

  return (
    <div>
      <button type="button" disabled={busy} onClick={onClick} className={btn}>
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        Войти через Telegram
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
