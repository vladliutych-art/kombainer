"use client";

import { Fragment, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Download,
  FileSpreadsheet,
  Info,
  Lightbulb,
  ListPlus,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button, Card, PageTitle, Stat, inputCls } from "@/components/ui";
import { useStore } from "@/lib/store";
import { calculate, money, pct, type ProductResult, type Summary } from "@/lib/calc";
import { parseFile } from "@/lib/parsers";
import { buildDemoReports, demoCosts, downloadDemo } from "@/lib/demo";
import { COST_LABELS, MP_LABELS, type Currency, type Marketplace, type MpCosts, type Settings } from "@/lib/types";
import { adviceFor, headline, plural, type Advice } from "@/lib/advice";
import { downloadCostTemplate, exportProfitXlsx, matchCosts, parseCostFile, parseCostText } from "@/lib/profitIO";

type Filter = "all" | Marketplace;

export default function ProfitPage() {
  const { ready, reports, costs, settings, addReports, removeReport, clearReports, setCost, setCosts } = useStore();
  const [filter, setFilter] = useState<Filter>("all");
  const [uploadCurrency, setUploadCurrency] = useState<"auto" | Currency>("auto");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [costTools, setCostTools] = useState(false);
  const [dragging, setDragging] = useState(false);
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
        accept=".xlsx,.xls,.csv,.zip"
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

  const hasFiles = (e: React.DragEvent) => Array.from(e.dataTransfer.types).includes("Files");

  return (
    <div
      className="relative mx-auto max-w-7xl"
      onDragEnter={(e) => {
        if (hasFiles(e)) setDragging(true);
      }}
    >
      {dragging && (
        // Слой поверх страницы принимает файл; уход курсора с него — отмена
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-brand/80 text-white"
          onDragOver={(e) => e.preventDefault()}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            onFiles(e.dataTransfer.files);
          }}
        >
          <div className="pointer-events-none text-center">
            <Upload className="mx-auto h-12 w-12" />
            <div className="mt-3 text-2xl font-extrabold">Отпустите файл</div>
            <div className="mt-1 text-white/80">Посчитаем прибыль по отчёту WB или Ozon</div>
          </div>
        </div>
      )}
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

          <Headline summary={summary} products={products} settings={settings} />

          {summary.missingCost > 0 && (
            <div className="mt-3">
              <Alert soft>
                Не указана себестоимость у <b>{summary.missingCost}</b> {plural(summary.missingCost, "товара", "товаров", "товаров")} — их прибыль завышена.{" "}
                <button onClick={() => setCostTools(true)} className="font-semibold underline">
                  Заполнить все сразу
                </button>
              </Alert>
            </div>
          )}

          {costTools && (
            <CostTools
              products={products}
              currency={cur}
              onApply={(c) => setCosts(c)}
              onClose={() => setCostTools(false)}
            />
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
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
              <div>
                <h2 className="font-bold">Товары</h2>
                <span className="text-xs text-muted">Нажмите на товар — увидите все расходы и советы</span>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" onClick={() => setCostTools(!costTools)}>
                  <ListPlus className="h-4 w-4" /> Себестоимость списком
                </Button>
                <Button variant="secondary" onClick={() => exportProfitXlsx(products, summary, cur)}>
                  <Download className="h-4 w-4" /> Скачать в Excel
                </Button>
              </div>
            </div>
            {/* Телефон: карточки вместо широкой таблицы */}
            <ul className="divide-y divide-border md:hidden">
              {products.map((p) => (
                <li key={p.key} className={p.profit < 0 ? "bg-danger-soft/50" : ""}>
                  <button className="flex w-full items-start gap-2 px-4 pb-2 pt-3 text-left" onClick={() => setExpanded(expanded === p.key ? null : p.key)}>
                    {expanded === p.key ? <ChevronDown className="mt-0.5 h-4 w-4 shrink-0 text-muted" /> : <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-muted" />}
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{p.name || p.sku}</span>
                      <span className="text-xs text-muted">
                        <span className={`mr-1.5 rounded px-1.5 py-0.5 font-semibold ${p.marketplace === "wb" ? "bg-[#a855f7]/15 text-[#d8a4ff]" : "bg-[#3b82f6]/15 text-[#8fb8ff]"}`}>
                          {p.marketplace === "wb" ? "WB" : "Ozon"}
                        </span>
                        {p.netQty} шт · продажи {m(p.revenue)}
                      </span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className={`num block font-bold ${p.profit < 0 ? "text-danger" : "text-success"}`}>{m(p.profit)}</span>
                      <span className="num block text-xs text-muted">маржа {pct(p.margin)}</span>
                    </span>
                  </button>
                  <div className="flex items-center justify-between gap-3 px-4 pb-3 pl-10 text-sm">
                    <span className="whitespace-nowrap text-muted">Себестоимость, шт</span>
                    <CostInput value={p.costPrice} currency={cur} onChange={(v) => setCost(p.key, v)} />
                  </div>
                  {expanded === p.key && (
                    <div className="border-t border-border bg-background px-4 py-4">
                      <Breakdown p={p} currency={cur} settings={settings} />
                    </div>
                  )}
                </li>
              ))}
            </ul>
            <div className="hidden overflow-x-auto md:block">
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
                                <span className={`mr-1.5 rounded px-1.5 py-0.5 font-semibold ${p.marketplace === "wb" ? "bg-[#a855f7]/15 text-[#d8a4ff]" : "bg-[#3b82f6]/15 text-[#8fb8ff]"}`}>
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
                            <Breakdown p={p} currency={cur} settings={settings} />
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

function Headline({ summary, products, settings }: { summary: Summary; products: ProductResult[]; settings: Settings }) {
  const fmt = (n: number) => money(n, settings.currency);
  const h = headline(summary, products, fmt);
  const losers = products.filter((p) => p.profit < 0).slice(0, 3);
  return (
    <Card className={`mt-4 ${h.good ? "border-success/30 bg-brand-soft" : "border-danger/20"}`}>
      <div className="flex items-start gap-3">
        {h.good ? <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-success" /> : <Lightbulb className="mt-0.5 h-6 w-6 shrink-0 text-[#c8873a]" />}
        <div className="flex-1">
          <h2 className="text-lg font-extrabold">Главное</h2>
          <p className="mt-1">
            {h.result} {h.problem} {h.cause}
          </p>
          {losers.length > 0 && (
            <div className="mt-4">
              <div className="text-sm font-semibold">Что сделать в первую очередь:</div>
              <ol className="mt-2 flex flex-col gap-2">
                {losers.map((p, i) => {
                  const tip = adviceFor(p, settings, fmt).find((a) => a.tone === "bad") ?? adviceFor(p, settings, fmt)[0];
                  return (
                    <li key={p.key} className="rounded-lg bg-surface p-3 text-sm">
                      <b>
                        {i + 1}. {p.name || p.sku}
                      </b>{" "}
                      <span className="text-danger">({fmt(p.profit)})</span>
                      {tip && <div className="mt-0.5 text-muted">{tip.text}</div>}
                    </li>
                  );
                })}
              </ol>
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}

function CostTools({
  products,
  currency,
  onApply,
  onClose,
}: {
  products: ProductResult[];
  currency: Currency;
  onApply: (c: Record<string, number>) => void;
  onClose: () => void;
}) {
  const [text, setText] = useState("");
  const [percent, setPercent] = useState(35);
  const [onlyEmpty, setOnlyEmpty] = useState(true);
  const [note, setNote] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  function apply(map: Map<string, number>) {
    const matched = matchCosts(map, products);
    const n = Object.keys(matched).length;
    if (n) onApply(matched);
    setNote(n ? `Готово: себестоимость заполнена у ${n} ${plural(n, "товара", "товаров", "товаров")}.` : "Не нашли совпадений по артикулам. Проверьте, что первая колонка — артикул продавца.");
  }

  function fillByPercent() {
    const result: Record<string, number> = {};
    for (const p of products) {
      if (onlyEmpty && p.costPrice != null) continue;
      if (p.netQty <= 0) continue;
      result[p.key] = Math.round((p.revenue / p.netQty) * (percent / 100) * 100) / 100;
    }
    const n = Object.keys(result).length;
    if (n) onApply(result);
    setNote(n ? `Заполнено у ${n} ${plural(n, "товара", "товаров", "товаров")} — это прикидка, уточните цены закупки, когда будет время.` : "Все товары уже заполнены.");
  }

  const c = currency === "BYN" ? "BYN" : "₽";
  return (
    <Card className="mt-4">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="font-bold">Себестоимость для всех товаров сразу</h2>
        <button onClick={onClose} aria-label="Закрыть" className="rounded-lg p-1.5 text-muted hover:bg-background">
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="grid gap-5 lg:grid-cols-3">
        <div>
          <div className="text-sm font-semibold">1. Вставить из Excel</div>
          <p className="mb-2 text-xs text-muted">Скопируйте две колонки — «артикул» и «цена закупки» — и вставьте сюда.</p>
          <textarea
            rows={5}
            className={inputCls}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={"HD-OVR-01\t31\nLG-SPT-02\t16"}
          />
          <div className="mt-2">
            <Button onClick={() => apply(parseCostText(text))} disabled={!text.trim()}>
              Применить
            </Button>
          </div>
        </div>
        <div>
          <div className="text-sm font-semibold">2. Через файл-шаблон</div>
          <p className="mb-2 text-xs text-muted">Скачайте шаблон — артикулы уже вписаны. Заполните колонку «Себестоимость» и загрузите обратно.</p>
          <input
            ref={fileRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            className="hidden"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (f) apply(await parseCostFile(f));
              e.target.value = "";
            }}
          />
          <div className="flex flex-col gap-2">
            <Button variant="secondary" onClick={() => downloadCostTemplate(products)}>
              <Download className="h-4 w-4" /> Скачать шаблон
            </Button>
            <Button variant="secondary" onClick={() => fileRef.current?.click()}>
              <Upload className="h-4 w-4" /> Загрузить заполненный
            </Button>
          </div>
        </div>
        <div>
          <div className="text-sm font-semibold">3. Быстрая прикидка</div>
          <p className="mb-2 text-xs text-muted">Нет цен под рукой? Примем себестоимость как процент от цены продажи — сразу увидите примерную прибыль.</p>
          <div className="flex items-center gap-2">
            <input type="number" className={`${inputCls} w-24`} value={percent} min={1} max={95} onChange={(e) => setPercent(Number(e.target.value) || 0)} />
            <span className="text-sm text-muted">% от цены продажи</span>
          </div>
          <label className="mt-2 flex items-center gap-2 text-sm">
            <input type="checkbox" checked={onlyEmpty} onChange={(e) => setOnlyEmpty(e.target.checked)} />
            Только где не заполнено
          </label>
          <div className="mt-2">
            <Button variant="secondary" onClick={fillByPercent}>
              Заполнить
            </Button>
          </div>
        </div>
      </div>
      {note && (
        <div className="mt-4 flex items-start gap-2 rounded-lg bg-brand-soft p-3 text-sm">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand" /> {note}
        </div>
      )}
      <p className="mt-3 text-xs text-muted">Себестоимость указывается за 1 штуку в {c} и запоминается в браузере.</p>
    </Card>
  );
}

function Alert({ children, soft }: { children: React.ReactNode; soft?: boolean }) {
  return (
    <div className={`flex items-start gap-2 rounded-lg p-3 text-sm ${soft ? "bg-accent-soft text-accent-ink" : "bg-danger-soft text-danger"}`}>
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
  commission: "#9d8fd0",
  logistics: "#6f9fd6",
  storage: "#6aa1a0",
  fines: "#ef7b63",
  acceptance: "#9aa36b",
  ads: "#d08b3e",
  other: "#a39b8b",
  cost: "#8a918c",
  tax: "#b6a16b",
  profit: "#4cc98a",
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
          <YAxis type="category" dataKey="name" width={190} tick={{ fontSize: 12, fill: "#b9c6be" }} axisLine={false} tickLine={false} />
          <Tooltip
            cursor={{ fill: "rgba(255,255,255,0.05)" }}
            formatter={(v: number) => [money(v, currency), "Прибыль"]}
            contentStyle={{ borderRadius: 8, border: "1px solid #232e28", background: "#121a15", color: "#e8efea", fontSize: 13 }}
          />
          <Bar dataKey="profit" radius={[0, 4, 4, 0]}>
            {data.map((d, i) => (
              <Cell key={i} fill={d.profit >= 0 ? "#4cc98a" : "#ef7b63"} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function Breakdown({ p, currency, settings }: { p: ProductResult; currency: Currency; settings: Settings }) {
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
            <span className={`num ${v < 0 ? "text-muted" : "font-semibold"}`}>{money(Math.abs(v) < 0.005 ? 0 : v, currency, 2)}</span>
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
        <AdviceList items={adviceFor(p, settings, (n) => money(n, currency))} />
      </div>
    </div>
  );
}

const ADVICE_STYLE: Record<Advice["tone"], string> = {
  bad: "border-danger/30 bg-danger-soft text-danger",
  warn: "border-accent/40 bg-accent-soft text-accent-ink",
  info: "border-border bg-surface text-foreground",
};

function AdviceList({ items }: { items: Advice[] }) {
  if (items.length === 0)
    return (
      <div className="flex items-start gap-2 rounded-lg bg-brand-soft p-3 text-brand">
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> С этим товаром всё в порядке.
      </div>
    );
  return (
    <div className="flex flex-col gap-2">
      <div className="text-xs font-semibold uppercase text-muted">Что сделать</div>
      {items.map((a) => (
        <div key={a.text} className={`flex items-start gap-2 rounded-lg border p-3 ${ADVICE_STYLE[a.tone]}`}>
          <Lightbulb className="mt-0.5 h-4 w-4 shrink-0" /> {a.text}
        </div>
      ))}
    </div>
  );
}

function EmptyState({ onDemo, onUpload }: { onDemo: () => void; onUpload: () => void }) {
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <h2 className="text-lg font-bold">Как начать — 3 шага, 2 минуты</h2>
        <ol className="mt-3 flex flex-col gap-3 text-sm">
          <li>
            <b>1. Скачайте отчёт из личного кабинета</b> (как именно — ниже).
          </li>
          <li>
            <b>2. Перетащите файл на эту страницу</b> или нажмите «Загрузить отчёт».
            <div className="text-muted">Можно сразу несколько отчётов — WB и Ozon посчитаются вместе. Площадку и валюту определим сами.</div>
          </li>
          <li>
            <b>3. Укажите себестоимость</b> — вставьте списком из Excel или прикиньте процентом от цены.
            <div className="text-muted">Цены закупки запоминаются, вводить их нужно один раз.</div>
          </li>
        </ol>
        <div className="mt-5 grid gap-3 md:grid-cols-2">
          <div className="rounded-lg bg-[#a855f7]/10 p-3 text-sm">
            <div className="font-bold text-[#d8a4ff]">Где взять отчёт Wildberries</div>
            <ol className="mt-1 list-decimal pl-4 text-muted">
              <li>Личный кабинет продавца → «Финансовые отчёты».</li>
              <li>Выберите неделю (или несколько).</li>
              <li>Откройте отчёт → «Детализация» → скачайте в Excel.</li>
            </ol>
          </div>
          <div className="rounded-lg bg-[#3b82f6]/10 p-3 text-sm">
            <div className="font-bold text-[#8fb8ff]">Где взять отчёт Ozon</div>
            <ol className="mt-1 list-decimal pl-4 text-muted">
              <li>Личный кабинет → «Финансы» → «Начисления».</li>
              <li>Выберите период, например прошлый месяц.</li>
              <li>Нажмите «Скачать» → детализация в Excel.</li>
            </ol>
          </div>
        </div>
        <p className="mt-2 text-xs text-muted">Названия разделов в кабинетах иногда меняются — ищите «финансовый отчёт» или «начисления».</p>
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
