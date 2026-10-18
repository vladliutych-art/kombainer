"use client";

import { useRef, useState } from "react";
import { Download, KeyRound, ShieldCheck, Upload, UserRound } from "lucide-react";
import { Button, Card, Field, PageTitle, inputCls } from "@/components/ui";
import { ErrorNote } from "@/components/ai";
import { AccessCard } from "@/components/access";
import { AccountStatus, TelegramLogin } from "@/components/account";
import { useStore } from "@/lib/store";
import { exportBackup, importBackup } from "@/lib/backup";
import type { Country, Currency, TaxMode } from "@/lib/types";

export default function SettingsPage() {
  const { ready, settings: s, updateSettings, account } = useStore();
  const fileRef = useRef<HTMLInputElement>(null);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (!ready) return <div className="text-muted">Загрузка…</div>;

  return (
    <div className="mx-auto max-w-3xl">
      <PageTitle title="Настройки" subtitle="От этих настроек зависят валюта, налоги и расчёт прибыли во всех модулях." />
      <div className="flex flex-col gap-4">
        <Card>
          <h2 className="mb-1 flex items-center gap-2 font-bold">
            <UserRound className="h-4 w-4 text-brand" /> Аккаунт
          </h2>
          {account ? (
            <>
              <p className="mb-3 text-sm text-muted">Отчёты, себестоимость, расчёты и история сохраняются в аккаунте — открывайте кабинет с любого устройства, войдя через тот же Telegram.</p>
              <AccountStatus />
            </>
          ) : (
            <>
              <p className="mb-3 text-sm text-muted">
                Сейчас данные хранятся только в этом браузере. Войдите через Telegram — всё, что вы уже загрузили, перенесётся в аккаунт и будет доступно с любого устройства.
              </p>
              <TelegramLogin />
            </>
          )}
        </Card>

        <Card>
          <h2 className="mb-1 flex items-center gap-2 font-bold">
            <KeyRound className="h-4 w-4 text-brand" /> Доступ к нейросети
          </h2>
          <p className="mb-3 text-sm text-muted">
            Пока сервис в бета-версии, генерация карточек и ответов нейросетью открывается по заявке. Без доступа показываются примеры-шаблоны.
          </p>
          <AccessCard />
        </Card>

        <Card>
          <h2 className="mb-1 flex items-center gap-2 font-bold">
            <ShieldCheck className="h-4 w-4 text-brand" /> Резервная копия
          </h2>
          <p className="mb-4 text-sm text-muted">
            {account
              ? "Можно дополнительно сохранить все данные в файл — на всякий случай или чтобы передать их другому человеку."
              : "Отчёты, себестоимость, расчёты, шаблоны и история хранятся только в этом браузере. Сохраните копию в файл — пригодится при очистке браузера или переходе на другой компьютер."}
          </p>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (!f) return;
              setError(null);
              if (!window.confirm("Текущие данные в этом браузере заменятся данными из файла. Продолжить?")) return;
              try {
                const n = await importBackup(f);
                setNote(`Восстановлено разделов: ${n}. Страница перезагрузится.`);
                setTimeout(() => window.location.reload(), 800);
              } catch (err) {
                setError(err instanceof Error ? err.message : "Не удалось восстановить данные.");
              }
            }}
          />
          <div className="flex flex-wrap gap-2">
            <Button
              onClick={() => {
                const n = exportBackup();
                setError(null);
                setNote(`Сохранено разделов: ${n}. Файл скачан — храните его в надёжном месте.`);
              }}
            >
              <Download className="h-4 w-4" /> Сохранить мои данные в файл
            </Button>
            <Button variant="secondary" onClick={() => fileRef.current?.click()}>
              <Upload className="h-4 w-4" /> Восстановить из файла
            </Button>
          </div>
          {note && <div className="mt-3 rounded-lg bg-brand-soft p-2.5 text-sm">{note}</div>}
          {error && <div className="mt-3"><ErrorNote text={error} /></div>}
        </Card>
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
