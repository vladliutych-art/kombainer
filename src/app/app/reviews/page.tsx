"use client";

import { useMemo, useState } from "react";
import { MessageSquareText, Sparkles, Star } from "lucide-react";
import { Button, Card, Field, PageTitle, inputCls } from "@/components/ui";
import { CopyButton, ErrorNote, HistoryList, StatusNote, callAi, newId } from "@/components/ai";
import { useStore } from "@/lib/store";
import { MAX_REVIEWS, type ReviewsInput, type ReviewsOutput } from "@/lib/ai/schemas";

interface Draft {
  text: string;
  rating: number;
}

const EXAMPLE = `5 Худи просто супер! Мягкое, тёплое, сидит идеально. Беру второе в другом цвете.

2 Пришло с затяжкой на рукаве, очень расстроилась. Ждала неделю.

4 Хорошее качество, но размер маломерит, брала M — впритык.

1 Цвет совсем не как на фото, вместо шалфея какой-то серый.`;

/** Делит текст на отзывы по пустым строкам и пытается угадать оценку. */
function splitReviews(raw: string): Draft[] {
  return raw
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => {
      const stars = block.match(/^(★{1,5})/);
      const num = block.match(/^(?:оценка[:\s]*)?([1-5])(?:\s*(?:звезд\S*|\*|★|\/5))?[\s.:)–—-]+/i);
      let rating = 5;
      let text = block;
      if (stars) {
        rating = stars[1].length;
        text = block.slice(stars[0].length).trim();
      } else if (num) {
        rating = Number(num[1]);
        text = block.slice(num[0].length).trim();
      }
      return { text, rating };
    });
}

