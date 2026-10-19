"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, ChevronDown, ChevronRight, Lock, LogOut, RefreshCw, ShieldCheck, Undo2, UserX, X } from "lucide-react";
import { Logo } from "@/components/Logo";
import { Button, Card, inputCls } from "@/components/ui";
import { ErrorNote } from "@/components/ai";

type Status = "pending" | "approved" | "rejected" | "disabled";

interface User {
  token: string;
  name: string;
  contact: string;
  status: Status;
  limit: number;
  total: number;
  today: number;
  createdAt: string;
}

interface Data {
  users: User[];
  globalToday: number;
  globalLimit: number;
  database: boolean;
}

const fmtDate = (s: string) => new Date(s).toLocaleString("ru-RU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export default function AdminPage() {
  const [data, setData] = useState<Data | null>(null);
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [showOld, setShowOld] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/users", { cache: "no-store" });
    const j = await res.json();
    if (!j.ok) {
      setAuthed(false);
      if (res.status !== 401 || !/Войдите/.test(j.error)) setError(j.error);
      return;
    }
    setAuthed(true);
    setData(j);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function act(token: string, action: "approve" | "reject" | "disable" | "limit", limit?: number) {
    setBusy(token);
    setError(null);
    const res = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, action, limit }),
    });
    const j = await res.json();
    if (!j.ok) setError(j.error);
    await load();
    setBusy(null);
  }

  if (authed === null) return <Shell><div className="text-muted">Загрузка…</div></Shell>;
  if (!authed) return <Shell><Login onDone={load} initialError={error} /></Shell>;
  if (!data) return null;

  const pending = data.users.filter((u) => u.status === "pending");
  const approved = data.users.filter((u) => u.status === "approved");
  const old = data.users.filter((u) => u.status === "rejected" || u.status === "disabled");

  return (
    <Shell
      right={
        <div className="flex gap-2">
          <Button variant="ghost" onClick={load}>
            <RefreshCw className="h-4 w-4" /> Обновить
          </Button>
          <Button
            variant="ghost"
            onClick={async () => {
              await fetch("/api/admin/login", { method: "DELETE" });
              setAuthed(false);
              setData(null);
            }}
          >
            <LogOut className="h-4 w-4" /> Выйти
          </Button>
        </div>
      }
    >
      <h1 className="text-2xl font-extrabold md:text-3xl">Доступ к нейросети</h1>
      <p className="mt-1 text-sm text-muted">
        Сегодня сгенерировано на сайте: <b>{data.globalToday}</b> из {data.globalLimit}.
      </p>
      {!data.database && (
        <div className="mt-3 rounded-lg bg-accent-soft p-3 text-sm text-accent-ink">
          База данных не подключена — заявки хранятся временно и пропадут при перезапуске сервера.
        </div>
      )}
      {error && <div className="mt-3"><ErrorNote text={error} /></div>}

      <section className="mt-6">
        <h2 className="mb-3 flex items-center gap-2 font-bold">
          Новые заявки {pending.length > 0 && <span className="rounded-full bg-danger px-2 text-xs font-bold text-white">{pending.length}</span>}
        </h2>
        {pending.length === 0 ? (
          <Card className="text-sm text-muted">Новых заявок нет.</Card>
        ) : (
          <div className="flex flex-col gap-2">
            {pending.map((u) => (
              <Card key={u.token} className="flex flex-wrap items-center gap-3 border-accent">
                <div className="min-w-0 flex-1">
                  <div className="font-semibold">{u.name}</div>
                  <div className="text-sm text-muted">
                    <Contact value={u.contact} /> · {fmtDate(u.createdAt)}
                  </div>
                </div>
                <Button onClick={() => act(u.token, "approve")} disabled={busy === u.token}>
                  <Check className="h-4 w-4" /> Разрешить
                </Button>
                <Button variant="secondary" onClick={() => act(u.token, "reject")} disabled={busy === u.token}>
                  <X className="h-4 w-4" /> Отклонить
                </Button>
              </Card>
            ))}
          </div>
        )}
      </section>

      <section className="mt-8">
        <h2 className="mb-3 font-bold">С доступом ({approved.length})</h2>
        {approved.length === 0 ? (
          <Card className="text-sm text-muted">Пока никому не выдан доступ.</Card>
        ) : (
          <Card className="overflow-x-auto p-0">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="bg-background text-left text-xs uppercase text-muted">
                <tr>
                  <th className="px-4 py-3">Кто</th>
                  <th className="px-3 py-3 text-right">Сегодня</th>
                  <th className="px-3 py-3 text-right">Всего</th>
                  <th className="px-3 py-3 text-right">Лимит в день</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {approved.map((u) => (
                  <tr key={u.token} className="border-t border-border">
                    <td className="px-4 py-3">
                      <div className="font-semibold">{u.name}</div>
                      <div className="text-xs text-muted"><Contact value={u.contact} /></div>
                    </td>
                    <td className={`num px-3 py-3 text-right ${u.today >= u.limit ? "font-bold text-danger" : ""}`}>{u.today}</td>
                    <td className="num px-3 py-3 text-right">{u.total}</td>
                    <td className="px-3 py-2 text-right">
                      <LimitInput value={u.limit} onSave={(v) => act(u.token, "limit", v)} />
                    </td>
                    <td className="px-4 py-2 text-right">
                      <Button variant="ghost" onClick={() => act(u.token, "disable")} disabled={busy === u.token}>
                        <UserX className="h-4 w-4" /> Отключить
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        )}
      </section>

      {old.length > 0 && (
        <section className="mt-8">
          <button onClick={() => setShowOld(!showOld)} className="mb-3 flex items-center gap-1 font-bold">
            {showOld ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
            Отклонённые и отключённые ({old.length})
          </button>
          {showOld && (
            <div className="flex flex-col gap-2">
              {old.map((u) => (
                <Card key={u.token} className="flex flex-wrap items-center gap-3 opacity-80">
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold">{u.name}</div>
                    <div className="text-sm text-muted">
                      <Contact value={u.contact} /> · {u.status === "rejected" ? "отклонён" : "отключён"} · генераций всего: {u.total}
                    </div>
                  </div>
                  <Button variant="secondary" onClick={() => act(u.token, "approve")} disabled={busy === u.token}>
                    <Undo2 className="h-4 w-4" /> Разрешить
                  </Button>
                </Card>
              ))}
            </div>
          )}
        </section>
      )}
    </Shell>
  );
}

function Shell({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="min-h-screen">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-4">
          <div className="flex items-center gap-3">
            <Logo />
            <span className="rounded bg-brand-soft px-2 py-0.5 text-xs font-bold uppercase text-brand">Админка</span>
          </div>
          {right}
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-8">{children}</main>
    </div>
  );
}

function Login({ onDone, initialError }: { onDone: () => void; initialError: string | null }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(initialError);
  const [busy, setBusy] = useState(false);
  return (
    <Card className="mx-auto mt-10 max-w-sm">
      <h1 className="flex items-center gap-2 text-xl font-extrabold">
        <Lock className="h-5 w-5 text-brand" /> Вход в админку
      </h1>
      <form
        className="mt-4 flex flex-col gap-3"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError(null);
          const res = await fetch("/api/admin/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ password }),
          });
          const j = await res.json();
          setBusy(false);
          if (j.ok) onDone();
          else setError(j.error);
        }}
      >
        <input type="password" className={inputCls} placeholder="Пароль" value={password} onChange={(e) => setPassword(e.target.value)} autoFocus autoComplete="current-password" />
        <Button type="submit" disabled={busy || !password}>
          <ShieldCheck className="h-4 w-4" /> {busy ? "Проверяем…" : "Войти"}
        </Button>
        {error && <ErrorNote text={error} />}
      </form>
    </Card>
  );
}

function LimitInput({ value, onSave }: { value: number; onSave: (v: number) => void }) {
  const [v, setV] = useState(String(value));
  const [prev, setPrev] = useState(value);
  if (prev !== value) {
    setPrev(value);
    setV(String(value));
  }
  return (
    <input
      type="number"
      min={0}
      max={500}
      value={v}
      onChange={(e) => setV(e.target.value)}
      onBlur={() => {
        const n = Number(v);
        if (Number.isFinite(n) && n !== value) onSave(n);
      }}
      onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
      className="num w-20 rounded-md border border-border px-2 py-1 text-right"
    />
  );
}

/** @username из Telegram — ссылкой, чтобы написать человеку в один клик */
function Contact({ value }: { value: string }) {
  const m = /^@([A-Za-z0-9_]{4,32})$/.exec(value);
  return m ? (
    <a href={`https://t.me/${m[1]}`} target="_blank" rel="noreferrer" className="text-brand hover:underline">
      {value}
    </a>
  ) : (
    <>{value}</>
  );
}
