"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Calculator, CheckCheck, ExternalLink, ListChecks, TrendingDown, TrendingUp } from "lucide-react";
import { Button, Card, PageTitle, inputCls } from "@/components/ui";
import { useStore } from "@/lib/store";
import { calculate, commissionImpact, fineImpact, money } from "@/lib/calc";
import { impactCost, isRelevant } from "@/lib/news";
import { CHANGES, TAG_LABELS, type ChangeTag, type PlatformChange } from "@/data/changes";

const FILTERS: (ChangeTag | "all")[] = ["all", "wb", "ozon", "by", "commission", "fines", "taxes", "logistics", "api"];

const TONE = {
  bad: { dot: "bg-danger", label: "Ударит по прибыли", cls: "text-danger" },
  good: { dot: "bg-success", label: "В пользу продавца", cls: "text-success" },
  neutral: { dot: "bg-muted", label: "Важно знать", cls: "text-muted" },
};

export default function NewsPage() {
  const { ready, settings, reports, costs, newsRead, markRead, newsTodo, toggleTodo } = useStore();
  const [filter, setFilter] = useState<ChangeTag | "all">("all");
  const [onlyMine, setOnlyMine] = useState(true);
  const { products } = useMemo(() => calculate(reports, costs, settings), [reports, costs, settings]);
  const cur = settings.currency;

  const mine = CHANGES.filter((c) => isRelevant(c, settings.country, reports));
  const base = onlyMine ? mine : CHANGES;
  const list = base.filter((c) => filter === "all" || c.tags.includes(filter));
  const unread = mine.filter((c) => !newsRead.includes(c.id));

  const hits = mine
    .filter((c) => c.tone === "bad")
    .map((c) => ({ c, cost: impactCost(c, products, settings) }))
    .filter((x) => x.cost != null && x.cost > 0);
  const totalHit = hits.reduce((a, x) => a + (x.cost ?? 0), 0);

  if (!ready) return <div className="text-muted">Загрузка…</div>;

  const todos = mine.filter((c) => c.tone !== "good" || c.impact);
  const todoDone = todos.filter((c) => newsTodo.includes(c.id)).length;

  return (
    <div className="mx-auto max-w-6xl">
      <PageTitle
        title="Изменения площадок"
        subtitle="Что поменялось на Wildberries и Ozon — простым языком, с источниками, расчётом по вашим товарам и списком дел."
        actions={
          unread.length > 0 && (
            <Button variant="secondary" onClick={() => markRead(mine.map((c) => c.id))}>
              <CheckCheck className="h-4 w-4" /> Отметить все прочитанными
            </Button>
          )
        }
      />

      {/* На телефоне итоги компактнее: две плашки в ряд, «Бьёт по прибыли» — строкой ниже */}
      <div className="mb-5 grid grid-cols-2 gap-2 md:grid-cols-3 md:gap-4">
        <Card className="max-md:p-3!">
          <div className="text-xs font-semibold uppercase text-muted">Касается вас</div>
          <div className="mt-1 text-xl font-extrabold md:text-2xl">{mine.length} изменений</div>
          <div className="hidden text-sm text-muted md:block">
            {settings.country === "BY" ? "Беларусь" : "Россия"}
            {reports.length ? ` · ${Array.from(new Set(reports.map((r) => (r.marketplace === "wb" ? "WB" : "Ozon")))).join(" и ")} по вашим отчётам` : " · все площадки"}
          </div>
          {unread.length > 0 && <div className="mt-2 inline-block rounded-full bg-danger px-2 py-0.5 text-xs font-bold text-white">Новых: {unread.length}</div>}
        </Card>
        <Card className={`order-last col-span-2 max-md:p-3! md:order-none md:col-span-1 ${totalHit > 0 ? "border-danger/30" : ""}`}>
          <div className="text-xs font-semibold uppercase text-muted">Бьёт по прибыли</div>
          {reports.length ? (
            <>
              <div className="num mt-1 text-xl font-extrabold text-danger md:text-2xl">≈ −{money(totalHit, cur)}</div>
              <div className="text-sm text-muted">
                {hits.length} {hits.length === 1 ? "изменение" : "изменения"} — за период ваших отчётов, при обычных настройках расчёта
              </div>
            </>
          ) : (
            <div className="mt-1 text-sm text-muted">
              Загрузите отчёт в «Прибыли», и мы посчитаем, во сколько вам обходятся изменения.{" "}
              <Link href="/app/profit" className="font-semibold text-brand hover:underline">
                Открыть «Прибыль» →
              </Link>
            </div>
          )}
        </Card>
        <Card className="max-md:p-3!">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase text-muted">
            <ListChecks className="h-4 w-4" /> Список дел
          </div>
          <div className="mt-1 text-xl font-extrabold md:text-2xl">
            {todoDone} из {todos.length}
          </div>
          <div className="mt-2 h-2 rounded-full bg-background">
            <div className="h-2 rounded-full bg-success" style={{ width: `${todos.length ? (todoDone / todos.length) * 100 : 0}%` }} />
          </div>
          <div className="mt-1 hidden text-xs text-muted md:block">Отмечайте «Сделано» в карточках ниже</div>
        </Card>
      </div>

      <div className="mb-5 flex flex-wrap items-center gap-2">
        <label className="mr-2 flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1.5 text-sm font-semibold">
          <input type="checkbox" checked={onlyMine} onChange={(e) => setOnlyMine(e.target.checked)} />
          Только то, что касается меня
        </label>
        {FILTERS.map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`rounded-full px-3 py-1.5 text-sm font-semibold ${filter === f ? "bg-brand text-white" : "border border-border bg-surface hover:bg-brand-soft"}`}
          >
            {f === "all" ? "Все" : TAG_LABELS[f]}
          </button>
        ))}
      </div>

      <ol className="relative flex flex-col gap-4 border-l-2 border-border pl-5">
        {list.map((c) => (
          <li key={c.id} className="relative">
            <span className={`absolute -left-[27px] top-6 h-3 w-3 rounded-full ring-4 ring-background ${TONE[c.tone].dot}`} />
            <ChangeCard
              c={c}
              isNew={!newsRead.includes(c.id) && mine.includes(c)}
              done={newsTodo.includes(c.id)}
              onRead={() => markRead([c.id])}
              onToggleDone={() => {
                toggleTodo(c.id);
                markRead([c.id]);
              }}
            />
          </li>
        ))}
        {list.length === 0 && <p className="text-sm text-muted">Нет изменений по этому фильтру.</p>}
      </ol>

      <p className="mt-6 text-xs text-muted">
        Лента обновляется вручную по открытым источникам. Перед важными решениями сверяйтесь с официальной офертой площадки.
      </p>
    </div>
  );
}

