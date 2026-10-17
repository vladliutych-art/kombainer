import * as XLSX from "xlsx";
import {
  emptyCosts,
  type Currency,
  type Marketplace,
  type MpCosts,
  type Report,
  type SkuRow,
} from "./types";

type Cell = string | number | null | undefined;

const norm = (v: Cell) =>
  String(v ?? "")
    .toLowerCase()
    .replace(/ё/g, "е")
    .replace(/\s+/g, " ")
    .trim();

/** "1 234,56" → 1234.56; пустое → 0 */
export function toNum(v: Cell): number {
  if (typeof v === "number") return Number.isFinite(v) ? v : 0;
  const s = String(v ?? "")
    .replace(/[\s ]/g, "")
    .replace(",", ".")
    .replace(/[^\d.-]/g, "");
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : 0;
}

function findCol(headers: string[], ...patterns: string[]): number {
  for (const p of patterns) {
    const exact = headers.indexOf(p);
    if (exact >= 0) return exact;
  }
  for (const p of patterns) {
    const i = headers.findIndex((h) => h.includes(p));
    if (i >= 0) return i;
  }
  return -1;
}

const WB_MARKERS = ["вайлдберриз реализовал", "к перечислению продавцу"];
const OZON_MARKERS = ["тип начисления", "за продажу или возврат"];

function detect(headers: string[]): Marketplace | null {
  if (WB_MARKERS.some((m) => headers.some((h) => h.includes(m)))) return "wb";
  if (OZON_MARKERS.some((m) => headers.some((h) => h.includes(m))))
    return "ozon";
  return null;
}

function findHeaderRow(rows: Cell[][]): number {
  for (let i = 0; i < Math.min(rows.length, 30); i++) {
    const hs = rows[i].map(norm);
    if (detect(hs)) return i;
  }
  return -1;
}

class Acc {
  private map = new Map<string, SkuRow>();
  unassigned: MpCosts = emptyCosts();

  row(sku: string, name: string): SkuRow {
    let r = this.map.get(sku);
    if (!r) {
      r = { sku, name, sold: 0, returned: 0, revenue: 0, ...emptyCosts() };
      this.map.set(sku, r);
    }
    if (!r.name && name) r.name = name;
    return r;
  }

  target(sku: string, name: string): MpCosts {
    return sku ? this.row(sku, name) : this.unassigned;
  }

  rows(): SkuRow[] {
    return [...this.map.values()];
  }
}

function parseWb(rows: Cell[][], h: string[], acc: Acc) {
  const c = {
    doc: findCol(h, "тип документа"),
    reason: findCol(h, "обоснование для оплаты"),
    sku: findCol(h, "артикул поставщика", "артикул продавца"),
    name: findCol(h, "название", "наименование"),
    qty: findCol(h, "кол-во", "количество"),
    retail: findCol(h, "вайлдберриз реализовал товар"),
    forPay: findCol(h, "к перечислению продавцу"),
    delivery: findCol(h, "услуги по доставке товара покупателю"),
    fines: findCol(h, "общая сумма штрафов", "штрафы"),
    storage: findCol(h, "хранение"),
    deductions: findCol(h, "удержания"),
    acceptance: findCol(h, "платная приемка", "операции на приемке"),
  };
  if (c.retail < 0 || c.forPay < 0)
    throw new Error(
      "Не нашли колонки «Вайлдберриз реализовал Товар» и «К перечислению Продавцу».",
    );

  const get = (r: Cell[], i: number) => (i >= 0 ? r[i] : undefined);
  for (const r of rows) {
    if (!r || r.every((v) => v == null || v === "")) continue;
    const sku = String(get(r, c.sku) ?? "").trim();
    const name = String(get(r, c.name) ?? "").trim();
    const reason = norm(get(r, c.reason));
    const doc = norm(get(r, c.doc));
    const retail = toNum(get(r, c.retail));
    const forPay = toNum(get(r, c.forPay));
    const qty = Math.abs(toNum(get(r, c.qty)));

    const isReturn = reason.includes("возврат") || doc.includes("возврат");
    const isSale = reason.includes("продажа") || doc.includes("продажа");
    if ((isSale || isReturn) && (retail !== 0 || forPay !== 0) && sku) {
      const row = acc.row(sku, name);
      const sign = isReturn ? -1 : 1;
      row.revenue += sign * retail;
      row.commission += sign * (retail - forPay);
      if (isReturn) row.returned += qty;
      else row.sold += qty;
    }

    const t = acc.target(sku, name);
    t.logistics += toNum(get(r, c.delivery));
    t.fines += toNum(get(r, c.fines));
    t.storage += toNum(get(r, c.storage));
    t.other += toNum(get(r, c.deductions));
    t.acceptance += toNum(get(r, c.acceptance));
  }
}

