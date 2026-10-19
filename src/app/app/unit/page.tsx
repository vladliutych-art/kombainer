"use client";

import { useEffect, useMemo, useState } from "react";
import { Crown, FolderOpen, Save, Target, Trash2 } from "lucide-react";
import { Button, Card, Field, PageTitle, Stat, inputCls } from "@/components/ui";
import { newId } from "@/components/ai";
import { useStore } from "@/lib/store";
import { calculate, money, pct } from "@/lib/calc";
import { MP_LABELS, type Marketplace } from "@/lib/types";
import {
  CATEGORY_PRESETS,
  applyPreset,
  defaultInputs,
  paramsFromProduct,
  priceForTarget,
  unitCalc,
  type MpParams,
  type UnitInputs,
} from "@/lib/unit";

const MPS: Marketplace[] = ["wb", "ozon"];

export default function UnitPage() {
  const { ready, settings, reports, costs, unitSaved, saveUnit, removeUnit } = useStore();
  const cur = settings.currency;
  const c = cur === "BYN" ? "BYN" : "₽";
  const [i, setI] = useState<UnitInputs | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [target, setTarget] = useState<{ kind: "margin" | "profit"; value: number }>({ kind: "margin", value: 20 });
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    if (ready && !i) setI(defaultInputs(settings.currency, settings.bynPer100Rub));
  }, [ready, i, settings.currency, settings.bynPer100Rub]);

  const { products } = useMemo(() => calculate(reports, costs, settings), [reports, costs, settings]);

  if (!ready || !i) return <div className="text-muted">Загрузка…</div>;

  const results = { wb: unitCalc(i, "wb", settings), ozon: unitCalc(i, "ozon", settings) };
  const breakEven = { wb: priceForTarget(i, "wb", settings, { kind: "profit", value: 0 }), ozon: priceForTarget(i, "ozon", settings, { kind: "profit", value: 0 }) };
  const targetValue = target.kind === "margin" ? target.value / 100 : target.value;
  const advised = {
    wb: priceForTarget(i, "wb", settings, { kind: target.kind, value: targetValue }),
    ozon: priceForTarget(i, "ozon", settings, { kind: target.kind, value: targetValue }),
  };
  const winner: Marketplace | null =
    Math.abs(results.wb.profit - results.ozon.profit) < 0.01 ? null : results.wb.profit > results.ozon.profit ? "wb" : "ozon";

  const setTop = (k: "price" | "cost" | "extra") => (e: React.ChangeEvent<HTMLInputElement>) =>
    setI({ ...i, [k]: parseFloat(e.target.value) || 0 });
  const setMp = (mp: Marketplace, k: keyof MpParams) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setI({ ...i, [mp]: { ...i[mp], [k]: parseFloat(e.target.value) || 0 } });

  function fromReport(key: string) {
    const p = products.find((x) => x.key === key);
    if (!p) return;
    const d = paramsFromProduct(p);
    if (!d) {
      setNote("По этому товару нет продаж в отчёте — заполните вручную.");
      return;
    }
    setI({ ...i!, name: p.name || p.sku, price: d.price, cost: d.cost || i!.cost, extra: d.extra, [p.marketplace]: d.params });
    setSavedId(null);
    setNote(
      `Подставили фактические цифры ${MP_LABELS[p.marketplace]} из отчёта. ${
        p.costPrice == null ? "Себестоимость в отчёте не указана — проверьте поле «Себестоимость»." : ""
      }`,
    );
  }

  function save() {
    const id = savedId ?? newId();
    saveUnit({ id, createdAt: new Date().toISOString(), currency: cur, inputs: { ...i!, name: i!.name.trim() || "Без названия" } });
    setSavedId(id);
    setNote("Расчёт сохранён в «Мои расчёты» ниже.");
  }

  const num = (v: number, onChange: (e: React.ChangeEvent<HTMLInputElement>) => void) => ({
    type: "number" as const,
    step: "any",
    value: Number.isFinite(v) ? v : "",
    onChange,
    className: inputCls,
  });

  return (
    <div className="mx-auto max-w-7xl">
      <PageTitle
        title="Юнит-экономика"
        subtitle="Посчитайте товар до закупки: сколько останется с одной штуки на WB и Ozon, где выгоднее продавать и какую цену поставить."
        actions={
          <Button onClick={save}>
            <Save className="h-4 w-4" /> {savedId ? "Обновить расчёт" : "Сохранить расчёт"}
          </Button>
        }
      />

      <Card className="mb-5">
        <div className="grid gap-4 md:grid-cols-3">
          <Field label="Товар">
            <input className={inputCls} value={i.name} placeholder="Например: термокружка 450 мл" onChange={(e) => setI({ ...i, name: e.target.value })} />
          </Field>
          <Field label="Категория" hint="Подставит типичную комиссию, выкуп и логистику — примерно, уточните в кабинете">
            <select
              className={inputCls}
              defaultValue=""
              onChange={(e) => {
                const preset = CATEGORY_PRESETS.find((p) => p.id === e.target.value);
                if (preset) {
                  setI(applyPreset(i, preset, cur, settings.bynPer100Rub));
                  setNote(`Подставили типичные значения для категории «${preset.name}».`);
                }
              }}
            >
              <option value="" disabled>
                Выберите категорию…
              </option>
              {CATEGORY_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Или взять из моего отчёта" hint={products.length ? "Фактические комиссия, логистика и выкуп" : "Загрузите отчёт в «Прибыли», чтобы выбрать товар"}>
            <select className={inputCls} value="" disabled={!products.length} onChange={(e) => fromReport(e.target.value)}>
              <option value="">{products.length ? "Выберите товар…" : "Нет загруженных отчётов"}</option>
              {products.map((p) => (
                <option key={p.key} value={p.key}>
                  {MP_LABELS[p.marketplace]} · {p.name || p.sku}
                </option>
              ))}
            </select>
          </Field>
        </div>
        {note && <div className="mt-3 rounded-lg bg-brand-soft p-2.5 text-sm">{note}</div>}
      </Card>

      <div className="grid gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <h2 className="mb-3 font-bold">Товар</h2>
          <div className="grid grid-cols-3 items-end gap-3">
            <Field label={`Цена, ${c}`}><input {...num(i.price, setTop("price"))} /></Field>
            <Field label={`Себестоимость, ${c}`}><input {...num(i.cost, setTop("cost"))} /></Field>
            <Field label={`Упаковка, ${c}`}><input {...num(i.extra, setTop("extra"))} /></Field>
          </div>
          <h2 className="mb-3 mt-6 font-bold">Условия площадок</h2>
          <div className="grid grid-cols-[1fr_1fr_1fr] items-center gap-x-3 gap-y-2 text-sm">
            <span />
            <span className="font-semibold text-[#d8a4ff]">Wildberries</span>
            <span className="font-semibold text-[#8fb8ff]">Ozon</span>
            {(
              [
                ["commissionPct", "Комиссия, %"],
                ["logistics", `Логистика за доставку, ${c}`],
                ["buyoutPct", "Выкуп, %"],
                ["storage", `Хранение на 1 шт, ${c}`],
                ["adsPct", "Реклама, % от цены"],
              ] as [keyof MpParams, string][]
            ).map(([k, label]) => (
              <Row key={k} label={label}>
                {MPS.map((mp) => (
                  <input key={mp} {...num(i[mp][k], setMp(mp, k))} />
                ))}
              </Row>
            ))}
          </div>
          <p className="mt-4 text-xs text-muted">
            Валюта и налог — из настроек ({cur},{" "}
            {settings.taxMode === "usn6" ? "УСН 6%" : settings.taxMode === "usn15" ? "УСН 15%" : settings.taxMode === "custom" ? `${settings.customTaxPct}%` : "без налога"}
            {settings.country === "BY" && settings.ozonVatBy ? ", НДС 20% на услуги Ozon" : ""}).
          </p>
        </Card>

        <div className="flex flex-col gap-4 lg:col-span-7">
          <div className="grid gap-4 md:grid-cols-2">
            {MPS.map((mp) => {
              const r = results[mp];
              return (
                <Card key={mp} className={winner === mp ? "border-success ring-2 ring-success/20" : ""}>
                  <div className="mb-3 flex items-center justify-between">
                    <h2 className="font-bold">{MP_LABELS[mp]}</h2>
                    {winner === mp && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2 py-0.5 text-xs font-semibold text-success">
                        <Crown className="h-3.5 w-3.5" /> Выгоднее
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <Stat compact label="С 1 шт" value={money(r.profit, cur, 2)} tone={r.profit >= 0 ? "good" : "bad"} />
                    <Stat compact label="Маржа" value={pct(r.margin)} />
                    <Stat compact label="ROI" value={r.roi != null ? pct(r.roi) : "—"} />
                    <Stat compact label="Без убытка от" value={breakEven[mp] != null ? money(Math.ceil(breakEven[mp]!), cur) : "—"} tone="brand" />
                  </div>
                  <div className="mt-3 flex flex-col text-sm">
                    {(
                      [
                        ["Комиссия", r.commission],
                        ["Логистика с невыкупами", r.logistics],
                        ["Хранение", r.storage],
                        ["Реклама", r.ads],
                        ["Себестоимость", r.cost],
                        ["Упаковка и прочее", r.extra],
                        ["Налог", r.tax],
                        ...(r.vat ? ([["НДС на услуги Ozon", r.vat]] as [string, number][]) : []),
                      ] as [string, number][]
                    ).map(([label, v]) => (
                      <div key={label} className="flex justify-between border-b border-dashed border-border py-1">
                        <span className="text-muted">{label}</span>
                        <span className="num">{money(v, cur, 2)}</span>
                      </div>
                    ))}
                  </div>
                </Card>
              );
            })}
          </div>

          <Card>
            <h2 className="mb-1 flex items-center gap-2 font-bold">
              <Target className="h-4 w-4" /> Какую цену поставить
            </h2>
            <p className="mb-3 text-sm text-muted">Укажите, сколько хотите зарабатывать, — подскажем цену для каждой площадки.</p>
            <div className="flex flex-wrap items-end gap-3">
              <div className="flex rounded-lg border border-border p-0.5">
                {(["margin", "profit"] as const).map((k) => (
                  <button
                    key={k}
                    onClick={() => setTarget({ kind: k, value: k === "margin" ? 20 : cur === "BYN" ? 10 : 300 })}
                    className={`rounded-md px-3 py-1.5 text-sm font-semibold ${target.kind === k ? "bg-brand text-white" : "hover:bg-brand-soft"}`}
                  >
                    {k === "margin" ? "Маржа, %" : `Прибыль с шт, ${c}`}
                  </button>
                ))}
              </div>
              <input
                type="number"
                step="any"
                className={`${inputCls} w-28`}
                value={target.value}
                onChange={(e) => setTarget({ ...target, value: parseFloat(e.target.value) || 0 })}
              />
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {MPS.map((mp) => (
                <div key={mp} className="flex items-center justify-between rounded-lg bg-background p-3">
                  <div>
                    <div className="text-xs text-muted">{MP_LABELS[mp]}</div>
                    <div className="num text-lg font-extrabold">{advised[mp] != null ? money(Math.ceil(advised[mp]!), cur) : "недостижимо"}</div>
                  </div>
                  {advised[mp] != null && (
                    <Button variant="secondary" onClick={() => setI({ ...i, price: Math.ceil(advised[mp]!) })}>
                      Поставить
                    </Button>
                  )}
                </div>
              ))}
            </div>
            {(advised.wb == null || advised.ozon == null) && (
              <p className="mt-2 text-xs text-muted">«Недостижимо» — комиссия и реклама забирают слишком большую долю цены, такую маржу не получить.</p>
            )}
          </Card>
        </div>
      </div>

      <SavedList
        onOpen={(id) => {
          const s = unitSaved.find((x) => x.id === id);
          if (!s) return;
          setI(s.inputs);
          setSavedId(s.id);
          setNote(`Открыт расчёт «${s.inputs.name}».`);
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
        onRemove={(id) => {
          removeUnit(id);
          if (id === savedId) setSavedId(null);
        }}
      />
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <>
      <span className="text-sm">{label}</span>
      {children}
    </>
  );
}

function SavedList({ onOpen, onRemove }: { onOpen: (id: string) => void; onRemove: (id: string) => void }) {
  const { unitSaved, settings } = useStore();
  const cur = settings.currency;
  return (
    <Card className="mt-5 overflow-hidden p-0">
      <div className="border-b border-border px-5 py-4">
        <h2 className="font-bold">Мои расчёты</h2>
        <span className="text-xs text-muted">Сохраняйте товары-кандидаты и сравнивайте, какой выгоднее закупить</span>
      </div>
      {unitSaved.length === 0 ? (
        <p className="px-5 py-6 text-sm text-muted">Пока пусто. Посчитайте товар и нажмите «Сохранить расчёт».</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="bg-background text-left text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-5 py-3">Товар</th>
                <th className="px-3 py-3 text-right">Цена</th>
                <th className="px-3 py-3 text-right">WB с 1 шт</th>
                <th className="px-3 py-3 text-right">Ozon с 1 шт</th>
                <th className="px-3 py-3 text-right">Лучшая маржа</th>
                <th className="px-5 py-3" />
              </tr>
            </thead>
            <tbody>
              {[...unitSaved]
                .map((s) => ({ s, wb: unitCalc(s.inputs, "wb", settings), ozon: unitCalc(s.inputs, "ozon", settings) }))
                .sort((a, b) => Math.max(b.wb.margin, b.ozon.margin) - Math.max(a.wb.margin, a.ozon.margin))
                .map(({ s, wb, ozon }) => (
                  <tr key={s.id} className="border-t border-border">
                    <td className="px-5 py-3 font-semibold">
                      {s.inputs.name}
                      {s.currency !== cur && <span className="ml-1 text-xs font-normal text-muted">(сохранён в {s.currency})</span>}
                    </td>
                    <td className="num px-3 py-3 text-right">{money(s.inputs.price, s.currency)}</td>
                    <td className={`num px-3 py-3 text-right font-semibold ${wb.profit < 0 ? "text-danger" : "text-success"}`}>{money(wb.profit, s.currency, 2)}</td>
                    <td className={`num px-3 py-3 text-right font-semibold ${ozon.profit < 0 ? "text-danger" : "text-success"}`}>{money(ozon.profit, s.currency, 2)}</td>
                    <td className="num px-3 py-3 text-right">{pct(Math.max(wb.margin, ozon.margin))}</td>
                    <td className="px-5 py-2 text-right">
                      <div className="flex justify-end gap-1">
                        <button onClick={() => onOpen(s.id)} className="rounded-md p-1.5 hover:bg-brand-soft" aria-label="Открыть">
                          <FolderOpen className="h-4 w-4" />
                        </button>
                        <button onClick={() => onRemove(s.id)} className="rounded-md p-1.5 hover:bg-danger-soft hover:text-danger" aria-label="Удалить">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
