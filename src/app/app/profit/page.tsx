"use client";

import { Fragment, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  Download,
  FileSpreadsheet,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button, Card, PageTitle, Stat, inputCls } from "@/components/ui";
import { useStore } from "@/lib/store";
import { calculate, money, pct, type ProductResult } from "@/lib/calc";
import { parseFile } from "@/lib/parsers";
import { buildDemoReports, demoCosts, downloadDemo } from "@/lib/demo";
import { COST_LABELS, MP_LABELS, type Currency, type Marketplace, type MpCosts } from "@/lib/types";

type Filter = "all" | Marketplace;

export default function ProfitPage() {
  const { ready, reports, costs, settings, addReports, removeReport, clearReports, setCost, setCosts } = useStore();
  const [filter, setFilter] = useState<Filter>("all");
  const [uploadCurrency, setUploadCurrency] = useState<"auto" | Currency>("auto");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const visibleReports = useMemo(
    () => reports.filter((r) => filter === "all" || r.marketplace === filter),
    [reports, filter],
  );
  const { products, summary } = useMemo(
    () => calculate(visibleReports, costs, settings),
    [visibleReports, costs, settings],
  );
  const cur = settings.currency;
  const m = (n: number) => money(n, cur);

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    setError(null);
    setBusy(true);
    const added = [];
    const errors: string[] = [];
    for (const f of Array.from(files)) {
      try {
        const rep = await parseFile(f, "RUB");
        rep.currency =
          uploadCurrency !== "auto"
            ? uploadCurrency
            : rep.marketplace === "wb" && settings.country === "BY"
              ? "BYN"
              : "RUB";
        added.push(rep);
      } catch (e) {
        errors.push(`${f.name}: ${e instanceof Error ? e.message : "не удалось прочитать файл"}`);
      }
    }
    if (added.length) addReports(added);
    if (errors.length) setError(errors.join("\n"));
    setBusy(false);
    if (fileRef.current) fileRef.current.value = "";
  }

  function loadDemo() {
    clearReports();
    addReports(buildDemoReports());
    setCosts(demoCosts(settings.currency, settings.bynPer100Rub));
    setError(null);
  }

  if (!ready) return <div className="text-muted">Загрузка…</div>;

  const uploadControls = (
    <>
      <input
        ref={fileRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        multiple
        className="hidden"
        onChange={(e) => onFiles(e.target.files)}
      />
      <select
        className={`${inputCls} w-auto`}
        value={uploadCurrency}
        onChange={(e) => setUploadCurrency(e.target.value as "auto" | Currency)}
        title="Валюта сумм в загружаемом отчёте"
      >
        <option value="auto">Валюта отчёта: авто</option>
        <option value="BYN">Отчёт в BYN</option>
        <option value="RUB">Отчёт в RUB</option>
      </select>
      <Button onClick={() => fileRef.current?.click()} disabled={busy}>
        <Upload className="h-4 w-4" />
        {busy ? "Читаем отчёт…" : "Загрузить отчёт"}
      </Button>
    </>
  );

  return (
    <div className="mx-auto max-w-7xl">
      <PageTitle
        title="Прибыль"
        subtitle="Загрузите детализированный отчёт WB или отчёт о начислениях Ozon — посчитаем чистую прибыль по каждому товару."
        actions={uploadControls}
      />

      {error && (
        <div className="mb-4 whitespace-pre-line rounded-lg border border-danger/30 bg-danger-soft p-3 text-sm text-danger">
          {error}
        </div>
      )}

      {reports.length === 0 ? (
        <EmptyState onDemo={loadDemo} onUpload={() => fileRef.current?.click()} />
      ) : (
        <>
          <div className="mb-5 flex flex-wrap items-center gap-2">
            {(["all", "wb", "ozon"] as Filter[]).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`rounded-full px-3 py-1.5 text-sm font-semibold ${
                  filter === f ? "bg-brand text-white" : "bg-surface text-foreground border border-border hover:bg-brand-soft"
                }`}
              >
                {f === "all" ? "Все площадки" : MP_LABELS[f]}
              </button>
            ))}
            <div className="ml-auto flex flex-wrap gap-2">
              {reports.map((r) => (
                <span key={r.id} className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface py-1 pl-3 pr-1 text-xs">
                  <FileSpreadsheet className="h-3.5 w-3.5 text-brand" />
                  {MP_LABELS[r.marketplace]} · {r.currency} · {r.fileName}
                  <button onClick={() => removeReport(r.id)} className="rounded-full p-1 hover:bg-danger-soft hover:text-danger" aria-label="Удалить отчёт">
                    <Trash2 className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
            <Stat label="Продажи" value={m(summary.revenue)} hint={`${summary.sold} шт · возвратов ${summary.returned}`} />
            <Stat label="Удержали площадки" value={m(summary.mpTotal)} hint={summary.revenue ? `${pct(summary.mpTotal / summary.revenue)} от продаж` : undefined} />
            <Stat label="Себестоимость" value={m(summary.costTotal)} />
            <Stat label="Налоги" value={m(summary.tax + summary.vat)} hint={summary.vat ? `в т. ч. НДС по Ozon ${m(summary.vat)}` : undefined} />
            <Stat label="Чистая прибыль" value={m(summary.profit)} hint={`маржа ${pct(summary.margin)}`} tone={summary.profit >= 0 ? "good" : "bad"} />
          </div>

          {(summary.lossMaking > 0 || summary.missingCost > 0) && (
            <div className="mt-4 flex flex-col gap-2">
              {summary.lossMaking > 0 && (
                <Alert>
                  <b>{summary.lossMaking}</b> {plural(summary.lossMaking, "товар продаётся", "товара продаются", "товаров продаются")} в минус. Они вверху таблицы — посмотрите, что съедает деньги.
                </Alert>
              )}
              {summary.missingCost > 0 && (
                <Alert soft>
                  Не указана себестоимость у <b>{summary.missingCost}</b> {plural(summary.missingCost, "товара", "товаров", "товаров")} — их прибыль завышена. Впишите цену закупки в таблице.
                </Alert>
              )}
            </div>
          )}

          <div className="mt-5 grid gap-4 lg:grid-cols-5">
            <Card className="lg:col-span-2">
              <h2 className="font-bold">Куда уходят деньги с продаж</h2>
              <p className="mb-4 text-xs text-muted">Из каждых 100% выручки</p>
              <MoneyFlow summary={summary} currency={cur} />
            </Card>
            <Card className="lg:col-span-3">
              <h2 className="font-bold">Прибыль по товарам</h2>
              <p className="mb-2 text-xs text-muted">Красные — убыточные</p>
              <ProfitChart products={products} currency={cur} />
            </Card>
          </div>

          <Card className="mt-5 overflow-hidden p-0">
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <h2 className="font-bold">Товары</h2>
              <span className="text-xs text-muted">Нажмите на строку, чтобы увидеть все расходы</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[960px] text-sm">
                <thead className="bg-background text-left text-xs uppercase tracking-wide text-muted">
                  <tr>
                    <th className="px-4 py-3">Товар</th>
                    <th className="px-3 py-3 text-right">Продано</th>
                    <th className="px-3 py-3 text-right">Выкуп</th>
                    <th className="px-3 py-3 text-right">Продажи</th>
                    <th className="px-3 py-3 text-right">Удержания МП</th>
                    <th className="px-3 py-3 text-right">Себестоимость, шт</th>
                    <th className="px-3 py-3 text-right">Прибыль</th>
                    <th className="px-3 py-3 text-right">Маржа</th>
                    <th className="px-4 py-3 text-right">На 1 шт</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((p) => (
                    <Fragment key={p.key}>
                      <tr
                        onClick={() => setExpanded(expanded === p.key ? null : p.key)}
                        className={`cursor-pointer border-t border-border hover:bg-background ${p.profit < 0 ? "bg-danger-soft/50" : ""}`}
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-start gap-2">
                            {expanded === p.key ? <ChevronDown className="mt-0.5 h-4 w-4 shrink-0 text-muted" /> : <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-muted" />}
                            <div>
                              <div className="font-semibold">{p.name || p.sku}</div>
                              <div className="text-xs text-muted">
                                <span className={`mr-1.5 rounded px-1.5 py-0.5 font-semibold ${p.marketplace === "wb" ? "bg-[#f3e8ff] text-[#7e22ce]" : "bg-[#e0ecff] text-[#1d4ed8]"}`}>
                                  {p.marketplace === "wb" ? "WB" : "Ozon"}
                                </span>
                                {p.sku}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="num px-3 py-3 text-right">{p.netQty}</td>
                        <td className="num px-3 py-3 text-right">{pct(p.buyoutRate)}</td>
                        <td className="num px-3 py-3 text-right">{m(p.revenue)}</td>
                        <td className="num px-3 py-3 text-right text-muted">{m(p.mpTotal)}</td>
                        <td className="px-3 py-2 text-right" onClick={(e) => e.stopPropagation()}>
                          <CostInput value={p.costPrice} currency={cur} onChange={(v) => setCost(p.key, v)} />
                        </td>
                        <td className={`num px-3 py-3 text-right font-bold ${p.profit < 0 ? "text-danger" : "text-success"}`}>{m(p.profit)}</td>
                        <td className="num px-3 py-3 text-right">{pct(p.margin)}</td>
                        <td className="num px-4 py-3 text-right">{money(p.profitPerUnit, cur, 2)}</td>
                      </tr>
                      {expanded === p.key && (
                        <tr className="border-t border-border bg-background">
                          <td colSpan={9} className="px-4 py-4">
                            <Breakdown p={p} currency={cur} />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-muted">
            <Button variant="ghost" onClick={loadDemo}>
              <Sparkles className="h-4 w-4" /> Перезагрузить демо
            </Button>
            <Button variant="ghost" onClick={() => clearReports()}>
              <Trash2 className="h-4 w-4" /> Удалить все отчёты
            </Button>
            <span className="ml-auto max-w-xl">
              Расчёт налогов упрощённый и зависит от настроек. Сверяйтесь со своим бухгалтером.
            </span>
          </div>
        </>
      )}
    </div>
  );
}

function plural(n: number, one: string, few: string, many: string) {
  const n10 = n % 10, n100 = n % 100;
  if (n10 === 1 && n100 !== 11) return one;
  if (n10 >= 2 && n10 <= 4 && (n100 < 12 || n100 > 14)) return few;
  return many;
}

function Alert({ children, soft }: { children: React.ReactNode; soft?: boolean }) {
  return (
    <div className={`flex items-start gap-2 rounded-lg p-3 text-sm ${soft ? "bg-accent-soft text-[#6b4700]" : "bg-danger-soft text-danger"}`}>
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
      <div>{children}</div>
    </div>
  );
}

function CostInput({ value, currency, onChange }: { value: number | null; currency: Currency; onChange: (v: number | null) => void }) {
  const [text, setText] = useState(value != null ? String(value) : "");
  const [prev, setPrev] = useState(value);
  if (prev !== value) {
    setPrev(value);
    setText(value != null ? String(value) : "");
  }
  return (
    <div className="flex items-center justify-end gap-1">
      <input
        inputMode="decimal"
        placeholder="—"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => {
          const n = parseFloat(text.replace(",", "."));
          onChange(Number.isFinite(n) && n > 0 ? n : null);
        }}
        onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
        className={`num w-24 rounded-md border px-2 py-1 text-right text-sm outline-none focus:border-brand ${
          value == null ? "border-accent bg-accent-soft" : "border-border bg-surface"
        }`}
      />
      <span className="text-xs text-muted">{currency === "BYN" ? "BYN" : "₽"}</span>
    </div>
  );
}

const FLOW_COLORS: Record<string, string> = {
  commission: "#7c6f9b",
  logistics: "#4f7cac",
  storage: "#6aa1a0",
  fines: "#c2412d",
  acceptance: "#9aa36b",
  ads: "#d08b3e",
  other: "#a39b8b",
  cost: "#5b5b5b",
  tax: "#b6a16b",
  profit: "#2f7d4f",
};

function MoneyFlow({ summary, currency }: { summary: ReturnType<typeof calculate>["summary"]; currency: Currency }) {
  const items: { key: string; label: string; value: number }[] = [
    ...(Object.keys(COST_LABELS) as (keyof MpCosts)[]).map((k) => ({ key: k, label: COST_LABELS[k], value: summary[k] })),
    { key: "cost", label: "Себестоимость", value: summary.costTotal },
    { key: "tax", label: "Налоги", value: summary.tax + summary.vat },
    { key: "profit", label: summary.profit >= 0 ? "Чистая прибыль" : "Убыток", value: summary.profit },
  ].filter((i) => Math.abs(i.value) > 0.005);
  const base = summary.revenue || 1;
  return (
    <div className="flex flex-col gap-2.5">
      {items.map((i) => {
        const share = i.value / base;
        return (
          <div key={i.key}>
            <div className="mb-1 flex justify-between text-sm">
              <span>{i.label}</span>
              <span className="num font-semibold">
                {money(i.value, currency)} <span className="font-normal text-muted">· {pct(share)}</span>
              </span>
            </div>
            <div className="h-2 rounded-full bg-background">
              <div
                className="h-2 rounded-full"
                style={{
                  width: `${Math.min(100, Math.abs(share) * 100)}%`,
                  background: i.key === "profit" && i.value < 0 ? FLOW_COLORS.fines : FLOW_COLORS[i.key],
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

function ProfitChart({ products, currency }: { products: ProductResult[]; currency: Currency }) {
  const data = [...products]
    .sort((a, b) => b.profit - a.profit)
    .map((p) => ({ name: p.name.length > 22 ? p.name.slice(0, 21) + "…" : p.name, profit: Math.round(p.profit) }));
  return (
    <div style={{ height: Math.max(220, data.length * 34) }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ left: 8, right: 16, top: 4, bottom: 4 }}>
          <XAxis type="number" hide />
          <YAxis type="category" dataKey="name" width={190} tick={{ fontSize: 12, fill: "#4a4d46" }} axisLine={false} tickLine={false} />
          <Tooltip
            cursor={{ fill: "#f0efe9" }}
            formatter={(v: number) => [money(v, currency), "Прибыль"]}
            contentStyle={{ borderRadius: 8, border: "1px solid #e4e2da", fontSize: 13 }}
          />
          <Bar dataKey="profit" radius={[0, 4, 4, 0]}>
            {data.map((d, i) => (
              <Cell key={i} fill={d.profit >= 0 ? "#2f7d4f" : "#c2412d"} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function Breakdown({ p, currency }: { p: ProductResult; currency: Currency }) {
  const lines: [string, number, boolean?][] = [
    ["Продажи (минус возвраты)", p.revenue, true],
    ...(Object.keys(COST_LABELS) as (keyof MpCosts)[]).map((k) => [COST_LABELS[k], -p[k]] as [string, number]),
    ["Себестоимость", -p.costTotal],
    ["Налог", -p.tax],
    ...(p.vat ? ([["НДС 20% на услуги Ozon (РБ)", -p.vat]] as [string, number][]) : []),
  ];
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <div className="flex flex-col gap-1 text-sm">
        {lines.map(([label, v, bold]) => (
          <div key={label} className="flex justify-between border-b border-dashed border-border py-1">
            <span className={bold ? "font-semibold" : ""}>{label}</span>
            <span className={`num ${v < 0 ? "text-muted" : "font-semibold"}`}>{money(v, currency, 2)}</span>
          </div>
        ))}
        <div className="flex justify-between pt-1 font-bold">
          <span>Чистая прибыль</span>
          <span className={`num ${p.profit < 0 ? "text-danger" : "text-success"}`}>{money(p.profit, currency, 2)}</span>
        </div>
      </div>
      <div className="flex flex-col gap-2 text-sm">
        <div className="rounded-lg bg-surface p-3">
          <div className="text-xs text-muted">Продано / возвращено</div>
          <div className="font-semibold">
            {p.sold} шт / {p.returned} шт · выкуп {pct(p.buyoutRate)}
          </div>
        </div>
        <div className="rounded-lg bg-surface p-3">
          <div className="text-xs text-muted">Пришло от площадки на счёт</div>
          <div className="num font-semibold">{money(p.toAccount, currency, 2)}</div>
        </div>
        <div className="rounded-lg bg-surface p-3">
          <div className="text-xs text-muted">Окупаемость вложений (ROI)</div>
          <div className="num font-semibold">{p.roi != null ? pct(p.roi) : "укажите себестоимость"}</div>
        </div>
        {p.profit < 0 && <Hint p={p} currency={currency} />}
      </div>
    </div>
  );
}

function Hint({ p, currency }: { p: ProductResult; currency: Currency }) {
  const costs: [string, number][] = [
    ...(Object.keys(COST_LABELS) as (keyof MpCosts)[]).map((k) => [COST_LABELS[k], p[k]] as [string, number]),
    ["Себестоимость", p.costTotal],
  ];
  const [label, value] = costs.sort((a, b) => b[1] - a[1])[0];
  const tips: string[] = [];
  if (p.buyoutRate < 0.75) tips.push(`низкий выкуп (${pct(p.buyoutRate)}) — каждый возврат оплачивается логистикой дважды`);
  if (p.revenue > 0 && value / p.revenue > 0.3) tips.push(`«${label}» забирает ${pct(value / p.revenue)} выручки`);
  return (
    <div className="rounded-lg border border-danger/30 bg-danger-soft p-3 text-danger">
      <div className="font-semibold">Почему товар в минусе</div>
      <div className="mt-1">
        Больше всего денег уходит на «{label}» — {money(value, currency)}
        {tips.length > 0 && <>; {tips.join("; ")}</>}.
      </div>
    </div>
  );
}

function EmptyState({ onDemo, onUpload }: { onDemo: () => void; onUpload: () => void }) {
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <h2 className="text-lg font-bold">Как начать</h2>
        <ol className="mt-3 flex flex-col gap-3 text-sm">
          <li>
            <b>1. Скачайте отчёт из личного кабинета.</b>
            <div className="text-muted">
              Wildberries: «Финансовые отчёты» → еженедельный детализированный отчёт → Excel.
              <br />
              Ozon: «Финансы» → «Начисления» → «Скачать детализацию» (Excel).
            </div>
          </li>
          <li>
            <b>2. Загрузите файл сюда.</b>
            <div className="text-muted">Можно сразу несколько отчётов — WB и Ozon посчитаются вместе.</div>
          </li>
          <li>
            <b>3. Впишите себестоимость товаров.</b>
            <div className="text-muted">Цены закупки запоминаются, вводить их нужно один раз.</div>
          </li>
        </ol>
        <div className="mt-5 flex flex-wrap gap-2">
          <Button onClick={onUpload}>
            <Upload className="h-4 w-4" /> Загрузить отчёт
          </Button>
          <Button variant="secondary" onClick={onDemo}>
            <Sparkles className="h-4 w-4" /> Посмотреть на демо-данных
          </Button>
        </div>
      </Card>
      <Card>
        <h2 className="text-lg font-bold">Нет отчёта под рукой?</h2>
        <p className="mt-2 text-sm text-muted">Скачайте пример и попробуйте загрузить его, чтобы увидеть, как всё работает.</p>
        <div className="mt-4 flex flex-col gap-2">
          <Button variant="secondary" onClick={() => downloadDemo("wb")}>
            <Download className="h-4 w-4" /> Пример отчёта WB
          </Button>
          <Button variant="secondary" onClick={() => downloadDemo("ozon")}>
            <Download className="h-4 w-4" /> Пример отчёта Ozon
          </Button>
        </div>
        <p className="mt-4 text-xs text-muted">Ваши отчёты не уходят на сервер — всё считается прямо в браузере.</p>
      </Card>
    </div>
  );
}
