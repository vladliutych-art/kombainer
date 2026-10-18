"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2, ClipboardCheck, Download, Minimize2, RefreshCw, Sparkles, Wand2, Heart } from "lucide-react";
import { Button, Card, Field, PageTitle, inputCls } from "@/components/ui";
import { CopyButton, ErrorNote, HistoryList, StatusNote, callAi, newId } from "@/components/ai";
import { useStore } from "@/lib/store";
import { lintText } from "@/lib/cardLint";
import {
  OZON_TITLE_MAX,
  WB_TITLE_MAX,
  type CardBlock,
  type CardInput,
  type CardOutput,
  type RewriteOutput,
} from "@/lib/ai/schemas";

const EMPTY: CardInput = { marketplace: "both", name: "", category: "", specs: "", benefits: "", audience: "", raw: "" };

const EXAMPLE_FULL: CardInput = {
  ...EMPTY,
  name: "Худи оверсайз с начёсом",
  category: "Худи женское",
  specs: "Хлопок 80%, полиэстер 20%\nПлотность 320 г/м²\nРазмеры 42–52\nЦвета: молочный, графит, шалфей\nКапюшон с двойным слоем, карман-кенгуру",
  benefits: "Тёплое, но не жаркое\nНе скатывается после стирок\nСвободный крой скрывает недостатки фигуры",
  audience: "девушки 18–35, для прогулок, учёбы и дома",
};

const EXAMPLE_RAW = `Худи женское оверсайз с начесом, арт. HD-OVR-01
Состав: хлопок 80%, полиэстер 20%. Плотность 320 г/м2. Размерный ряд 42-52.
Цвета молочный, графит, шалфей. Капюшон двойной, карман кенгуру.
Не скатывается после стирки, свободный крой. Подойдет для прогулок и дома.`;

const EMPTY_CARD: CardOutput = { titleWb: "", titleOzon: "", description: "", benefits: [], keywords: [] };

type Action = "rewrite" | "shorter" | "emotional";

interface Result {
  data: CardOutput;
  demo: boolean;
  remaining: number | null;
  locked?: boolean;
  manual?: boolean;
}

