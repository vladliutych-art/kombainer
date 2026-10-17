import { convert, taxFor, type ProductResult } from "./calc";
import type { Currency, Marketplace, Settings } from "./types";

/** Параметры площадки для расчёта одной штуки. */
export interface MpParams {
  commissionPct: number;
  logistics: number; // за одну доставку
  buyoutPct: number;
  storage: number; // на 1 шт
  adsPct: number;
}

export interface UnitInputs {
  name: string;
  price: number;
  cost: number;
  extra: number; // упаковка, маркировка и прочее на 1 шт
  wb: MpParams;
  ozon: MpParams;
}

export interface UnitResult {
  commission: number;
  logistics: number;
  storage: number;
  ads: number;
  cost: number;
  extra: number;
  tax: number;
  vat: number;
  profit: number;
  margin: number;
  roi: number | null;
}

export function unitCalc(i: UnitInputs, mp: Marketplace, s: Settings, price = i.price): UnitResult {
  const p = i[mp];
  const b = Math.min(1, Math.max(0.05, p.buyoutPct / 100));
  const commission = (price * p.commissionPct) / 100;
  // Каждый невыкуп — доставка туда и обратно за счёт продавца
  const logistics = p.logistics / b + p.logistics * (1 / b - 1);
  const ads = (price * p.adsPct) / 100;
  const mpCosts = commission + logistics + p.storage;
  const expenses = mpCosts + ads + i.cost + i.extra;
  const tax = taxFor(s, price, expenses);
  const vat = s.country === "BY" && s.ozonVatBy && mp === "ozon" ? mpCosts * 0.2 : 0;
  const profit = price - expenses - tax - vat;
  return {
    commission,
    logistics,
    storage: p.storage,
    ads,
    cost: i.cost,
    extra: i.extra,
    tax,
    vat,
    profit,
    margin: price > 0 ? profit / price : 0,
    roi: i.cost > 0 ? profit / i.cost : null,
  };
}

/** Цена, при которой выполняется цель: маржа (доля) или прибыль с 1 шт. Бинарный поиск. */
export function priceForTarget(
  i: UnitInputs,
  mp: Marketplace,
  s: Settings,
  target: { kind: "margin" | "profit"; value: number },
): number | null {
  const ok = (price: number) => {
    const r = unitCalc(i, mp, s, price);
    return target.kind === "margin" ? r.margin >= target.value : r.profit >= target.value;
  };
  let lo = 0;
  let hi = Math.max(1, i.price, i.cost * 3) * 50;
  if (!ok(hi)) return null;
  for (let k = 0; k < 60; k++) {
    const mid = (lo + hi) / 2;
    if (ok(mid)) hi = mid;
    else lo = mid;
  }
  return hi;
}

/** Готовые наборы по категориям: примерные значения, суммы в рублях. */
export interface CategoryPreset {
  id: string;
  name: string;
  wb: Omit<MpParams, "logistics" | "storage"> & { logisticsRub: number; storageRub: number };
  ozon: Omit<MpParams, "logistics" | "storage"> & { logisticsRub: number; storageRub: number };
}

export const CATEGORY_PRESETS: CategoryPreset[] = [
  {
    id: "clothes",
    name: "Одежда и обувь",
    wb: { commissionPct: 29, buyoutPct: 40, adsPct: 8, logisticsRub: 90, storageRub: 3 },
    ozon: { commissionPct: 24, buyoutPct: 60, adsPct: 8, logisticsRub: 100, storageRub: 3 },
  },
  {
    id: "electronics",
    name: "Электроника и аксессуары",
    wb: { commissionPct: 22, buyoutPct: 90, adsPct: 7, logisticsRub: 80, storageRub: 2 },
    ozon: { commissionPct: 18, buyoutPct: 92, adsPct: 7, logisticsRub: 90, storageRub: 2 },
  },
  {
    id: "home",
    name: "Дом и кухня",
    wb: { commissionPct: 25, buyoutPct: 92, adsPct: 8, logisticsRub: 100, storageRub: 4 },
    ozon: { commissionPct: 20, buyoutPct: 94, adsPct: 8, logisticsRub: 110, storageRub: 4 },
  },
  {
    id: "beauty",
    name: "Красота и здоровье",
    wb: { commissionPct: 27, buyoutPct: 90, adsPct: 10, logisticsRub: 70, storageRub: 2 },
    ozon: { commissionPct: 22, buyoutPct: 92, adsPct: 10, logisticsRub: 80, storageRub: 2 },
  },
  {
    id: "kids",
    name: "Детские товары",
    wb: { commissionPct: 24, buyoutPct: 80, adsPct: 8, logisticsRub: 90, storageRub: 3 },
    ozon: { commissionPct: 18, buyoutPct: 85, adsPct: 8, logisticsRub: 100, storageRub: 3 },
  },
  {
    id: "bulky",
    name: "Крупногабарит и мебель",
    wb: { commissionPct: 20, buyoutPct: 85, adsPct: 6, logisticsRub: 400, storageRub: 15 },
    ozon: { commissionPct: 15, buyoutPct: 90, adsPct: 6, logisticsRub: 450, storageRub: 15 },
  },
];

export function applyPreset(i: UnitInputs, preset: CategoryPreset, currency: Currency, bynPer100Rub: number): UnitInputs {
  const cv = (rub: number) => Math.round(convert(rub, "RUB", currency, bynPer100Rub) * 100) / 100;
  const mk = (p: CategoryPreset["wb"]): MpParams => ({
    commissionPct: p.commissionPct,
    buyoutPct: p.buyoutPct,
    adsPct: p.adsPct,
    logistics: cv(p.logisticsRub),
    storage: cv(p.storageRub),
  });
  return { ...i, wb: mk(preset.wb), ozon: mk(preset.ozon) };
}

/** Параметры площадки из реального товара в отчёте «Прибыли». */
export function paramsFromProduct(p: ProductResult): { price: number; cost: number; extra: number; params: MpParams } | null {
  if (p.netQty <= 0 || p.revenue <= 0) return null;
  const r2 = (n: number) => Math.round(n * 100) / 100;
  const deliveries = Math.max(1, p.sold + p.returned);
  return {
    price: r2(p.revenue / p.netQty),
    cost: p.costPrice ?? 0,
    extra: r2((p.fines + p.acceptance + p.other) / p.netQty),
    params: {
      commissionPct: r2((p.commission / p.revenue) * 100),
      logistics: r2(p.logistics / deliveries),
      buyoutPct: r2(p.buyoutRate * 100),
      storage: r2(p.storage / p.netQty),
      adsPct: r2((p.ads / p.revenue) * 100),
    },
  };
}

export function defaultInputs(currency: Currency, bynPer100Rub: number): UnitInputs {
  const base: UnitInputs = {
    name: "",
    price: currency === "BYN" ? 60 : 1700,
    cost: currency === "BYN" ? 20 : 560,
    extra: currency === "BYN" ? 0.5 : 15,
    wb: { commissionPct: 0, logistics: 0, buyoutPct: 0, storage: 0, adsPct: 0 },
    ozon: { commissionPct: 0, logistics: 0, buyoutPct: 0, storage: 0, adsPct: 0 },
  };
  return applyPreset(base, CATEGORY_PRESETS[2], currency, bynPer100Rub);
}

export interface SavedUnit {
  id: string;
  createdAt: string;
  currency: Currency;
  inputs: UnitInputs;
}
