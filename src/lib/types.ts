export type Marketplace = "wb" | "ozon";
export type Currency = "RUB" | "BYN";
export type Country = "BY" | "RU";
export type TaxMode = "usn6" | "usn15" | "custom" | "none";

/** Расходы маркетплейса, все суммы положительные (это траты продавца). */
export interface MpCosts {
  commission: number;
  logistics: number;
  storage: number;
  fines: number;
  acceptance: number;
  ads: number;
  other: number;
}

/** Итоги по одному товару внутри одного отчёта. */
export interface SkuRow extends MpCosts {
  sku: string;
  name: string;
  sold: number;
  returned: number;
  /** Сумма продаж по цене для покупателя (минус возвраты). */
  revenue: number;
}

export interface Report {
  id: string;
  marketplace: Marketplace;
  fileName: string;
  uploadedAt: string;
  currency: Currency;
  rows: SkuRow[];
  /** Расходы без привязки к товару (хранение, реклама и т. п.). */
  unassigned: MpCosts;
  isDemo?: boolean;
}

export interface Settings {
  country: Country;
  /** Валюта учёта: в ней показываем цифры и вводим себестоимость. */
  currency: Currency;
  /** Сколько BYN стоят 100 RUB. */
  bynPer100Rub: number;
  taxMode: TaxMode;
  customTaxPct: number;
  /** РБ: НДС 20% на вознаграждение Ozon (Ozon — нерезидент). */
  ozonVatBy: boolean;
  /** Ответы на отзывы */
  shopName: string;
  signature: string;
  replyTone: "friendly" | "business";
  /** Код доступа к нейросети на сайте */
  aiAccessCode: string;
}

export type HistoryItem =
  | {
      id: string;
      kind: "card";
      createdAt: string;
      title: string;
      demo: boolean;
      input: import("./ai/schemas").CardInput;
      output: import("./ai/schemas").CardOutput;
    }
  | {
      id: string;
      kind: "reviews";
      createdAt: string;
      title: string;
      demo: boolean;
      input: import("./ai/schemas").ReviewsInput;
      output: import("./ai/schemas").ReviewsOutput;
    };

export const emptyCosts = (): MpCosts => ({
  commission: 0,
  logistics: 0,
  storage: 0,
  fines: 0,
  acceptance: 0,
  ads: 0,
  other: 0,
});

export const COST_LABELS: Record<keyof MpCosts, string> = {
  commission: "Комиссия",
  logistics: "Логистика",
  storage: "Хранение",
  fines: "Штрафы",
  acceptance: "Приёмка",
  ads: "Реклама",
  other: "Прочие удержания",
};

export const MP_LABELS: Record<Marketplace, string> = {
  wb: "Wildberries",
  ozon: "Ozon",
};