export default function CardsPage() {
  const { history, addHistory, removeHistory } = useStore();
  const [mode, setMode] = useState<"quick" | "full">("quick");
  const [input, setInput] = useState<CardInput>(EMPTY);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [busyBlock, setBusyBlock] = useState<CardBlock | null>(null);

  const set = (k: keyof CardInput) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setInput({ ...input, [k]: e.target.value });

  async function generate() {
    const body: CardInput = mode === "quick" ? { ...EMPTY, marketplace: input.marketplace, raw: input.raw } : { ...input, raw: "" };
    if (mode === "quick" ? body.raw.trim().length < 20 : body.name.trim().length < 2) {
      setError(mode === "quick" ? "Вставьте хотя бы пару предложений о товаре." : "Укажите название товара.");
      return;
    }
    setBusy(true);
    setError(null);
    const res = await callAi<CardOutput>("/api/ai/card", body);
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setResult({ data: res.data, demo: res.demo, remaining: res.remaining, locked: res.locked });
    const title = body.name || body.raw.split("\n")[0].slice(0, 60);
    addHistory({ id: newId(), kind: "card", createdAt: new Date().toISOString(), title, demo: res.demo, input: body, output: res.data });
  }

  async function improve(block: CardBlock, action: Action) {
    if (!result) return;
    const current = Array.isArray(result.data[block]) ? (result.data[block] as string[]).join("\n") : (result.data[block] as string);
    if (!current.trim()) return;
    setBusyBlock(block);
    setError(null);
    const res = await callAi<RewriteOutput>("/api/ai/rewrite", {
      block,
      action,
      current,
      name: input.name || input.raw.split("\n")[0].slice(0, 200),
      marketplace: input.marketplace,
    });
    setBusyBlock(null);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    update(block, res.data.value);
    setResult((r) => (r ? { ...r, demo: res.demo, locked: res.locked, remaining: res.remaining ?? r.remaining } : r));
  }

  function update(block: CardBlock, value: string) {
    setResult((r) => {
      if (!r) return r;
      const v = block === "benefits" || block === "keywords" ? value.split("\n").map((x) => x.replace(/^[-•*\d.)\s]+/, "").trim()).filter(Boolean) : value;
      return { ...r, data: { ...r.data, [block]: v } };
    });
  }

  const showWb = input.marketplace !== "ozon";
  const showOzon = input.marketplace !== "wb";
  const d = result?.data;
  const allText = d
    ? [
        showWb && d.titleWb && `Заголовок WB:\n${d.titleWb}`,
        showOzon && d.titleOzon && `Заголовок Ozon:\n${d.titleOzon}`,
        d.description && `Описание:\n${d.description}`,
        d.benefits.length && `Преимущества:\n${d.benefits.map((b) => `— ${b}`).join("\n")}`,
        d.keywords.length && `Поисковые запросы:\n${d.keywords.join(", ")}`,
      ]
        .filter(Boolean)
        .join("\n\n")
    : "";

  function download() {
    const blob = new Blob([allText], { type: "text/plain;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `kartochka-${(input.name || "tovar").replace(/[^\p{L}\p{N}]+/gu, "-").slice(0, 40)}.txt`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  return (
    <div className="mx-auto max-w-7xl">
      <PageTitle
        title="Карточки"
        subtitle="Вставьте всё, что знаете о товаре, — ИИ напишет заголовки, описание, преимущества и поисковые запросы по правилам WB и Ozon. Любой блок можно поправить или переписать."
      />
      <div className="grid gap-5 lg:grid-cols-12">
        <Card className="h-fit min-w-0 lg:col-span-5">
          <div className="mb-4 flex gap-2">
            {(["both", "wb", "ozon"] as const).map((mp) => (
              <button
                key={mp}
                onClick={() => setInput({ ...input, marketplace: mp })}
                className={`flex-1 rounded-lg py-2 text-sm font-semibold ${input.marketplace === mp ? "bg-brand text-white" : "border border-border hover:bg-brand-soft"}`}
              >
                {mp === "both" ? "WB + Ozon" : mp === "wb" ? "Wildberries" : "Ozon"}
              </button>
            ))}
          </div>

          <div className="mb-4 flex rounded-lg border border-border p-0.5 text-sm">
            {(["quick", "full"] as const).map((m) => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className={`min-w-0 flex-1 rounded-md px-1 py-1.5 text-xs font-semibold sm:text-sm ${mode === m ? "bg-brand-soft text-brand" : "text-muted hover:text-foreground"}`}
              >
                {m === "quick" ? "Быстро: одним текстом" : "Подробно: по полям"}
              </button>
            ))}
          </div>

          {mode === "quick" ? (
            <Field label="Всё о товаре" hint="Вставьте описание поставщика, текст с сайта или свои заметки — ИИ сам разберётся.">
              <textarea rows={10} className={inputCls} value={input.raw} onChange={set("raw")} placeholder={EXAMPLE_RAW} />
            </Field>
          ) : (
            <div className="flex flex-col gap-4">
              <Field label="Название товара *">
                <input className={inputCls} value={input.name} onChange={set("name")} placeholder="Например: Худи оверсайз с начёсом" />
              </Field>
              <Field label="Категория">
                <input className={inputCls} value={input.category} onChange={set("category")} placeholder="Худи женское" />
              </Field>
              <Field label="Характеристики" hint="Каждая с новой строки: состав, размеры, цвета, комплектация">
                <textarea rows={5} className={inputCls} value={input.specs} onChange={set("specs")} />
              </Field>
              <Field label="Преимущества" hint="Чем ваш товар лучше — своими словами">
                <textarea rows={3} className={inputCls} value={input.benefits} onChange={set("benefits")} />
              </Field>
              <Field label="Для кого">
                <input className={inputCls} value={input.audience} onChange={set("audience")} placeholder="Кто покупает и зачем" />
              </Field>
            </div>
          )}

          <div className="mt-5 flex flex-wrap gap-2">
            <Button onClick={generate} disabled={busy}>
              <Wand2 className="h-4 w-4" /> {busy ? "Пишем карточку… (10–20 сек)" : "Создать карточку"}
            </Button>
            <Button variant="ghost" onClick={() => (mode === "quick" ? setInput({ ...input, raw: EXAMPLE_RAW }) : setInput({ ...EXAMPLE_FULL, marketplace: input.marketplace }))}>
              <Sparkles className="h-4 w-4" /> Пример
            </Button>
          </div>
          <button
            onClick={() => {
              setResult({ data: EMPTY_CARD, demo: false, remaining: null, manual: true });
              setError(null);
            }}
            className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-brand hover:underline"
          >
            <ClipboardCheck className="h-4 w-4" /> Уже есть текст? Проверить свою карточку на нарушения
          </button>
        </Card>

        <div className="flex min-w-0 flex-col gap-4 lg:col-span-7">
          {error && <ErrorNote text={error} />}
          {result && d ? (
            <>
              {!result.manual && <StatusNote demo={result.demo} remaining={result.remaining} locked={result.locked} />}
              {result.manual && (
                <div className="rounded-lg bg-brand-soft p-3 text-sm">Вставьте свои тексты в блоки ниже — проверка на нарушения сработает сразу и бесплатно.</div>
              )}
              <div className="flex flex-wrap justify-end gap-2">
                <CopyButton text={allText} label="Скопировать всё" />
                <button
                  onClick={download}
                  className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 py-1 text-xs font-semibold hover:bg-brand-soft"
                >
                  <Download className="h-3.5 w-3.5" /> Скачать .txt
                </button>
              </div>
              {showWb && (
                <Block label="Заголовок Wildberries" value={d.titleWb} maxLen={WB_TITLE_MAX} onChange={(v) => update("titleWb", v)}
                  actions={["rewrite", "shorter"]} busy={busyBlock === "titleWb"} onAction={(a) => improve("titleWb", a)} />
              )}
              {showOzon && (
                <Block label="Заголовок Ozon" value={d.titleOzon} maxLen={OZON_TITLE_MAX} onChange={(v) => update("titleOzon", v)}
                  actions={["rewrite", "shorter"]} busy={busyBlock === "titleOzon"} onAction={(a) => improve("titleOzon", a)} />
              )}
              <Block label="Описание" value={d.description} rows={12} counter onChange={(v) => update("description", v)}
                actions={["rewrite", "shorter", "emotional"]} busy={busyBlock === "description"} onAction={(a) => improve("description", a)} />
              <div className="grid gap-4 md:grid-cols-2">
                <Block label="Преимущества для инфографики" hint="По одному на строку" value={d.benefits.join("\n")} rows={6}
                  onChange={(v) => update("benefits", v)} actions={["rewrite"]} busy={busyBlock === "benefits"} onAction={(a) => improve("benefits", a)} />
                <Block label="Поисковые запросы" hint="По одному на строку" value={d.keywords.join("\n")} rows={6}
                  onChange={(v) => update("keywords", v)} actions={["rewrite"]} busy={busyBlock === "keywords"} onAction={(a) => improve("keywords", a)} copyValue={d.keywords.join(", ")} />
              </div>
            </>
          ) : (
            <Card className="grid min-h-[240px] place-items-center text-center">
              <div className="max-w-sm text-sm text-muted">
                <Wand2 className="mx-auto mb-3 h-8 w-8 text-brand" />
                Вставьте текст о товаре слева и нажмите «Создать карточку». Нет текста под рукой — нажмите «Пример».
              </div>
            </Card>
          )}
          <HistoryList
            items={history.filter((h) => h.kind === "card")}
            onRemove={removeHistory}
            onOpen={(h) => {
              if (h.kind !== "card") return;
              const restored = { ...EMPTY, ...h.input };
              setInput(restored);
              setMode(restored.raw ? "quick" : "full");
              setResult({ data: h.output, demo: h.demo, remaining: null });
              setError(null);
            }}
          />
        </div>
      </div>
    </div>
  );
}

