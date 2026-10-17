import * as XLSX from "xlsx";
import { parseWorkbook } from "./parsers";
import { convert } from "./calc";
import type { Currency, Report } from "./types";

/** Простой генератор случайных чисел с зерном — демо всегда одинаковое. */
function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

const r2 = (n: number) => Math.round(n * 100) / 100;

interface DemoProduct {
  sku: string;
  name: string;
  price: number;
  cost: number;
  commissionPct: number;
  logistics: number;
  sales: number;
  returnRate: number;
}

// Wildberries, белорусский продавец: цены и выплаты в BYN
export const WB_DEMO: DemoProduct[] = [
  { sku: "HD-OVR-01", name: "Худи оверсайз хлопок", price: 89, cost: 31, commissionPct: 0.255, logistics: 4.6, sales: 64, returnRate: 0.18 },
  { sku: "LG-SPT-02", name: "Леггинсы спортивные", price: 52, cost: 16, commissionPct: 0.255, logistics: 3.9, sales: 120, returnRate: 0.12 },
  { sku: "PJ-SET-03", name: "Пижама женская сатин", price: 74, cost: 38, commissionPct: 0.255, logistics: 4.4, sales: 41, returnRate: 0.35 },
  { sku: "SK-WRM-04", name: "Носки тёплые, 5 пар", price: 24, cost: 9.5, commissionPct: 0.255, logistics: 3.6, sales: 210, returnRate: 0.03 },
  { sku: "CT-PUF-05", name: "Куртка демисезонная", price: 189, cost: 112, commissionPct: 0.255, logistics: 7.9, sales: 18, returnRate: 0.42 },
  { sku: "BG-TOT-06", name: "Сумка шопер холщовая", price: 29, cost: 8, commissionPct: 0.255, logistics: 3.7, sales: 95, returnRate: 0.05 },
];

// Ozon, цены в RUB
export const OZON_DEMO: DemoProduct[] = [
  { sku: "LMP-DESK-10", name: "Лампа настольная LED", price: 1890, cost: 720, commissionPct: 0.2, logistics: 145, sales: 58, returnRate: 0.06 },
  { sku: "ORG-KIT-11", name: "Органайзер для кухни", price: 690, cost: 210, commissionPct: 0.22, logistics: 95, sales: 140, returnRate: 0.04 },
  { sku: "MUG-TH-12", name: "Термокружка 450 мл", price: 990, cost: 520, commissionPct: 0.22, logistics: 110, sales: 77, returnRate: 0.08 },
  { sku: "CHR-CBL-13", name: "Кабель USB-C 2 м", price: 390, cost: 140, commissionPct: 0.25, logistics: 120, sales: 160, returnRate: 0.07 },
  { sku: "PLW-ORT-14", name: "Подушка ортопедическая", price: 2490, cost: 1150, commissionPct: 0.18, logistics: 260, sales: 33, returnRate: 0.15 },
];

/** Себестоимость для демо в валюте учёта (WB-демо в BYN, Ozon-демо в RUB). */
export function demoCosts(currency: Currency, bynPer100Rub: number): Record<string, number> {
  const cv = (n: number, from: Currency) =>
    Math.round(convert(n, from, currency, bynPer100Rub) * 100) / 100;
  return Object.fromEntries([
    ...WB_DEMO.map((p) => [`wb:${p.sku}`, cv(p.cost, "BYN")]),
    ...OZON_DEMO.map((p) => [`ozon:${p.sku}`, cv(p.cost, "RUB")]),
  ]);
}