const OZON_LOGISTICS =
  /логистик|магистрал|последняя миля|сборка заказа|обработка отправления|обработка возврата|обработка отмен|обработка невыкуп/;

function parseOzon(rows: Cell[][], h: string[], acc: Acc) {
  const c = {
    type: findCol(h, "тип начисления"),
    sku: findCol(h, "артикул", "артикул продавца"),
    name: findCol(h, "название товара", "наименование товара", "название"),
    qty: findCol(h, "количество"),
    amount: findCol(h, "за продажу или возврат до вычета комиссий и услуг"),
    commission: findCol(h, "комиссия за продажу"),
    total: findCol(h, "итого"),
  };
  const logCols = h
    .map((name, i) => (OZON_LOGISTICS.test(name) ? i : -1))
    .filter((i) => i >= 0);
  if (c.type < 0 || c.total < 0)
    throw new Error("Не нашли колонки «Тип начисления» и «Итого».");

  for (const r of rows) {
    if (!r || r.every((v) => v == null || v === "")) continue;
    const type = norm(r[c.type]);
    if (!type) continue;
    const sku = c.sku >= 0 ? String(r[c.sku] ?? "").trim() : "";
    const name = c.name >= 0 ? String(r[c.name] ?? "").trim() : "";
    const amount = c.amount >= 0 ? toNum(r[c.amount]) : 0;

    if (amount !== 0 && sku) {
      const row = acc.row(sku, name);
      const qty = Math.abs(c.qty >= 0 ? toNum(r[c.qty]) : 1) || 1;
      row.revenue += amount;
      if (amount > 0) row.sold += qty;
      else row.returned += qty;
      // У Ozon расходы в отчёте со знаком минус
      row.commission += -(c.commission >= 0 ? toNum(r[c.commission]) : 0);
      row.logistics += -logCols.reduce((s, i) => s + toNum(r[i]), 0);
      continue;
    }

    const cost = -toNum(r[c.total]);
    const t = acc.target(sku, name);
    if (/хранен|размещен/.test(type)) t.storage += cost;
    else if (/продвиж|реклам|трафарет|клик|бонус|отзыв/.test(type))
      t.ads += cost;
    else if (/эквайринг/.test(type)) t.commission += cost;
    else if (/штраф|недовложен|нарушен/.test(type)) t.fines += cost;
    else if (/приемк|кросс-док|поставк/.test(type)) t.acceptance += cost;
    else if (OZON_LOGISTICS.test(type) || /доставк/.test(type))
      t.logistics += cost;
    else t.other += cost;
  }
}

export interface ParseOptions {
  fileName: string;
  currency: Currency;
  isDemo?: boolean;
}

export function parseWorkbook(wb: XLSX.WorkBook, opts: ParseOptions): Report {
  for (const sheetName of wb.SheetNames) {
    const rows = XLSX.utils.sheet_to_json<Cell[]>(wb.Sheets[sheetName], {
      header: 1,
      defval: null,
      raw: true,
    });
    const hi = findHeaderRow(rows);
    if (hi < 0) continue;
    const headers = rows[hi].map(norm);
    const mp = detect(headers)!;
    const acc = new Acc();
    const body = rows.slice(hi + 1);
    if (mp === "wb") parseWb(body, headers, acc);
    else parseOzon(body, headers, acc);
    const parsed = acc.rows();
    if (parsed.length === 0)
      throw new Error("В отчёте не нашлось ни одной продажи по товарам.");
    return {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      marketplace: mp,
      fileName: opts.fileName,
      uploadedAt: new Date().toISOString(),
      currency: opts.currency,
      rows: parsed,
      unassigned: acc.unassigned,
      isDemo: opts.isDemo,
    };
  }
  throw new Error(
    "Не похоже на отчёт о реализации WB или отчёт о начислениях Ozon. Скачайте детализированный отчёт из личного кабинета в формате Excel.",
  );
}

/** Excel или CSV. CSV читаем как текст UTF-8, иначе кириллица ломается. */
export async function readWorkbook(file: File): Promise<XLSX.WorkBook> {
  const isCsv = /\.csv$/i.test(file.name) || file.type === "text/csv";
  return isCsv
    ? XLSX.read((await file.text()).replace(/^﻿/, ""), { type: "string" })
    : XLSX.read(await file.arrayBuffer(), { type: "array" });
}

export async function parseFile(file: File, currency: Currency) {
  return parseWorkbook(await readWorkbook(file), { fileName: file.name, currency });
}
