"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { HistoryItem, Report, Settings } from "./types";
import type { SavedUnit } from "./unit";

export const DEFAULT_SETTINGS: Settings = {
  country: "BY",
  currency: "BYN",
  bynPer100Rub: 3.6,
  taxMode: "usn6",
  customTaxPct: 6,
  ozonVatBy: true,
  shopName: "",
  signature: "",
  replyTone: "friendly",
};

const HISTORY_MAX = 50;

const KEYS = {
  reports: "kombainer.reports",
  costs: "kombainer.costs",
  settings: "kombainer.settings",
  history: "kombainer.history",
  unitSaved: "kombainer.unitSaved",
  newsRead: "kombainer.newsRead",
  newsTodo: "kombainer.newsTodo",
};

function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
  } catch {
    return fallback;
  }
}

function loadArray<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    const v = raw ? JSON.parse(raw) : [];
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

function save(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // хранилище недоступно или переполнено — работаем без сохранения
  }
}

/** Вошедший через Telegram пользователь */
export interface AccountInfo {
  name: string;
  username?: string;
  photo?: string;
}

/** Состояние сохранения в аккаунт */
export type SyncStatus = "off" | "saving" | "saved" | "error";

/** Разделы, которые хранятся в аккаунте на сервере */
type SyncData = {
  reports: Report[];
  costs: Record<string, number>;
  settings: Settings;
  history: HistoryItem[];
  unitSaved: SavedUnit[];
  newsRead: string[];
  newsTodo: string[];
};
type SyncKey = keyof SyncData;
const SYNC_KEYS: SyncKey[] = ["reports", "costs", "settings", "history", "unitSaved", "newsRead", "newsTodo"];

/** После восстановления из файла данные браузера главнее данных аккаунта */
export const FORCE_PUSH_FLAG = "kombainer-force-push";

const byId = <T extends { id: string }>(server: T[] | undefined, local: T[]) => {
  const base = Array.isArray(server) ? server : [];
  const ids = new Set(base.map((x) => x.id));
  return [...base, ...local.filter((x) => !ids.has(x.id))];
};
const union = (server: string[] | undefined, local: string[]) => Array.from(new Set([...(Array.isArray(server) ? server : []), ...local]));

/** Объединяет данные аккаунта и браузера: ничего не теряем, при споре главнее аккаунт. */
function mergeData(server: Partial<SyncData>, local: SyncData): SyncData {
  return {
    reports: byId(server.reports, local.reports),
    costs: { ...local.costs, ...(server.costs ?? {}) },
    settings: server.settings ? { ...DEFAULT_SETTINGS, ...server.settings } : local.settings,
    history: byId(server.history, local.history).slice(0, HISTORY_MAX),
    unitSaved: byId(server.unitSaved, local.unitSaved).slice(0, 50),
    newsRead: union(server.newsRead, local.newsRead),
    newsTodo: union(server.newsTodo, local.newsTodo),
  };
}

interface Store {
  ready: boolean;
  /** undefined — ещё проверяем; null — не вошёл */
  account: AccountInfo | null | undefined;
  /** Имя бота для кнопки входа; null — вход через Telegram не настроен */
  bot: string | null;
  /** Числовой id бота для окна входа Telegram */
  botId: number | null;
  syncStatus: SyncStatus;
  logout: () => Promise<void>;
  reports: Report[];
  costs: Record<string, number>;
  settings: Settings;
  addReports: (r: Report[]) => void;
  removeReport: (id: string) => void;
  clearReports: () => void;
  setCost: (key: string, value: number | null) => void;
  setCosts: (c: Record<string, number>) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  history: HistoryItem[];
  addHistory: (item: HistoryItem) => void;
  removeHistory: (id: string) => void;
  unitSaved: SavedUnit[];
  saveUnit: (u: SavedUnit) => void;
  removeUnit: (id: string) => void;
  /** Прочитанные изменения площадок и выполненные пункты чек-листа */
  newsRead: string[];
  markRead: (ids: string[]) => void;
  newsTodo: string[];
  toggleTodo: (id: string) => void;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [reports, setReports] = useState<Report[]>([]);
  const [costs, setCostsState] = useState<Record<string, number>>({});
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [unitSaved, setUnitSaved] = useState<SavedUnit[]>([]);
  const [newsRead, setNewsRead] = useState<string[]>([]);
  const [newsTodo, setNewsTodo] = useState<string[]>([]);
  const [account, setAccount] = useState<AccountInfo | null | undefined>(undefined);
  const [bot, setBot] = useState<string | null>(null);
  const [botId, setBotId] = useState<number | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("off");
  /** Что последним сохранено в аккаунте: по разделам, в виде JSON */
  const synced = useRef<Partial<Record<SyncKey, string>> | null>(null);