export default function ReviewsPage() {
  const { ready, settings, updateSettings, history, addHistory, removeHistory } = useStore();
  const [raw, setRaw] = useState("");
  const [ratings, setRatings] = useState<Record<number, number>>({});
  const [result, setResult] = useState<{ input: ReviewsInput; data: ReviewsOutput; demo: boolean; remaining: number | null } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const drafts = useMemo(
    () => splitReviews(raw).map((d, i) => ({ ...d, rating: ratings[i] ?? d.rating })),
    [raw, ratings],
  );

  async function generate() {
    if (drafts.length === 0) {
      setError("Вставьте хотя бы один отзыв.");
      return;
    }
    if (drafts.length > MAX_REVIEWS) {
      setError(`За один раз — не больше ${MAX_REVIEWS} отзывов. Сейчас: ${drafts.length}.`);
      return;
    }
    const input: ReviewsInput = {
      shopName: settings.shopName,
      signature: settings.signature,
      tone: settings.replyTone,
      reviews: drafts.map((d) => ({ text: d.text.slice(0, 3000), rating: d.rating })),
    };
    setBusy(true);
    setError(null);
    const res = await callAi<ReviewsOutput>("/api/ai/reviews", input);
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setResult({ input, data: res.data, demo: res.demo, remaining: res.remaining });
    const first = drafts[0].text;
    addHistory({
      id: newId(),
      kind: "reviews",
      createdAt: new Date().toISOString(),
      title: `${drafts.length} отз.: ${first.length > 40 ? first.slice(0, 40) + "…" : first}`,
      demo: res.demo,
      input,
      output: res.data,
    });
  }

  if (!ready) return <div className="text-muted">Загрузка…</div>;

  const replyFor = (i: number) => result?.data.replies.find((r) => r.index === i + 1)?.reply ?? "";
  const allReplies = result ? result.input.reviews.map((_, i) => replyFor(i)).join("\n\n") : "";

  return (
    <div className="mx-auto max-w-7xl">
      <PageTitle
        title="Отзывы"
        subtitle="Вставьте отзывы покупателей, разделяя их пустой строкой. ИИ напишет вежливый ответ на каждый — с благодарностью или извинением, без лишних обещаний."
      />
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="flex flex-col gap-4 lg:col-span-5">
          <Card>
            <h2 className="mb-3 font-bold">Стиль ответов</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Название магазина">
                <input className={inputCls} value={settings.shopName} onChange={(e) => updateSettings({ shopName: e.target.value })} placeholder="Например: Уютный дом" />
              </Field>
              <Field label="Тон">
                <select className={inputCls} value={settings.replyTone} onChange={(e) => updateSettings({ replyTone: e.target.value as "friendly" | "business" })}>
                  <option value="friendly">Дружелюбный</option>
                  <option value="business">Деловой</option>
                </select>
              </Field>
            </div>
            <div className="mt-3">
              <Field label="Подпись" hint="Если пусто — «Команда <название магазина>»">
                <input className={inputCls} value={settings.signature} onChange={(e) => updateSettings({ signature: e.target.value })} placeholder="С любовью, команда Уютный дом" />
              </Field>
            </div>
          </Card>
          <Card>
            <Field label="Отзывы" hint="Каждый отзыв — через пустую строку. Оценку можно указать цифрой в начале («5 Отличный товар…») или выбрать ниже.">
              <textarea rows={10} className={inputCls} value={raw} onChange={(e) => { setRaw(e.target.value); setRatings({}); }} placeholder={EXAMPLE} />
            </Field>
            {drafts.length > 0 && (
              <div className="mt-4 flex flex-col gap-2">
                <div className="text-xs font-semibold uppercase text-muted">Найдено отзывов: {drafts.length}</div>
                {drafts.map((d, i) => (
                  <div key={i} className="flex items-center gap-3 rounded-lg bg-background px-3 py-2 text-sm">
                    <Stars value={d.rating} onChange={(v) => setRatings({ ...ratings, [i]: v })} />
                    <span className="truncate text-muted">{d.text}</span>
                  </div>
                ))}
              </div>
            )}
            <div className="mt-5 flex flex-wrap gap-2">
              <Button onClick={generate} disabled={busy}>
                <MessageSquareText className="h-4 w-4" /> {busy ? "Пишем ответы…" : "Написать ответы"}
              </Button>
              <Button variant="ghost" onClick={() => { setRaw(EXAMPLE); setRatings({}); }}>
                <Sparkles className="h-4 w-4" /> Вставить пример
              </Button>
            </div>
          </Card>
        </div>

        <div className="flex flex-col gap-4 lg:col-span-7">
          {error && <ErrorNote text={error} />}
          {result ? (
            <>
              <StatusNote demo={result.demo} remaining={result.remaining} />
              <div className="flex justify-end">
                <CopyButton text={allReplies} label="Скопировать все ответы" />
              </div>
              {result.input.reviews.map((r, i) => (
                <Card key={i}>
                  <div className="mb-2 flex items-center gap-2">
                    <Stars value={r.rating} />
                    <span className="text-xs text-muted">Отзыв {i + 1}</span>
                  </div>
                  <p className="mb-3 whitespace-pre-line text-sm text-muted">{r.text}</p>
                  <div className={`rounded-lg p-3 text-sm ${r.rating >= 4 ? "bg-brand-soft" : "bg-accent-soft"}`}>
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-xs font-semibold uppercase text-muted">Ответ</span>
                      <CopyButton text={replyFor(i)} />
                    </div>
                    <p className="whitespace-pre-line">{replyFor(i) || "Нейросеть не вернула ответ на этот отзыв — попробуйте ещё раз."}</p>
                  </div>
                </Card>
              ))}
            </>
          ) : (
            <Card className="grid min-h-[240px] place-items-center text-center">
              <div className="max-w-sm text-sm text-muted">
                <MessageSquareText className="mx-auto mb-3 h-8 w-8 text-brand" />
                Вставьте отзывы слева и нажмите «Написать ответы». Можно сразу до {MAX_REVIEWS} штук.
              </div>
            </Card>
          )}
          <HistoryList
            items={history.filter((h) => h.kind === "reviews")}
            onRemove={removeHistory}
            onOpen={(h) => {
              if (h.kind !== "reviews") return;
              setResult({ input: h.input, data: h.output, demo: h.demo, remaining: null });
              setError(null);
            }}
          />
        </div>
      </div>
    </div>
  );
}

function Stars({ value, onChange }: { value: number; onChange?: (v: number) => void }) {
  return (
    <span className="flex shrink-0">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          disabled={!onChange}
          onClick={() => onChange?.(n)}
          aria-label={`${n} из 5`}
          className={onChange ? "cursor-pointer" : "cursor-default"}
        >
          <Star className={`h-4 w-4 ${n <= value ? "fill-accent text-accent" : "text-border"}`} />
        </button>
      ))}
    </span>
  );
}
