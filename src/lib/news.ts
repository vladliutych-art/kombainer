import { CHANGES, type PlatformChange } from "@/data/changes";
import { commissionImpact, fineImpact, type ProductResult } from "./calc";
import type { Country, Marketplace, Report, Settings } from "./types";

/** Касается ли изменение продавца: его страна и площадки из загруженных отчётов. */
export function isRelevant(c: PlatformChange, country: Country, reports: Report[]) {
  if (c.countries && !c.countries.includes(country)) return false;
  const mps = new Set<Marketplace>(reports.map((r) => r.marketplace));
  const changeMps = c.tags.filter((t): t is Marketplace => t === "wb" || t === "ozon");
  if (mps.size && changeMps.length && !changeMps.some((m) => mps.has(m))) return false;
  return true;
}

export function relevantChanges(s: Settings, reports: Report[]) {
  return CHANGES.filter((c) => isRelevant(c, s.country, reports));
}

/** Сколько изменение стоит продавцу по его отчёту (положительное — расход). null — нет данных. */
export function impactCost(c: PlatformChange, products: ProductResult[], s: Settings): number | null {
  const i = c.impact;
  if (!i) return null;
  if (i.kind === "commission") {
    const r = commissionImpact(products, i.marketplace, i.deltaPp, s);
    return r.rows.length ? r.extra : null;
  }
  const r = fineImpact(products, i.marketplace, i.finePct, i.sharePct);
  return r.hasData ? r.extra : null;
}
