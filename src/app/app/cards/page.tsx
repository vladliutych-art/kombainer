"use client";

import { useState } from "react";
import { Sparkles, Wand2 } from "lucide-react";
import { Button, Card, Field, PageTitle, inputCls } from "@/components/ui";
import { CopyButton, ErrorNote, HistoryList, StatusNote, callAi, newId } from "@/components/ai";
import { useStore } from "@/lib/store";
import { OZON_TITLE_MAX, WB_TITLE_MAX, type CardInput, type CardOutput } from "@/lib/ai/schemas";

const EMPTY: CardInput = { marketplace: "both", name: "", category: "", specs: "", benefits: "", audience: "" };

const EXAMPLE: CardInput = {
  marketplace: "both",
  name: "Худи оверсайз с начёсом",
  category: "Худи женское",
  specs: "Хлопок 80%, полиэстер 20%\nПлотность 320 г/м²\nРазмеры 42–52\nЦвета: молочный, графит, шалфей\nКапюшон с двойным слоем, карман-кенгуру",
  benefits: "Тёплое, но не жаркое\nНе скатывается после стирок\nСвободный крой скрывает недостатки фигуры",
  audience: "девушки 18–35, для прогулок, учёбы и дома",
};

export default function CardsPage() {
  const { history, addHistory, removeHistory } = useStore();
  const [input, setInput] = useState<CardInput>(EMPTY);
  const [result, setResult] = useState<{ data: CardOutput; demo: boolean; remaining: number | null } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const set = (k: keyof CardInput) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setInput({ ...input, [k]: e.target.value });

  async function generate() {
    if (input.name.trim().length < 2) {
      setError("Укажите название товара.");
      return;
    }
    setBusy(true);
    setError(null);
    const res = await callAi<CardOutput>("/api/ai/card", input);
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setResult({ data: res.data, demo: res.demo, remaining: res.remaining });
    addHistory({ id: newId(), kind: "card", createdAt: new Date().toISOString(), title: input.name, demo: res.demo, input, output: res.data });
  }

  const cardHistory = history.filter((h) => h.kind === "card");
  const showWb = input.marketplace !== "ozon";
  const showOzon = input.marketplace !== "wb";

  return (
    <div className="mx-auto max-w-7xl">
      <PageTitle
        title="Карточки"
        subtitle="Опишите товар своими словами — ИИ напишет заголовок, продающее описание, преимущества и поисковые запросы по правилам WB и Ozon."
      />
      <div className="grid gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-5">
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
          <div className="mt-5 flex flex-wrap gap-2">
            <Button onClick={generate} disabled={busy}>
              <Wand2 className="h-4 w-4" /> {busy ? "Пишем карточку…" : "Создать карточку"}
            </Button>
            <Button variant="ghost" onClick={() => setInput(EXAMPLE)}>
              <Sparkles className="h-4 w-4" /> Заполнить примером
            </Button>
          </div>
        </Card>

        <div className="flex flex-col gap-4 lg:col-span-7">
          {error && <ErrorNote text={error} />}
          {result ? (
            <>
              <StatusNote demo={result.demo} remaining={result.remaining} />
              {showWb && <TitleBlock label="Заголовок Wildberries" text={result.data.titleWb} max={WB_TITLE_MAX} />}
              {showOzon && <TitleBlock label="Заголовок Ozon" text={result.data.titleOzon} max={OZON_TITLE_MAX} />}
              <Card>
                <BlockHead label="Описание" text={result.data.description} extra={`${result.data.description.length} симв.`} />
                <p className="whitespace-pre-line text-sm leading-relaxed">{result.data.description}</p>
              </Card>
              <div className="grid gap-4 md:grid-cols-2">
                <Card>
                  <BlockHead label="Преимущества для инфографики" text={result.data.benefits.join("\n")} />
                  <ul className="flex flex-col gap-1.5 text-sm">
                    {result.data.benefits.map((b) => (
                      <li key={b} className="rounded-md bg-brand-soft px-3 py-1.5">{b}</li>
                    ))}
                  </ul>
                </Card>
                <Card>
                  <BlockHead label="Поисковые запросы" text={result.data.keywords.join(", ")} />
                  <div className="flex flex-wrap gap-1.5">
                    {result.data.keywords.map((k) => (
                      <span key={k} className="rounded-full border border-border px-2.5 py-1 text-xs">{k}</span>
                    ))}
                  </div>
                </Card>
              </div>
            </>
          ) : (
            <Card className="grid min-h-[240px] place-items-center text-center">
              <div className="max-w-sm text-sm text-muted">
                <Wand2 className="mx-auto mb-3 h-8 w-8 text-brand" />
                Заполните данные о товаре слева и нажмите «Создать карточку». Не знаете, с чего начать — нажмите «Заполнить примером».
              </div>
            </Card>
          )}
          <HistoryList
            items={cardHistory}
            onRemove={removeHistory}
            onOpen={(h) => {
              if (h.kind !== "card") return;
              setInput(h.input);
              setResult({ data: h.output, demo: h.demo, remaining: null });
              setError(null);
            }}
          />
        </div>
      </div>
    </div>
  );
}

function BlockHead({ label, text, extra }: { label: string; text: string; extra?: string }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-2">
      <h3 className="font-bold">
        {label} {extra && <span className="text-xs font-normal text-muted">· {extra}</span>}
      </h3>
      <CopyButton text={text} />
    </div>
  );
}

function TitleBlock({ label, text, max }: { label: string; text: string; max: number }) {
  const over = text.length > max;
  return (
    <Card>
      <BlockHead label={label} text={text} />
      <p className="text-lg font-semibold">{text}</p>
      <p className={`mt-1 text-xs ${over ? "font-semibold text-danger" : "text-muted"}`}>
        {text.length} / {max} символов{over && " — длиннее лимита площадки, сократите"}
      </p>
    </Card>
  );
}