function ChangeCard({ c, isNew, done, onRead, onToggleDone }: { c: PlatformChange; isNew: boolean; done: boolean; onRead: () => void; onToggleDone: () => void }) {
  const [open, setOpen] = useState(false);
  const tone = TONE[c.tone];
  return (
    <Card className={isNew ? "border-accent ring-2 ring-accent/20" : ""}>
      <div className="flex flex-wrap items-center gap-2 text-xs">
        {isNew && <span className="rounded-full bg-accent px-2 py-0.5 font-bold text-[#3b2a17]">Новое</span>}
        <span className="font-semibold text-muted">
          {new Date(c.date).toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" })}
        </span>
        <span className={`font-semibold ${tone.cls}`}>· {tone.label}</span>
        <span className="ml-auto flex flex-wrap gap-1">
          {c.tags.map((t) => (
            <span key={t} className="rounded bg-background px-1.5 py-0.5 font-medium text-muted">
              {TAG_LABELS[t]}
            </span>
          ))}
        </span>
      </div>
      <h2 className="mt-2 text-lg font-bold">{c.title}</h2>
      <p className="mt-2 text-sm">{c.summary}</p>
      <label className={`mt-3 flex cursor-pointer items-start gap-3 rounded-lg p-3 text-sm ${done ? "bg-brand-soft/50 text-muted line-through" : "bg-brand-soft"}`}>
        <input type="checkbox" className="mt-1" checked={done} onChange={onToggleDone} />
        <span>
          <b className="no-underline">Что сделать:</b> {c.todo}
        </span>
      </label>
      {c.caveat && (
        <div className="mt-2 flex items-start gap-2 text-xs text-accent-ink">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {c.caveat}
        </div>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-3 text-xs">
        {c.sources.map((s) => (
          <a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-brand hover:underline">
            {s.label} <ExternalLink className="h-3 w-3" />
          </a>
        ))}
        {isNew && (
          <button onClick={onRead} className="text-muted underline">
            Прочитано
          </button>
        )}
        {c.impact && (
          <button
            onClick={() => {
              setOpen(!open);
              onRead();
            }}
            className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90"
          >
            <Calculator className="h-3.5 w-3.5" /> {open ? "Скрыть расчёт" : "Посчитать для моих товаров"}
          </button>
        )}
      </div>
      {open && c.impact && (c.impact.kind === "commission" ? <CommissionImpact impact={c.impact} /> : <FineImpact impact={c.impact} />)}
    </Card>
  );
}

function useProducts() {
  const { reports, costs, settings } = useStore();
  return { ...useMemo(() => calculate(reports, costs, settings), [reports, costs, settings]), settings };
}

function NoData({ mp }: { mp: string }) {
  return (
    <div className="mt-4 rounded-lg border border-dashed border-border p-4 text-sm">
      Чтобы посчитать влияние, загрузите отчёт {mp} в модуле «Прибыль» (или нажмите там «Посмотреть на демо-данных»).{" "}
      <Link href="/app/profit" className="font-semibold text-brand hover:underline">
        Открыть «Прибыль» →
      </Link>
    </div>
  );
}

function CommissionImpact({ impact }: { impact: Extract<NonNullable<PlatformChange["impact"]>, { kind: "commission" }> }) {
  const { products, settings } = useProducts();
  const [delta, setDelta] = useState(impact.deltaPp);
  const r = useMemo(() => commissionImpact(products, impact.marketplace, delta, settings), [products, impact.marketplace, delta, settings]);
  const cur = settings.currency;
  const mpName = impact.marketplace === "wb" ? "Wildberries" : "Ozon";
  if (r.rows.length === 0) return <NoData mp={mpName} />;
  const worse = r.extra > 0;
  return (
    <div className="mt-4 rounded-lg border border-border bg-background p-4">
      <div className="flex flex-wrap items-end gap-4">
        <label className="flex flex-col gap-1 text-xs font-semibold">
          {impact.label}
          <input type="number" step="0.5" className={`${inputCls} w-28`} value={delta} onChange={(e) => setDelta(parseFloat(e.target.value) || 0)} />
        </label>
        <div className="text-xs text-muted">Считаем по загруженным отчётам {mpName} за тот же период.</div>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <Metric label="Прибыль сейчас" value={money(r.before, cur)} />
        <Metric
          label={worse ? "Дополнительно уйдёт площадке" : "Останется у вас дополнительно"}
          value={money(Math.abs(r.extra), cur)}
          tone={worse ? "bad" : "good"}
          icon={worse ? <TrendingDown className="h-4 w-4" /> : <TrendingUp className="h-4 w-4" />}
        />
        <Metric label="Прибыль после изменения" value={money(r.after, cur)} tone={r.after < 0 ? "bad" : undefined} />
      </div>
      {r.flips.length > 0 && (
        <div className="mt-3 rounded-lg bg-danger-soft p-3 text-sm text-danger">Уйдут в минус: {r.flips.map((f) => f.p.name || f.p.sku).join(", ")}.</div>
      )}
      <table className="mt-3 w-full text-sm">
        <thead className="text-left text-xs uppercase text-muted">
          <tr>
            <th className="py-1.5">Товар</th>
            <th className="py-1.5 text-right">Было</th>
            <th className="py-1.5 text-right">Станет</th>
          </tr>
        </thead>
        <tbody>
          {r.rows.map(({ p, newProfit }) => (
            <tr key={p.key} className="border-t border-border">
              <td className="py-1.5">{p.name || p.sku}</td>
              <td className="num py-1.5 text-right text-muted">{money(p.profit, cur)}</td>
              <td className={`num py-1.5 text-right font-semibold ${newProfit < 0 ? "text-danger" : "text-success"}`}>{money(newProfit, cur)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function FineImpact({ impact }: { impact: Extract<NonNullable<PlatformChange["impact"]>, { kind: "fine" }> }) {
  const { products, settings } = useProducts();
  const [share, setShare] = useState(impact.sharePct);
  const [fine, setFine] = useState(impact.finePct);
  const r = fineImpact(products, impact.marketplace, fine, share);
  const cur = settings.currency;
  const mpName = impact.marketplace === "wb" ? "Wildberries" : "Ozon";
  if (!r.hasData) return <NoData mp={mpName} />;
  return (
    <div className="mt-4 rounded-lg border border-border bg-background p-4">
      <div className="flex flex-wrap items-end gap-4">
        <label className="flex flex-col gap-1 text-xs font-semibold">
          {impact.label}
          <input type="number" step="1" min={0} max={100} className={`${inputCls} w-28`} value={share} onChange={(e) => setShare(parseFloat(e.target.value) || 0)} />
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold">
          Штраф, % от цены
          <input type="number" step="0.5" min={0} className={`${inputCls} w-28`} value={fine} onChange={(e) => setFine(parseFloat(e.target.value) || 0)} />
        </label>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <Metric label={`Продажи ${mpName} за период`} value={money(r.revenue, cur)} />
        <Metric label="Уйдёт на штрафы" value={money(r.extra, cur)} tone={r.extra > 0 ? "bad" : undefined} icon={<TrendingDown className="h-4 w-4" />} />
        <Metric label="Прибыль после штрафов" value={money(r.after, cur)} tone={r.after < 0 ? "bad" : undefined} />
      </div>
      <p className="mt-3 text-xs text-muted">Отгружайте заказы вовремя — каждый процент опозданий стоит вам примерно {money((r.revenue * fine) / 10000, cur)} за период.</p>
    </div>
  );
}

function Metric({ label, value, tone, icon }: { label: string; value: string; tone?: "good" | "bad"; icon?: React.ReactNode }) {
  return (
    <div className="rounded-lg bg-surface p-3">
      <div className="text-xs text-muted">{label}</div>
      <div className={`num mt-1 flex items-center gap-1.5 text-lg font-extrabold ${tone === "bad" ? "text-danger" : tone === "good" ? "text-success" : ""}`}>
        {icon} {value}
      </div>
    </div>
  );
}
