import { COST_LABELS, type MpCosts, type Settings } from "./types";
import type { ProductResult, Summary } from "./calc";

const COST_KEYS = Object.keys(COST_LABELS) as (keyof MpCosts)[];

/**
 * Цена за штуку, при которой товар выходит в ноль (или даёт targetMargin),
 * если расходы останутся такими же, как в отчёте.
 * Комиссия и реклама считаются процентом от цены, остальное — фиксированно за штуку.
 */
export function priceFor(p: ProductResult, s: Settings, targetMargin = 0): number | null {
  if (p.netQty <= 0 || p.revenue <= 0) return null;
  const c = p.commission / p.revenue; // доля комиссии
  const a = p.ads / p.revenue; // доля рекламы
  const fixedMp = (p.logistics + p.storage + p.fines + p.acceptance + p.other) / p.netQty;
  const cost = p.costPrice ?? 0;
  const vat = s.country === "BY" && s.ozonVatBy && p.marketplace === "ozon" ? 0.2 : 0;
  const t =
    s.taxMode === "usn6" ? 0.06 : s.taxMode === "custom" ? s.customTaxPct / 100 : 0;
  // P·(1 − c − a − t − vat·c − m) = fixedMp + cost + vat·fixedMp
  let k = 1 - c - a - t - vat * c - targetMargin;
  // УСН 15% с прибыли не меняет точку безубыточности, но уменьшает маржу
  if (s.taxMode === "usn15" && targetMargin > 0) k = 1 - c - a - vat * c - targetMargin / 0.85;
  if (k <= 0.05) return null;
  return (fixedMp + cost + vat * fixedMp) / k;
}

export interface Advice {
  tone: "bad" | "warn" | "info";
  text: string;
}

/** Конкретные советы по товару простыми словами. */
export function adviceFor(p: ProductResult, s: Settings, fmt: (n: number) => string): Advice[] {
  const out: Advice[] = [];
  const avgPrice = p.netQty > 0 ? p.revenue / p.netQty : 0;
  if (p.costPrice == null)
    out.push({ tone: "warn", text: "Укажите себестоимость — без неё прибыль завышена." });

  if (p.profit < 0) {
    const be = priceFor(p, s);
    const good = priceFor(p, s, 0.15);
    if (be && avgPrice)
      out.push({
        tone: "bad",
        text: `Сейчас средняя цена ${fmt(avgPrice)}. Чтобы не терять деньги, нужно минимум ${fmt(Math.ceil(be))}${
          good ? `, а для маржи 15% — ${fmt(Math.ceil(good))}` : ""
        }.`,
      });
    else if (!be) out.push({ tone: "bad", text: "Даже повышение цены не спасёт: комиссия и реклама съедают почти всю цену. Рассмотрите вывод товара." });
  }

  if (p.sold >= 5 && p.buyoutRate < 0.75)
    out.push({
      tone: "warn",
      text: `Низкий выкуп ${Math.round(p.buyoutRate * 100)}%: каждый возврат — это логистика туда и обратно. Проверьте размерную сетку, фото и описание.`,
    });
  if (p.revenue > 0 && p.ads / p.revenue > 0.15)
    out.push({ tone: "warn", text: `Реклама забирает ${Math.round((p.ads / p.revenue) * 100)}% выручки — снизьте ставки или отключите неэффективные кампании.` });
  if (p.revenue > 0 && p.logistics / p.revenue > 0.25)
    out.push({ tone: "warn", text: `Логистика — ${Math.round((p.logistics / p.revenue) * 100)}% выручки. Проверьте габариты упаковки и склады отгрузки.` });
  if (p.fines > 0)
    out.push({ tone: "info", text: `Штрафы: ${fmt(p.fines)}. Посмотрите их причины в кабинете площадки.` });
  return out;
}

/** Главный вывод по всему отчёту — одна-две фразы. */
export function headline(sum: Summary, products: ProductResult[], fmt: (n: number) => string) {
  const losers = products.filter((p) => p.profit < 0);
  const lost = losers.reduce((a, p) => a + p.profit, 0);
  // Главный расход площадки (себестоимость — ожидаемый расход, её не считаем «причиной»)
  const costs: [string, number][] = COST_KEYS.map((k) => [COST_LABELS[k], sum[k]] as [string, number]);
  const [mainLabel, mainValue] = [...costs].sort((a, b) => b[1] - a[1])[0];
  const share = sum.revenue > 0 ? Math.round((mainValue / sum.revenue) * 100) : 0;
  const mpShare = sum.revenue > 0 ? Math.round((sum.mpTotal / sum.revenue) * 100) : 0;

  const result =
    sum.profit >= 0
      ? `За период вы заработали ${fmt(sum.profit)} чистыми — это ${Math.round(sum.margin * 100)} коп. с каждого рубля продаж.`
      : `За период вы потеряли ${fmt(-sum.profit)}: расходы больше, чем выручка.`;
  const problem = losers.length
    ? `${losers.length} ${plural(losers.length, "товар работает", "товара работают", "товаров работают")} в минус и ${plural(losers.length, "съедает", "съедают", "съедают")} ${fmt(-lost)}.`
    : "Убыточных товаров нет.";
  const cause = `Площадки удержали ${mpShare}% выручки, больше всего — ${mainLabel.toLowerCase()} (${share}%).`;
  return { result, problem, cause, good: sum.profit >= 0 && losers.length === 0 };
}

export function plural(n: number, one: string, few: string, many: string) {
  const n10 = n % 10, n100 = n % 100;
  if (n10 === 1 && n100 !== 11) return one;
  if (n10 >= 2 && n10 <= 4 && (n100 < 12 || n100 > 14)) return few;
  return many;
}
