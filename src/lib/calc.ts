import {
  COST_LABELS,
  emptyCosts,
  type Currency,
  type Marketplace,
  type MpCosts,
  type Report,
  type Settings,
} from "./types";

const COST_KEYS = Object.keys(COST_LABELS) as (keyof MpCosts)[];

export function convert(
  amount: number,
  from: Currency,
  to: Currency,
  bynPer100Rub: number,
) {
  if (from === to) return amount;
  const rate = bynPer100Rub > 0 ? bynPer100Rub : 1;
  return from === "RUB" ? (amount * rate) / 100 : (amount * 100) / rate;
}

export interface ProductResult extends MpCosts {
  key: string;
  marketplace: Marketplace;
  sku: string;
  name: string;
  sold: number;
  returned: number;
  netQty: number;
  revenue: number;
  mpTotal: number;
  /** Сколько пришло от маркетплейса после всех удержаний. */
  toAccount: number;
  costPrice: number | null;
  costTotal: number;
  tax: number;
  vat: number;
  profit: number;
  margin: number;
  roi: number | null;
  profitPerUnit: number;
  buyoutRate: number;
}

export interface Summary extends MpCosts {
  revenue: number;
  mpTotal: number;
  toAccount: number;
  costTotal: number;
  tax: number;
  vat: number;
  profit: number;
  margin: number;
  sold: number;
  returned: number;
  missingCost: number;
  lossMaking: number;
}

export const productKey = (mp: Marketplace, sku: string) => `${mp}:${sku}`;

export function taxFor(
  s: Settings,
  revenue: number,
  expenses: number,
): number {
  switch (s.taxMode) {
    case "usn6":
      return Math.max(0, revenue) * 0.06;
    case "usn15":
      return Math.max(0, revenue - expenses) * 0.15;
    case "custom":
      return Math.max(0, revenue) * (s.customTaxPct / 100);
    default:
      return 0;
  }
}

export function calculate(
  reports: Report[],
  costs: Record<string, number>,
  s: Settings,
): { products: ProductResult[]; summary: Summary } {
  const map = new Map<string, ProductResult>();

  for (const rep of reports) {
    const cv = (n: number) => convert(n, rep.currency, s.currency, s.bynPer100Rub);
    const totalRevenue = rep.rows.reduce((a, r) => a + Math.max(0, r.revenue), 0);

    for (const r of rep.rows) {
      const key = productKey(rep.marketplace, r.sku);
      let p = map.get(key);
      if (!p) {
        p = {
          key,
          marketplace: rep.marketplace,
          sku: r.sku,
          name: r.name,
          sold: 0,
          returned: 0,
          netQty: 0,
          revenue: 0,
          ...emptyCosts(),
          mpTotal: 0,
          toAccount: 0,
          costPrice: null,
          costTotal: 0,
          tax: 0,
          vat: 0,
          profit: 0,
          margin: 0,
          roi: null,
          profitPerUnit: 0,
          buyoutRate: 0,
        };
        map.set(key, p);
      }
      p.sold += r.sold;
      p.returned += r.returned;
      p.revenue += cv(r.revenue);
      // Расходы без товара делим пропорционально выручке
      const share = totalRevenue > 0 ? Math.max(0, r.revenue) / totalRevenue : 0;
      for (const k of COST_KEYS) p[k] += cv(r[k] + rep.unassigned[k] * share);
    }
  }

  const products = [...map.values()].map((p) => {
    p.netQty = p.sold - p.returned;
    p.mpTotal = COST_KEYS.reduce((a, k) => a + p[k], 0);
    p.toAccount = p.revenue - p.mpTotal;
    const cp = costs[p.key];
    p.costPrice = cp != null && cp > 0 ? cp : null;
    p.costTotal = (p.costPrice ?? 0) * Math.max(0, p.netQty);
    p.tax = taxFor(s, p.revenue, p.mpTotal + p.costTotal);
    p.vat =
      s.country === "BY" && s.ozonVatBy && p.marketplace === "ozon"
        ? Math.max(0, p.mpTotal - p.ads) * 0.2
        : 0;
    p.profit = p.toAccount - p.costTotal - p.tax - p.vat;
    p.margin = p.revenue > 0 ? p.profit / p.revenue : 0;
    p.roi = p.costTotal > 0 ? p.profit / p.costTotal : null;
    p.profitPerUnit = p.netQty > 0 ? p.profit / p.netQty : 0;
    p.buyoutRate = p.sold > 0 ? p.netQty / p.sold : 0;
    return p;
  });

  products.sort((a, b) => a.profit - b.profit);

  const summary: Summary = {
    revenue: 0,
    mpTotal: 0,
    toAccount: 0,
    costTotal: 0,
    tax: 0,
    vat: 0,
    profit: 0,
    margin: 0,
    sold: 0,
    returned: 0,
    missingCost: 0,
    lossMaking: 0,
    ...emptyCosts(),
  };
  for (const p of products) {
    summary.revenue += p.revenue;
    summary.mpTotal += p.mpTotal;
    summary.toAccount += p.toAccount;
    summary.costTotal += p.costTotal;
    summary.tax += p.tax;
    summary.vat += p.vat;
    summary.profit += p.profit;
    summary.sold += p.sold;
    summary.returned += p.returned;
    for (const k of COST_KEYS) summary[k] += p[k];
    if (p.costPrice == null) summary.missingCost++;
    if (p.profit < 0) summary.lossMaking++;
  }
  summary.margin = summary.revenue > 0 ? summary.profit / summary.revenue : 0;

  return { products, summary };
}

/** Как изменение комиссии на deltaPp п.п. повлияет на прибыль товаров площадки. */
export function commissionImpact(
  products: ProductResult[],
  marketplace: Marketplace,
  deltaPp: number,
  s: Settings,
) {
  const vatK = s.country === "BY" && s.ozonVatBy && marketplace === "ozon" ? 1.2 : 1;
  const rows = products
    .filter((p) => p.marketplace === marketplace)
    .map((p) => {
      const extra = (Math.max(0, p.revenue) * deltaPp) / 100 * vatK;
      const newProfit = p.profit - extra;
      return { p, extra, newProfit, flipsToLoss: p.profit >= 0 && newProfit < 0 };
    })
    .sort((a, b) => a.newProfit - b.newProfit);
  const extra = rows.reduce((a, r) => a + r.extra, 0);
  const before = rows.reduce((a, r) => a + r.p.profit, 0);
  return { rows, extra, before, after: before - extra, flips: rows.filter((r) => r.flipsToLoss) };
}

/** Сколько будут стоить штрафы finePct% от цены на sharePct% заказов площадки. */
export function fineImpact(products: ProductResult[], marketplace: Marketplace, finePct: number, sharePct: number) {
  const revenue = products.filter((p) => p.marketplace === marketplace).reduce((a, p) => a + Math.max(0, p.revenue), 0);
  const before = products.filter((p) => p.marketplace === marketplace).reduce((a, p) => a + p.profit, 0);
  const extra = (revenue * (sharePct / 100) * finePct) / 100;
  return { revenue, extra, before, after: before - extra, hasData: revenue > 0 };
}

export function money(n: number, c: Currency, digits = 0) {
  return (
    n.toLocaleString("ru-RU", {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }) + (c === "BYN" ? " BYN" : " ₽")
  );
}

export const pct = (n: number) =>
  (n * 100).toLocaleString("ru-RU", { maximumFractionDigits: 1 }) + "%";
