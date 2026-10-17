import * as XLSX from "xlsx";
import type { ProductResult, Summary } from "./calc";
import { toNum } from "./parsers";
import { MP_LABELS, type Currency } from "./types";

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Выгрузка расчёта в Excel: лист «Итоги» и лист «Товары». */
export function exportProfitXlsx(products: ProductResult[], s: Summary, currency: Currency) {
  const c = currency === "BYN" ? "BYN" : "RUB";
  const totals = [
    ["Показатель", `Сумма, ${c}`],
    ["Продажи (минус возвраты)", r2(s.revenue)],
    ["Комиссия", r2(s.commission)],
    ["Логистика", r2(s.logistics)],
    ["Хранение", r2(s.storage)],
    ["Штрафы", r2(s.fines)],
    ["Приёмка", r2(s.acceptance)],
    ["Реклама", r2(s.ads)],
    ["Прочие удержания", r2(s.other)],
    ["Себестоимость", r2(s.costTotal)],
    ["Налоги (включая НДС по Ozon)", r2(s.tax + s.vat)],
    ["Чистая прибыль", r2(s.profit)],
    ["Маржа, %", r2(s.margin * 100)],
  ];
  const rows = products.map((p) => ({
    "Площадка": MP_LABELS[p.marketplace],
    "Артикул": p.sku,
    "Товар": p.name,
    "Продано, шт": p.sold,
    "Возвраты, шт": p.returned,
    "Выкуп, %": r2(p.buyoutRate * 100),
    [`Продажи, ${c}`]: r2(p.revenue),
    [`Комиссия, ${c}`]: r2(p.commission),
    [`Логистика, ${c}`]: r2(p.logistics),
    [`Хранение, ${c}`]: r2(p.storage),
    [`Штрафы, ${c}`]: r2(p.fines),
    [`Реклама, ${c}`]: r2(p.ads),
    [`Прочее, ${c}`]: r2(p.acceptance + p.other),
    [`Себестоимость за шт, ${c}`]: p.costPrice ?? "",
    [`Себестоимость всего, ${c}`]: r2(p.costTotal),
    [`Налоги, ${c}`]: r2(p.tax + p.vat),
    [`Прибыль, ${c}`]: r2(p.profit),
    "Маржа, %": r2(p.margin * 100),
    [`Прибыль на 1 шт, ${c}`]: r2(p.profitPerUnit),
  }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(totals), "Итоги");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), "Товары");
  XLSX.writeFile(wb, `kombainer-pribyl-${new Date().toISOString().slice(0, 10)}.xlsx`);
}

/** Шаблон для заполнения себестоимости: артикулы уже вписаны. */
export function downloadCostTemplate(products: ProductResult[]) {
  const seen = new Set<string>();
  const rows = products
    .filter((p) => !seen.has(p.sku) && seen.add(p.sku))
    .map((p) => ({ "Артикул": p.sku, "Товар": p.name, "Себестоимость": p.costPrice ?? "" }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), "Себестоимость");
  XLSX.writeFile(wb, "kombainer-sebestoimost.xlsx");
}

/**
 * Разбирает строки «артикул — цена» (из Excel, через Tab, ; или пробел).
 * В строке берём первую ячейку как артикул и последнее число как себестоимость.
 */
export function parseCostRows(rows: unknown[][]): Map<string, number> {
  const out = new Map<string, number>();
  for (const row of rows) {
    const cells = row.map((v) => String(v ?? "").trim()).filter(Boolean);
    if (cells.length < 2) continue;
    const sku = cells[0];
    const last = cells[cells.length - 1];
    // Последняя ячейка должна быть числом, иначе себестоимость не указана
    if (!/^[\d\s ]+([.,]\d+)?$/.test(last)) continue;
    const value = toNum(last);
    if (sku && value > 0) out.set(sku.toLowerCase(), value);
  }
  return out;
}

export function parseCostText(text: string) {
  const rows = text
    .split(/\r?\n/)
    .map((l) => (l.includes("\t") ? l.split("\t") : l.includes(";") ? l.split(";") : l.trim().split(/\s+/)));
  return parseCostRows(rows);
}

export async function parseCostFile(file: File) {
  const wb = XLSX.read(await file.arrayBuffer(), { type: "array" });
  const rows = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: "" });
  return parseCostRows(rows);
}

/** Сопоставляет артикулы с товарами (без учёта регистра, на обеих площадках). */
export function matchCosts(map: Map<string, number>, products: ProductResult[]) {
  const result: Record<string, number> = {};
  for (const p of products) {
    const v = map.get(p.sku.toLowerCase());
    if (v != null) result[p.key] = v;
  }
  return result;
}