export function buildWbDemoSheet(): XLSX.WorkBook {
  const rand = rng(42);
  const header = [
    "№", "Предмет", "Артикул поставщика", "Название", "Тип документа",
    "Обоснование для оплаты", "Дата продажи", "Кол-во", "Цена розничная",
    "Вайлдберриз реализовал Товар (Пр)", "К перечислению Продавцу за реализованный Товар",
    "Услуги по доставке товара покупателю", "Общая сумма штрафов", "Хранение",
    "Удержания", "Платная приемка",
  ];
  const rows: (string | number)[][] = [header];
  let n = 1;
  const push = (p: DemoProduct | null, doc: string, reason: string, vals: Partial<Record<string, number>>) => {
    rows.push([
      n++, p ? "Одежда" : "", p?.sku ?? "", p?.name ?? "", doc, reason, "2026-10-12",
      vals.qty ?? 0, p?.price ?? 0, vals.retail ?? 0, vals.forPay ?? 0,
      vals.delivery ?? 0, vals.fines ?? 0, vals.storage ?? 0, vals.deductions ?? 0, vals.acceptance ?? 0,
    ]);
  };

  for (const p of WB_DEMO) {
    const returns = Math.round(p.sales * p.returnRate);
    const discount = 0.9 + rand() * 0.08;
    const retail = r2(p.price * discount);
    for (let i = 0; i < p.sales; i++) {
      push(p, "Продажа", "Продажа", { qty: 1, retail, forPay: r2(retail * (1 - p.commissionPct)) });
      push(p, "", "Логистика", { delivery: r2(p.logistics * (0.9 + rand() * 0.2)) });
    }
    for (let i = 0; i < returns; i++) {
      push(p, "Возврат", "Возврат", { qty: 1, retail, forPay: r2(retail * (1 - p.commissionPct)) });
      push(p, "", "Логистика", { delivery: r2(p.logistics * 1.1) });
    }
    push(p, "", "Хранение", { storage: r2(p.sales * 0.18) });
  }
  push(WB_DEMO[4], "", "Штраф", { fines: 85 });
  push(null, "", "Удержание", { deductions: 140 });
  push(null, "", "Платная приемка", { acceptance: 36 });

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), "Отчёт");
  return wb;
}

export function buildOzonDemoSheet(): XLSX.WorkBook {
  const rand = rng(7);
  const header = [
    "Дата начисления", "Тип начисления", "Номер отправления", "Артикул", "SKU",
    "Название товара", "Количество",
    "За продажу или возврат до вычета комиссий и услуг", "Ставка комиссии",
    "Комиссия за продажу", "Сборка заказа", "Магистраль", "Последняя миля",
    "Обратная магистраль", "Обработка возврата", "Итого",
  ];
  const rows: (string | number)[][] = [header];
  for (const p of OZON_DEMO) {
    const returns = Math.round(p.sales * p.returnRate);
    for (let i = 0; i < p.sales; i++) {
      const amount = r2(p.price * (0.92 + rand() * 0.06));
      const comm = r2(amount * p.commissionPct);
      const log = r2(p.logistics * (0.9 + rand() * 0.2));
      const parts = [r2(log * 0.15), r2(log * 0.45), r2(log * 0.4)];
      rows.push(["2026-10-12", "Доставка покупателю", `0${i}-${p.sku}`, p.sku, 100000 + i, p.name, 1,
        amount, `${p.commissionPct * 100}%`, -comm, -parts[0], -parts[1], -parts[2], 0, 0,
        r2(amount - comm - parts[0] - parts[1] - parts[2])]);
    }
    for (let i = 0; i < returns; i++) {
      const amount = r2(p.price * 0.95);
      const comm = r2(amount * p.commissionPct);
      rows.push(["2026-10-13", "Получение возврата, отмены, невыкупа от покупателя", `R${i}-${p.sku}`, p.sku, 200000 + i, p.name, 1,
        -amount, `${p.commissionPct * 100}%`, comm, 0, 0, 0, -r2(p.logistics * 0.5), -25,
        r2(-amount + comm - p.logistics * 0.5 - 25)]);
    }
  }
  const service = (type: string, total: number, sku = "") =>
    rows.push(["2026-10-14", type, "", sku, "", "", "", 0, "", 0, 0, 0, 0, 0, 0, total]);
  service("Оплата эквайринга", -2140);
  service("Услуга размещения товаров на складе", -3870);
  service("Оплата за клик", -6200, "PLW-ORT-14");
  service("Трафареты", -4100);
  service("Кросс-докинг", -1500);

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), "Начисления");
  return wb;
}

export function buildDemoReports(): Report[] {
  return [
    parseWorkbook(buildWbDemoSheet(), { fileName: "Демо: отчёт WB (BYN).xlsx", currency: "BYN", isDemo: true }),
    parseWorkbook(buildOzonDemoSheet(), { fileName: "Демо: начисления Ozon (RUB).xlsx", currency: "RUB", isDemo: true }),
  ];
}

export function downloadDemo(kind: "wb" | "ozon") {
  const wb = kind === "wb" ? buildWbDemoSheet() : buildOzonDemoSheet();
  XLSX.writeFile(wb, kind === "wb" ? "primer-otchet-wb.xlsx" : "primer-nachisleniya-ozon.xlsx");
}
