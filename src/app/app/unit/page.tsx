"use client";

import { useMemo, useState } from "react";
import { Card, Field, PageTitle, Stat, inputCls } from "@/components/ui";
import { useStore } from "@/lib/store";
import { money, pct, taxFor } from "@/lib/calc";
import type { Marketplace, Settings } from "@/lib/types";

interface Inputs {
  marketplace: Marketplace;
  price: number;
  cost: number;
  commissionPct: number;
  logistics: number;
  buyoutPct: number;
  storage: number;
  adsPct: number;
  extra: number;
}

const DEFAULTS: Record<Marketplace, Omit<Inputs, "marketplace" | "price" | "cost">> = {
  wb: { commissionPct: 25.5, logistics: 4.5, buyoutPct: 80, storage: 0.3, adsPct: 8, extra: 0.5 },
  ozon: { commissionPct: 20, logistics: 4, buyoutPct: 90, storage: 0.3, adsPct: 8, extra: 0.5 },
};

function unit(i: Inputs, s: Settings, price = i.price) {
  const b = Math.min(1, Math.max(0.05, i.buyoutPct / 100));
  const commission = (price * i.commissionPct) / 100;
  // Каждый невыкуп — доставка туда и обратно за счёт продавца
  const logistics = i.logistics / b + i.logistics * (1 / b - 1);
  const ads = (price * i.adsPct) / 100;
  const mp = commission + logistics + i.storage;
  const expenses = mp + ads + i.cost + i.extra;
  const tax = taxFor(s, price, expenses);
  const vat = s.country === "BY" && s.ozonVatBy && i.marketplace === "ozon" ? mp * 0.2 : 0;
  const profit = price - expenses - tax - vat;
  return { commission, logistics, ads, tax, vat, profit, storage: i.storage, cost: i.cost, extra: i.extra };
}

function breakEven(i: Inputs, s: Settings) {
  let lo = 0, hi = Math.max(1, i.price) * 20;
  if (unit(i, s, hi).profit < 0) return null;
  for (let k = 0; k < 60; k++) {
    const mid = (lo + hi) / 2;
    if (unit(i, s, mid).profit >= 0) hi = mid;
    else lo = mid;
  }
  return hi;
}

export default function UnitPage() {
  const { settings } = useStore();
  const cur = settings.currency;
  const [i, setI] = useState<Inputs>({ marketplace: "wb", price: 60, cost: 20, ...DEFAULTS.wb });

  const r = useMemo(() => unit(i, settings), [i, settings]);
  const be = useMemo(() => breakEven(i, settings), [i, settings]);
  const margin = i.price > 0 ? r.profit / i.price : 0;
  const roi = i.cost > 0 ? r.profit / i.cost : null;

  const num = (key: keyof Inputs) => ({
    type: "number" as const,
    step: "any",
    value: Number.isFinite(i[key] as number) ? (i[key] as number) : "",
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setI({ ...i, [key]: parseFloat(e.target.value) || 0 }),
    className: inputCls,
  });
  const c = cur === "BYN" ? "BYN" : "₽";

  const rows: [string, number][] = [
    ["Комиссия площадки", r.commission],
    ["Логистика с учётом невыкупов", r.logistics],
    ["Хранение", r.storage],
    ["Реклама", r.ads],
    ["Себестоимость", r.cost],
    ["Упаковка и прочее", r.extra],
    ["Налог", r.tax],
    ...(r.vat ? ([["НДС 20% на услуги Ozon (РБ)", r.vat]] as [string, number][]) : []),
  ];

  return (
    <div className="mx-auto max-w-6xl">
      <PageTitle
        title="Юнит-экономика"
        subtitle="Посчитайте товар до закупки: сколько останется с одной проданной штуки и ниже какой цены продавать нельзя."
      />
      <div className="grid gap-5 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <div className="mb-4 flex gap-2">
            {(["wb", "ozon"] as Marketplace[]).map((mp) => (
              <button
                key={mp}
                onClick={() => setI({ ...i, marketplace: mp, ...DEFAULTS[mp] })}
                className={`flex-1 rounded-lg py-2 text-sm font-semibold ${i.marketplace === mp ? "bg-brand text-white" : "border border-border hover:bg-brand-soft"}`}
              >
                {mp === "wb" ? "Wildberries" : "Ozon"}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field label={`Цена продажи, ${c}`}><input {...num("price")} /></Field>
            <Field label={`Себестоимость, ${c}`}><input {...num("cost")} /></Field>
            <Field label="Комиссия, %" hint="Смотрите тариф категории"><input {...num("commissionPct")} /></Field>
            <Field label={`Логистика за заказ, ${c}`}><input {...num("logistics")} /></Field>
            <Field label="Процент выкупа, %" hint="Одежда 30–60%, техника 90%+"><input {...num("buyoutPct")} /></Field>
            <Field label={`Хранение на 1 шт, ${c}`}><input {...num("storage")} /></Field>
            <Field label="Реклама, % от цены"><input {...num("adsPct")} /></Field>
            <Field label={`Упаковка, прочее, ${c}`}><input {...num("extra")} /></Field>
          </div>
          <p className="mt-4 text-xs text-muted">
            Валюта и налог берутся из настроек ({cur}, {settings.taxMode === "usn6" ? "УСН 6%" : settings.taxMode === "usn15" ? "УСН 15%" : settings.taxMode === "custom" ? `${settings.customTaxPct}%` : "без налога"}).
          </p>
        </Card>

        <div className="flex flex-col gap-4 lg:col-span-3">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat label="Прибыль с 1 шт" value={money(r.profit, cur, 2)} tone={r.profit >= 0 ? "good" : "bad"} />
            <Stat label="Маржа" value={pct(margin)} />
            <Stat label="ROI" value={roi != null ? pct(roi) : "—"} hint="Прибыль к себестоимости" />
            <Stat label="Цена без убытка" value={be != null ? money(be, cur, 2) : "—"} tone="brand" />
          </div>
          <Card>
            <h2 className="mb-3 font-bold">Из чего складывается цена {money(i.price, cur, 2)}</h2>
            <div className="flex flex-col gap-1 text-sm">
              {rows.map(([label, v]) => (
                <div key={label} className="flex justify-between border-b border-dashed border-border py-1.5">
                  <span>{label}</span>
                  <span className="num">
                    {money(v, cur, 2)} <span className="text-muted">· {i.price > 0 ? pct(v / i.price) : "—"}</span>
                  </span>
                </div>
              ))}
              <div className={`flex justify-between pt-2 font-bold ${r.profit < 0 ? "text-danger" : "text-success"}`}>
                <span>Остаётся вам</span>
                <span className="num">{money(r.profit, cur, 2)}</span>
              </div>
            </div>
          </Card>
          <Card className={r.profit < 0 ? "border-danger/30 bg-danger-soft" : "bg-brand-soft"}>
            <p className="text-sm">
              {r.profit < 0
                ? `При такой цене каждая продажа приносит убыток. Поднимите цену хотя бы до ${be != null ? money(be, cur, 2) : "—"} или снизьте расходы.`
                : `Чтобы заработать 1 000 ${c} чистыми, нужно продать примерно ${Math.ceil(1000 / Math.max(r.profit, 0.01))} шт.`}
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}
