"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Calculator, ExternalLink, TrendingDown, TrendingUp } from "lucide-react";
import { Card, PageTitle, inputCls } from "@/components/ui";
import { useStore } from "@/lib/store";
import { calculate, commissionImpact, money } from "@/lib/calc";
import { CHANGES, TAG_LABELS, type ChangeTag, type PlatformChange } from "@/data/changes";

const FILTERS: (ChangeTag | "all")[] = ["all", "wb", "ozon", "by", "commission", "fines", "taxes", "api"];

const TONE = {
  bad: { dot: "bg-danger", label: "Ударит по прибыли", cls: "text-danger" },
  good: { dot: "bg-success", label: "В пользу продавца", cls: "text-success" },
  neutral: { dot: "bg-muted", label: "Важно знать", cls: "text-muted" },
};

export default function NewsPage() {
  const [filter, setFilter] = useState<ChangeTag | "all">("all");
  const list = CHANGES.filter((c) => filter === "all" || c.tags.includes(filter));

  return (
    <div className="mx-auto max-w-4xl">
      <PageTitle
        title="Изменения площадок"
        subtitle="Что поменялось на Wildberries и Ozon в 2026 году — простым языком, с источниками и советом, что делать."
      />
      <div className="mb-5 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`rounded-full px-3 py-1.5 text-sm font-semibold ${
              filter === f ? "bg-brand text-white" : "border border-border bg-surface hover:bg-brand-soft"
            }`}
          >
            {f === "all" ? "Все" : TAG_LABELS[f]}
          </button>
        ))}
      </div>

      <ol className="relative flex flex-col gap-4 border-l-2 border-border pl-5">
        {list.map((c) => (
          <li key={c.id} className="relative">
            <span className={`absolute -left-[27px] top-6 h-3 w-3 rounded-full ring-4 ring-background ${TONE[c.tone].dot}`} />
            <ChangeCard c={c} />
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

function ChangeCard({ c }: { c: PlatformChange }) {
  const [open, setOpen] = useState(false);
  const tone = TONE[c.tone];
  return (
    <Card>
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="font-semibold text-muted">
          {new Date(c.date).toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" })}
        </span>
        <span className={`font-semibold ${tone.cls}`}>· {tone.label}</span>
        <span className="ml-auto flex flex-wrap gap-1">
          {c.tags.map((t) => (
            <span key={t} className="rounded bg-background px-1.5 py-0.5 font-medium text-muted">{TAG_LABELS[t]}</span>
          ))}
        </span>
      </div>
      <h2 className="mt-2 text-lg font-bold">{c.title}</h2>
      <p className="mt-2 text-sm">{c.summary}</p>
      <div className="mt-3 rounded-lg bg-brand-soft p-3 text-sm">
        <b>Что делать:</b> {c.todo}
      </div>
      {c.caveat && (
        <div className="mt-2 flex items-start gap-2 text-xs text-[#6b4700]">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {c.caveat}
        </div>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-3 text-xs">
        {c.sources.map((s) => (
          <a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-brand hover:underline">
            {s.label} <ExternalLink className="h-3 w-3" />
          </a>
        ))}
        {c.impact && (
          <button
            onClick={() => setOpen(!open)}
            className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90"
          >
            <Calculator className="h-3.5 w-3.5" /> {open ? "Скрыть расчёт" : "Посчитать для моих товаров"}
          </button>
        )}
      </div>
      {open && c.impact && <Impact impact={c.impact} />}
    </Card>
  );
}

function Impact({ impact }: { impact: NonNullable<PlatformChange["impact"]> }) {
  const { ready, reports, costs, settings } = useStore();
  const [delta, setDelta] = useState(impact.deltaPp);
  const { products } = useMemo(() => calculate(reports, costs, settings), [reports, costs, settings]);
  const r = useMemo(() => commissionImpact(products, impact.marketplace, delta, settings), [products, impact.marketplace, delta, settings]);
  const cur = settings.currency;
  const mpName = impact.marketplace === "wb" ? "Wildberries" : "Ozon";

  if (!ready) return null;
  if (r.rows.length === 0)
    return (
      <div className="mt-4 rounded-lg border border-dashed border-border p-4 text-sm">
        Чтобы посчитать влияние, загрузите отчёт {mpName} в модуле «Прибыль» (или нажмите там «Посмотреть на демо-данных»).{" "}
        <Link href="/app/profit" className="font-semibold text-brand hover:underline">Открыть «Прибыль» →</Link>
      </div>
    );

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
        <div className="mt-3 rounded-lg bg-danger-soft p-3 text-sm text-danger">
          Уйдут в минус: {r.flips.map((f) => f.p.name || f.p.sku).join(", ")}.
        </div>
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
