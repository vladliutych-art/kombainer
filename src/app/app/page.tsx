"use client";

import { useEffect, useMemo } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowRight, Bell, CheckCircle2, Sparkles, Upload } from "lucide-react";
import { Button, Card, Stat } from "@/components/ui";
import { AccessCard } from "@/components/access";
import { useStore } from "@/lib/store";
import { calculate, money, pct } from "@/lib/calc";
import { relevantChanges } from "@/lib/news";
import { buildDemoReports, demoCosts } from "@/lib/demo";
import { MODULES } from "@/lib/modules";
import { plural } from "@/lib/advice";

export default function AppHome() {
  const { ready, reports, costs, settings, newsRead, addReports, setCosts, history, unitSaved } = useStore();
  const { products, summary } = useMemo(() => calculate(reports, costs, settings), [reports, costs, settings]);

  function loadDemo() {
    addReports(buildDemoReports());
    setCosts(demoCosts(settings.currency, settings.bynPer100Rub));
  }

  // Ссылка «Попробовать на демо» с главной: /app?demo=1
  useEffect(() => {
    if (!ready) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("demo") === "1") {
      if (reports.length === 0) loadDemo();
      window.history.replaceState(null, "", "/app");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  if (!ready) return <div className="text-muted">Загрузка…</div>;

  const unread = relevantChanges(settings, reports).filter((c) => !newsRead.includes(c.id)).length;
  const hasReports = reports.length > 0;
  const cards = history.filter((h) => h.kind === "card").length;
  const steps = [
    { done: hasReports, title: "Загрузите отчёт WB или Ozon", text: "Узнаете чистую прибыль по каждому товару.", href: "/app/profit" },
    { done: hasReports && summary.missingCost === 0, title: "Укажите себестоимость", text: "Списком из Excel или прикидкой процентом — за минуту.", href: "/app/profit" },
    { done: cards > 0 || unitSaved.length > 0, title: "Посчитайте новый товар или создайте карточку", text: "Юнит-экономика до закупки и тексты для карточки.", href: "/app/unit" },
  ];

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-6">
        <h1 className="text-2xl font-extrabold md:text-3xl">{hasReports ? "Обзор" : "Добро пожаловать в Комбайнер 👋"}</h1>
        <p className="mt-1 text-sm text-muted">
          {hasReports ? "Главное по вашему магазину на сегодня." : "Всё для продавца WB и Ozon в одном месте. Начните с трёх шагов ниже — или посмотрите, как всё работает, на демо-данных."}
        </p>
      </div>

      {hasReports ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat label="Продажи" value={money(summary.revenue, settings.currency)} />
          <Stat label="Чистая прибыль" value={money(summary.profit, settings.currency)} tone={summary.profit >= 0 ? "good" : "bad"} hint={`маржа ${pct(summary.margin)}`} />
          <Stat label="Товаров в минусе" value={String(summary.lossMaking)} tone={summary.lossMaking ? "bad" : "good"} hint={`из ${products.length}`} />
          <Stat label="Удержали площадки" value={pct(summary.revenue ? summary.mpTotal / summary.revenue : 0)} hint="от продаж" />
        </div>
      ) : (
        <Card className="flex flex-col items-start gap-4 bg-brand-soft md:flex-row md:items-center">
          <div className="flex-1">
            <div className="font-bold">Нет отчёта под рукой?</div>
            <div className="text-sm text-muted">Загрузим пример магазина на WB и Ozon — сможете потрогать все разделы.</div>
          </div>
          <Button onClick={loadDemo}>
            <Sparkles className="h-4 w-4" /> Посмотреть на демо-данных
          </Button>
        </Card>
      )}

      {(unread > 0 || summary.missingCost > 0 || summary.lossMaking > 0) && (
        <div className="mt-4 flex flex-col gap-2">
          {summary.lossMaking > 0 && (
            <Reminder href="/app/profit" tone="bad" icon={<AlertTriangle className="h-4 w-4" />}>
              {summary.lossMaking} {plural(summary.lossMaking, "товар продаётся", "товара продаются", "товаров продаются")} в минус — посмотрите советы, что сделать.
            </Reminder>
          )}
          {summary.missingCost > 0 && (
            <Reminder href="/app/profit" tone="warn" icon={<AlertTriangle className="h-4 w-4" />}>
              У {summary.missingCost} {plural(summary.missingCost, "товара", "товаров", "товаров")} нет себестоимости — прибыль завышена.
            </Reminder>
          )}
          {unread > 0 && (
            <Reminder href="/app/news" tone="info" icon={<Bell className="h-4 w-4" />}>
              {unread} {plural(unread, "новое изменение", "новых изменения", "новых изменений")} на площадках, которые касаются вас.
            </Reminder>
          )}
        </div>
      )}

      <div className="mt-4">
        <AccessCard compact />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <h2 className="mb-3 font-bold">С чего начать</h2>
          <ol className="flex flex-col gap-3">
            {steps.map((s, i) => (
              <li key={s.title}>
                <Link href={s.href} className="group flex items-start gap-3 rounded-lg p-2 hover:bg-background">
                  {s.done ? (
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" />
                  ) : (
                    <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 border-brand text-[11px] font-bold text-brand">{i + 1}</span>
                  )}
                  <span>
                    <span className={`block text-sm font-semibold ${s.done ? "text-muted line-through" : "group-hover:text-brand"}`}>{s.title}</span>
                    <span className="block text-xs text-muted">{s.text}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ol>
          {!hasReports && (
            <Link href="/app/profit" className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-brand hover:underline">
              <Upload className="h-4 w-4" /> Загрузить отчёт
            </Link>
          )}
        </Card>

        <div className="grid gap-3 sm:grid-cols-2 lg:col-span-2">
          {MODULES.filter((m) => m.ready).map((m) => {
            const Icon = m.icon;
            return (
              <Link key={m.slug} href={m.href} className="group flex items-start gap-3 rounded-xl border border-border bg-surface p-4 transition hover:border-brand">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand">
                  <Icon className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2 font-bold group-hover:text-brand">
                    {m.title}
                    {m.slug === "news" && unread > 0 && <span className="rounded-full bg-danger px-1.5 text-[11px] font-bold text-white">{unread}</span>}
                  </span>
                  <span className="block text-sm text-muted">{m.short}</span>
                </span>
                <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-muted group-hover:text-brand" />
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function Reminder({ href, tone, icon, children }: { href: string; tone: "bad" | "warn" | "info"; icon: React.ReactNode; children: React.ReactNode }) {
  const cls = { bad: "bg-danger-soft text-danger", warn: "bg-accent-soft text-accent-ink", info: "bg-brand-soft text-brand" }[tone];
  return (
    <Link href={href} className={`flex items-center gap-2 rounded-lg p-3 text-sm font-medium hover:opacity-90 ${cls}`}>
      {icon}
      <span className="flex-1">{children}</span>
      <ArrowRight className="h-4 w-4" />
    </Link>
  );
}