const ACTION_UI: Record<Action, { label: string; Icon: React.ComponentType<{ className?: string }> }> = {
  rewrite: { label: "Другой вариант", Icon: RefreshCw },
  shorter: { label: "Короче", Icon: Minimize2 },
  emotional: { label: "Живее", Icon: Heart },
};

function Block({
  label,
  hint,
  value,
  onChange,
  maxLen,
  rows,
  counter,
  actions,
  busy,
  onAction,
  copyValue,
}: {
  label: string;
  hint?: string;
  value: string;
  onChange: (v: string) => void;
  maxLen?: number;
  rows?: number;
  counter?: boolean;
  actions: Action[];
  busy: boolean;
  onAction: (a: Action) => void;
  copyValue?: string;
}) {
  const issues = lintText(value, maxLen);
  const multiline = !!rows;
  return (
    <Card>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-bold">
          {label}{" "}
          {(maxLen || counter) && (
            <span className={`text-xs font-normal ${maxLen && value.length > maxLen ? "text-danger" : "text-muted"}`}>
              · {value.length}
              {maxLen ? ` / ${maxLen}` : ""} симв.
            </span>
          )}
          {hint && <span className="text-xs font-normal text-muted"> · {hint}</span>}
        </h3>
        <div className="flex flex-wrap gap-1.5">
          {actions.map((a) => {
            const { label: l, Icon } = ACTION_UI[a];
            return (
              <button
                key={a}
                disabled={busy || !value.trim()}
                onClick={() => onAction(a)}
                className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs font-semibold hover:bg-brand-soft disabled:opacity-50"
              >
                <Icon className="h-3.5 w-3.5" /> {busy ? "…" : l}
              </button>
            );
          })}
          <CopyButton text={copyValue ?? value} />
        </div>
      </div>
      {multiline ? (
        <textarea rows={rows} className={`${inputCls} leading-relaxed`} value={value} onChange={(e) => onChange(e.target.value)} disabled={busy} />
      ) : (
        <input className={`${inputCls} text-base font-semibold`} value={value} onChange={(e) => onChange(e.target.value)} disabled={busy} />
      )}
      {value.trim() &&
        (issues.length ? (
          <ul className="mt-2 flex flex-col gap-1 text-xs">
            {issues.map((i) => (
              <li key={i.text} className={`flex items-start gap-1.5 ${i.level === "error" ? "text-danger" : "text-[#8a5a00]"}`}>
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {i.text}
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-2 flex items-center gap-1.5 text-xs text-success">
            <CheckCircle2 className="h-3.5 w-3.5" /> Нарушений не найдено
          </div>
        ))}
    </Card>
  );
}
