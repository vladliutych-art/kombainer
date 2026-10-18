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
/** «Отчёт о реализации» Ozon: в нём нет комиссий и услуг — подсказываем, какой отчёт нужен */
const OZON_REALIZATION = "реализовано на сумму";

function detect(headers: string[]): Marketplace | null {
  if (WB_MARKERS.some((m) => headers.some((h) => h.includes(m)))) return "wb";
  if (OZON_MARKERS.some((m) => headers.some((h) => h.includes(m))))
    return "ozon";
  return null;
}

function findHeaderRow(rows: Cell[][]): number {
  for (let i = 0; i < Math.min(rows.length, 30); i++) {
    const hs = (rows[i] ?? []).map(norm);
    if (detect(hs)) return i;
    if (hs.some((h) => h.includes(OZON_REALIZATION)))
      throw new Error(
        "Это «Отчёт о реализации» Ozon — в нём нет комиссий, логистики и других удержаний. Скачайте «Начисления»: Финансы → Начисления → Скачать.",
      );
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

/** Обоснования, которые означают продажу или возврат самого товара */
const WB_SALE = /^(продажа|корректная продажа|коррекция продаж|сторно возврат)/;
const WB_RETURN = /^(возврат|корректный возврат|коррекция возврат|сторно продаж)/;

function parseWb(rows: Cell[][], h: string[], acc: Acc) {
  const c = {
    doc: findCol(h, "тип документа"),
    reason: findCol(h, "обоснование для оплаты"),
    sku: findCol(h, "артикул поставщика", "артикул продавца"),
    name: findCol(h, "название", "наименование"),
    qty: findCol(h, "кол-во", "количество"),
    retail: findCol(h, "вайлдберриз реализовал товар (пр)", "вайлдберриз реализовал товар"),
    forPay: findCol(h, "к перечислению продавцу за реализованный товар", "к перечислению продавцу"),
    delivery: findCol(h, "услуги по доставке товара покупателю"),
    rebill: findCol(h, "возмещение издержек по перевозке/по складским операциям с товаром", "возмещение издержек по перевозке"),
    fines: findCol(h, "общая сумма штрафов", "штрафы"),
    storage: findCol(h, "хранение"),
    deductions: findCol(h, "удержания"),
    acceptance: findCol(h, "операции на приемке", "платная приемка"),
    rewardFix: findCol(h, "корректировка вознаграждения вайлдберриз (вв)", "корректировка вознаграждения вайлдберриз"),
    loyaltyCost: findCol(h, "стоимость участия в программе лояльности"),
    loyaltyPoints: findCol(h, "сумма баллов, удержанных по программе лояльности", "сумма удержанная за начисленные баллы программы лояльности"),
    loyaltyComp: findCol(h, "компенсация скидки по программе лояльности"),
  };
  if (c.retail < 0 || c.forPay < 0)
    throw new Error(
      "Не нашли колонки «Вайлдберриз реализовал Товар (Пр)» и «К перечислению Продавцу». Скачайте «Детализацию» еженедельного отчёта.",
    );

  const get = (r: Cell[], i: number) => (i >= 0 ? r[i] : undefined);
  const num = (r: Cell[], i: number) => toNum(get(r, i));
  for (const r of rows) {
    if (!r || r.every((v) => v == null || v === "")) continue;
    const sku = String(get(r, c.sku) ?? "").trim();
    const name = String(get(r, c.name) ?? "").trim();
    const reason = norm(get(r, c.reason));
    const doc = norm(get(r, c.doc));
    const retail = num(r, c.retail);
    const forPay = num(r, c.forPay);
    const qty = Math.abs(num(r, c.qty));

    // Суммы в строках возврата положительные — вычитаем их по типу документа
    const sign = doc.startsWith("возврат")
      ? -1
      : doc.startsWith("продажа")
        ? 1
        : c.doc < 0 && WB_RETURN.test(reason)
          ? -1
          : c.doc < 0 && WB_SALE.test(reason)
            ? 1
            : 0;
    const isGoods = reason ? WB_SALE.test(reason) || WB_RETURN.test(reason) : sign !== 0;
    const t = acc.target(sku, name);

    if ((retail !== 0 || forPay !== 0) && sign !== 0) {
      if (isGoods && sku) {
        const row = acc.row(sku, name);
        row.revenue += sign * retail;
        row.commission += sign * (retail - forPay);
        if (sign < 0) row.returned += qty;
        else row.sold += qty;
      } else {
        // Компенсации ущерба, платная доставка и прочие выплаты по документу: доход уменьшает прочие расходы
        t.other -= sign * forPay;
      }
    }

    t.logistics += num(r, c.delivery) + num(r, c.rebill);
    t.fines += num(r, c.fines);
    t.storage += num(r, c.storage);
    t.other += num(r, c.deductions);
    t.acceptance += num(r, c.acceptance);
    t.commission += num(r, c.rewardFix);
    t.ads += num(r, c.loyaltyCost) + num(r, c.loyaltyPoints) - num(r, c.loyaltyComp);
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

    classifyOzonCost(type, acc.target(sku, name), -toNum(r[c.total]));
  }
}

/** Раскладывает расход Ozon по статьям по названию начисления. */
function classifyOzonCost(type: string, t: MpCosts, cost: number) {
  if (/хранен|размещен/.test(type)) t.storage += cost;
  else if (/продвиж|реклам|трафарет|клик|бонус|отзыв|premium|подписк/.test(type)) t.ads += cost;
  else if (/эквайринг/.test(type)) t.commission += cost;
  else if (/штраф|недовложен|нарушен|ошибок/.test(type)) t.fines += cost;
  else if (/приемк|кросс-док|поставк/.test(type)) t.acceptance += cost;
  else if (OZON_LOGISTICS.test(type) || /доставк/.test(type)) t.logistics += cost;
  else t.other += cost;
}

/** Ozon «Начисления» с 2025 года: колонки «Группа услуг», «Тип начисления», «Сумма итого, руб.» */
function parseOzonV2(rows: Cell[][], h: string[], acc: Acc) {
  const c = {
    group: findCol(h, "группа услуг"),
    type: findCol(h, "тип начисления"),
    sku: findCol(h, "артикул"),
    name: findCol(h, "название товара", "название товара или услуги", "название"),
    qty: findCol(h, "количество"),
    total: findCol(h, "сумма итого, руб.", "сумма итого, руб", "сумма итого"),
  };
  if (c.type < 0 || c.total < 0)
    throw new Error("Не нашли колонки «Тип начисления» и «Сумма итого». Скачайте «Начисления» из раздела «Финансы».");

  for (const r of rows) {
    if (!r || r.every((v) => v == null || v === "")) continue;
    const type = norm(r[c.type]);
    if (!type) continue;
    const group = c.group >= 0 ? norm(r[c.group]) : "";
    const sku = c.sku >= 0 ? String(r[c.sku] ?? "").trim() : "";
    const name = c.name >= 0 ? String(r[c.name] ?? "").trim() : "";
    const sum = toNum(r[c.total]);
    if (sum === 0) continue;
    const qty = Math.abs(c.qty >= 0 ? toNum(r[c.qty]) : 0) || 1;
    // Расходы в отчёте со знаком минус, доходы — с плюсом
    const cost = -sum;
    const t = acc.target(sku, name);

    if (/^продаж|^возврат/.test(group)) {
      if (!sku) {
        t.other += cost;
        continue;
      }
      const row = acc.row(sku, name);
      row.revenue += sum;
      // Штуки считаем только по самой выручке, а не по баллам и доплатам
      if (/^выручка|^возврат выручки|^за продажу или возврат/.test(type)) {
        if (sum > 0) row.sold += qty;
        else row.returned += qty;
      }
    } else if (/^вознаграждение/.test(group)) t.commission += cost;
    else if (/^услуги доставки/.test(group)) t.logistics += cost;
    else if (/^услуги (агентов|партнер)/.test(group)) {
      if (/эквайринг/.test(type)) t.commission += cost;
      else if (/размещен|хранен/.test(type)) t.storage += cost;
      else t.logistics += cost;
    } else if (/^услуги fbo/.test(group)) {
      if (/размещен|хранен/.test(type)) t.storage += cost;
      else t.acceptance += cost;
    } else if (/^продвижение|реклам/.test(group)) t.ads += cost;
    else if (/^другие услуги/.test(group)) {
      if (/штраф|ошиб|нарушен|недовложен/.test(type)) t.fines += cost;
      else t.other += cost;
    } else if (/^компенсац|^прочие начисления/.test(group)) t.other += cost;
    // Группа не указана или новая — разбираем по типу начисления
    else classifyOzonCost(type, t, cost);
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
    else if (headers.includes("группа услуг") || headers.includes("id начисления") || !headers.some((x) => x.includes("за продажу или возврат")))
      parseOzonV2(body, headers, acc);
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

/** Excel или CSV. CSV читаем как текст UTF-8, иначе кириллица ломается. ZIP (так WB отдаёт детализацию) — распаковываем. */
export async function readWorkbook(file: File): Promise<XLSX.WorkBook> {
  if (/\.zip$/i.test(file.name) || file.type === "application/zip" || file.type === "application/x-zip-compressed") {
    const { default: JSZip } = await import("jszip");
    const zip = await JSZip.loadAsync(await file.arrayBuffer());
    const entry = Object.values(zip.files).find((f) => !f.dir && /\.(xlsx|xls|csv)$/i.test(f.name) && !f.name.startsWith("__MACOSX"));
    if (!entry) throw new Error("В архиве нет файла Excel или CSV.");
    return /\.csv$/i.test(entry.name)
      ? XLSX.read((await entry.async("string")).replace(/^\uFEFF/, ""), { type: "string" })
      : XLSX.read(await entry.async("arraybuffer"), { type: "array" });
  }
  const isCsv = /\.csv$/i.test(file.name) || file.type === "text/csv";
  return isCsv
    ? XLSX.read((await file.text()).replace(/^﻿/, ""), { type: "string" })
    : XLSX.read(await file.arrayBuffer(), { type: "array" });
}

export async function parseFile(file: File, currency: Currency) {
  return parseWorkbook(await readWorkbook(file), { fileName: file.name, currency });
}
