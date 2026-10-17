"use client";

import { Card, Field, PageTitle, inputCls } from "@/components/ui";
import { useStore } from "@/lib/store";
import type { Country, Currency, TaxMode } from "@/lib/types";

export default function SettingsPage() {
  const { ready, settings: s, updateSettings } = useStore();
  if (!ready) return <div className="text-muted">Загрузка…</div>;

  return (
    <div className="mx-auto max-w-3xl">
      <PageTitle title="Настройки" subtitle="От этих настроек зависят валюта, налоги и расчёт прибыли во всех модулях." />
      <div className="flex flex-col gap-4">
        <Card>
          <h2 className="mb-4 font-bold">Страна и валюта</h2>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Где зарегистрирован бизнес">
              <select
                className={inputCls}
                value={s.country}
                onChange={(e) => {
                  const country = e.target.value as Country;
                  updateSettings({ country, currency: country === "BY" ? "BYN" : "RUB" });
                }}
              >
                <option value="BY">Беларусь</option>
                <option value="RU">Россия</option>
              </select>
            </Field>
            <Field label="Валюта учёта" hint="В ней показываются цифры и вводится себестоимость">
              <select className={inputCls} value={s.currency} onChange={(e) => updateSettings({ currency: e.target.value as Currency })}>
                <option value="BYN">Белорусский рубль (BYN)</option>
                <option value="RUB">Российский рубль (RUB)</option>
              </select>
            </Field>
            <Field label="Курс: сколько BYN за 100 RUB" hint="Для пересчёта отчётов в другой валюте. Смотрите курс Нацбанка РБ.">
              <input
                type="number"
                step="0.0001"
                className={inputCls}
                value={s.bynPer100Rub}
                onChange={(e) => updateSettings({ bynPer100Rub: parseFloat(e.target.value) || 0 })}
              />
            </Field>
          </div>
        </Card>

        <Card>
          <h2 className="mb-4 font-bold">Налоги</h2>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Система налогообложения">
              <select className={inputCls} value={s.taxMode} onChange={(e) => updateSettings({ taxMode: e.target.value as TaxMode })}>
                <option value="usn6">УСН 6% с выручки</option>
                <option value="usn15">УСН 15% (доходы минус расходы)</option>
                <option value="custom">Свой процент с выручки</option>
                <option value="none">Не учитывать налог</option>
              </select>
            </Field>
            {s.taxMode === "custom" && (
              <Field label="Процент налога с выручки">
                <input
                  type="number"
                  step="0.1"
                  className={inputCls}
                  value={s.customTaxPct}
                  onChange={(e) => updateSettings({ customTaxPct: parseFloat(e.target.value) || 0 })}
                />
              </Field>
            )}
          </div>
          {s.country === "BY" && (
            <label className="mt-4 flex items-start gap-3 rounded-lg bg-background p-3 text-sm">
              <input
                type="checkbox"
                className="mt-1"
                checked={s.ozonVatBy}
                onChange={(e) => updateSettings({ ozonVatBy: e.target.checked })}
              />
              <span>
                <b>Учитывать НДС 20% на услуги Ozon</b>
                <br />
                <span className="text-muted">
                  Ozon для белорусского продавца — иностранная компания, поэтому продавец сам платит НДС на её вознаграждение и выставляет ЭСЧФ.
                </span>
              </span>
            </label>
          )}
          <p className="mt-4 text-xs text-muted">
            Налоги считаются упрощённо, чтобы прикинуть реальную прибыль. Точные суммы к уплате уточняйте у бухгалтера.
          </p>
        </Card>
      </div>
    </div>
  );
}