  useEffect(() => {
    const local: SyncData = {
      newsRead: loadArray<string>(KEYS.newsRead),
      newsTodo: loadArray<string>(KEYS.newsTodo),
      history: loadArray<HistoryItem>(KEYS.history),
      unitSaved: loadArray<SavedUnit>(KEYS.unitSaved),
      reports: loadArray<Report>(KEYS.reports),
      costs: load(KEYS.costs, {}),
      settings: load(KEYS.settings, DEFAULT_SETTINGS),
    };
    const apply = (d: SyncData) => {
      setNewsRead(d.newsRead);
      setNewsTodo(d.newsTodo);
      setHistory(d.history);
      setUnitSaved(d.unitSaved);
      setReports(d.reports);
      setCostsState(d.costs);
      setSettings(d.settings);
    };

    // Если вошли через Telegram — подтягиваем данные аккаунта до показа кабинета
    (async () => {
      let data = local;
      try {
        const me = await (await fetch("/api/me", { cache: "no-store" })).json();
        setBot(me.bot ?? null);
        setBotId(me.botId ?? null);
        setAccount(me.account ?? null);
        if (me.account) {
          const res = await (await fetch("/api/sync", { cache: "no-store" })).json();
          if (res.ok) {
            let force = false;
            try {
              force = sessionStorage.getItem(FORCE_PUSH_FLAG) === "1";
              sessionStorage.removeItem(FORCE_PUSH_FLAG);
            } catch {}
            data = force ? local : mergeData(res.data ?? {}, local);
            // Отмечаем как сохранённое то, что уже лежит в аккаунте: изменившееся отправится само
            const server = (res.data ?? {}) as Partial<SyncData>;
            synced.current = Object.fromEntries(SYNC_KEYS.filter((k) => server[k] != null).map((k) => [k, JSON.stringify(server[k])]));
            setSyncStatus("saved");
          } else setSyncStatus("error");
        }
      } catch {
        setAccount((a) => (a === undefined ? null : a));
      }
      apply(data);
      setReady(true);
    })();
  }, []);

  // Сохранение в аккаунт: через 1,5 с после последнего изменения, только изменившиеся разделы
  useEffect(() => {
    if (!ready || !account || !synced.current) return;
    const current: SyncData = { reports, costs, settings, history, unitSaved, newsRead, newsTodo };
    const changed = SYNC_KEYS.filter((k) => synced.current![k] !== JSON.stringify(current[k]));
    if (!changed.length) return;
    const timer = setTimeout(async () => {
      setSyncStatus("saving");
      const payload = Object.fromEntries(changed.map((k) => [k, current[k]]));
      try {
        const res = await fetch("/api/sync", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ data: payload }),
        });
        if (!res.ok) throw new Error();
        for (const k of changed) synced.current![k] = JSON.stringify(current[k]);
        setSyncStatus("saved");
      } catch {
        setSyncStatus("error");
      }
    }, 1500);
    return () => clearTimeout(timer);
  }, [ready, account, reports, costs, settings, history, unitSaved, newsRead, newsTodo]);

  const logout = useCallback(async () => {
    try {
      await fetch("/api/auth/telegram", { method: "DELETE" });
    } catch {}
    // Данные остаются в аккаунте; из браузера убираем, чтобы их не увидел следующий человек
    try {
      for (const k of Object.values(KEYS)) localStorage.removeItem(k);
    } catch {}
    window.location.href = "/app";
  }, []);

  useEffect(() => {
    if (ready) save(KEYS.reports, reports);
  }, [ready, reports]);
  useEffect(() => {
    if (ready) save(KEYS.costs, costs);
  }, [ready, costs]);
  useEffect(() => {
    if (ready) save(KEYS.settings, settings);
  }, [ready, settings]);
  useEffect(() => {
    if (ready) save(KEYS.history, history);
  }, [ready, history]);

  const addHistory = useCallback(
    (item: HistoryItem) => setHistory((prev) => [item, ...prev].slice(0, HISTORY_MAX)),
    [],
  );
  const removeHistory = useCallback(
    (id: string) => setHistory((prev) => prev.filter((x) => x.id !== id)),
    [],
  );
  useEffect(() => {
    if (ready) save(KEYS.unitSaved, unitSaved);
  }, [ready, unitSaved]);
  const saveUnit = useCallback(
    (u: SavedUnit) => setUnitSaved((prev) => [u, ...prev.filter((x) => x.id !== u.id)].slice(0, 50)),
    [],
  );
  const removeUnit = useCallback(
    (id: string) => setUnitSaved((prev) => prev.filter((x) => x.id !== id)),
    [],
  );
  useEffect(() => {
    if (ready) save(KEYS.newsRead, newsRead);
  }, [ready, newsRead]);
  useEffect(() => {
    if (ready) save(KEYS.newsTodo, newsTodo);
  }, [ready, newsTodo]);
  const markRead = useCallback(
    (ids: string[]) => setNewsRead((prev) => (ids.every((id) => prev.includes(id)) ? prev : Array.from(new Set([...prev, ...ids])))),
    [],
  );
  const toggleTodo = useCallback(
    (id: string) => setNewsTodo((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id])),
    [],
  );

  const addReports = useCallback(
    (r: Report[]) => setReports((prev) => [...prev, ...r]),
    [],
  );
  const removeReport = useCallback(
    (id: string) => setReports((prev) => prev.filter((x) => x.id !== id)),
    [],
  );
  const clearReports = useCallback(() => setReports([]), []);
  const setCost = useCallback((key: string, value: number | null) => {
    setCostsState((prev) => {
      const next = { ...prev };
      if (value == null || !(value > 0)) delete next[key];
      else next[key] = value;
      return next;
    });
  }, []);
  const setCosts = useCallback(
    (c: Record<string, number>) => setCostsState((prev) => ({ ...prev, ...c })),
    [],
  );
  const updateSettings = useCallback(
    (patch: Partial<Settings>) => setSettings((prev) => ({ ...prev, ...patch })),
    [],
  );

  return (
    <Ctx.Provider
      value={{
        ready,
        account,
        bot,
        botId,
        syncStatus,
        logout,
        reports,
        costs,
        settings,
        addReports,
        removeReport,
        clearReports,
        setCost,
        setCosts,
        updateSettings,
        history,
        addHistory,
        removeHistory,
        unitSaved,
        saveUnit,
        removeUnit,
        newsRead,
        markRead,
        newsTodo,
        toggleTodo,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore вне StoreProvider");
  return s;
}
