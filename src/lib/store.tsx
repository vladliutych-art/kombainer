"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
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
  aiAccessCode: "",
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

interface Store {
  ready: boolean;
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

  useEffect(() => {
    setNewsRead(loadArray<string>(KEYS.newsRead));
    setNewsTodo(loadArray<string>(KEYS.newsTodo));
    setHistory(loadArray<HistoryItem>(KEYS.history));
    setUnitSaved(loadArray<SavedUnit>(KEYS.unitSaved));
    setReports(loadArray<Report>(KEYS.reports));
    setCostsState(load(KEYS.costs, {}));
    setSettings(load(KEYS.settings, DEFAULT_SETTINGS));
    setReady(true);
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
