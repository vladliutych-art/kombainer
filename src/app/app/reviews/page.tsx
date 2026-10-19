"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Check, CheckCircle2, FileUp, ListPlus, MessageSquareText, PiggyBank, RefreshCw, Save, Sparkles, Star, Trash2 } from "lucide-react";
import { Button, Card, Field, PageTitle, inputCls } from "@/components/ui";
import { ErrorNote, StatusNote, callAi, newId } from "@/components/ai";
import { useStore } from "@/lib/store";
import { MAX_REVIEWS, type ReviewsInput, type ReviewsOutput } from "@/lib/ai/schemas";
import {
  SITUATIONS,
  detectSituation,
  lintReply,
  parseReviewsFile,
  positiveReply,
  withSignature,
  type ReplyTemplate,
} from "@/lib/reviews";

interface Item {
  id: string;
  text: string;
  rating: number;
  product: string;
  reply: string;
  source: "" | "template" | "ai" | "manual";
  done: boolean;
}

const EXAMPLE = `5 Худи просто супер! Мягкое, тёплое, сидит идеально. Беру второе в другом цвете.

2 Пришло с затяжкой на рукаве, очень расстроилась. Ждала неделю.

4 Хорошее качество, но размер маломерит, брала M — впритык.

1 Цвет совсем не как на фото, вместо шалфея какой-то серый.`;

const CUSTOM_KEY = "kombainer.replyTemplates";

/** Делит текст на отзывы по пустым строкам и пытается угадать оценку. */
function splitReviews(raw: string) {
  return raw
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => {
      const stars = block.match(/^(★{1,5})/);
      const num = block.match(/^(?:оценка[:\s]*)?([1-5])(?:\s*(?:звезд\S*|\*|★|\/5))?[\s.:)–—-]+/i);
      if (stars) return { text: block.slice(stars[0].length).trim(), rating: stars[1].length };
      if (num) return { text: block.slice(num[0].length).trim(), rating: Number(num[1]) };
      return { text: block, rating: 5 };
    });
}

export default function ReviewsPage() {
  const { ready, settings, updateSettings, addHistory } = useStore();
  const [raw, setRaw] = useState("");
  const [items, setItems] = useState<Item[]>([]);
  const [economy, setEconomy] = useState(true);
  const [busy, setBusy] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<{ demo: boolean; remaining: number | null; locked?: boolean } | null>(null);
  const [custom, setCustom] = useState<ReplyTemplate[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      const v = JSON.parse(localStorage.getItem(CUSTOM_KEY) ?? "[]");
      if (Array.isArray(v)) setCustom(v);
    } catch {
      // хранилище недоступно — работаем без своих шаблонов
    }
  }, []);
  const saveCustom = (list: ReplyTemplate[]) => {
    setCustom(list);
    try {
      localStorage.setItem(CUSTOM_KEY, JSON.stringify(list));
    } catch {
      // не сохранилось — не критично
    }
  };

  const tone = settings.replyTone;
  const templates = [...SITUATIONS, ...custom];
  const sign = (t: string) => withSignature(t, settings.signature, settings.shopName);

  // Сначала негатив, готовые — в конце
  const sorted = useMemo(() => [...items].sort((a, b) => Number(a.done) - Number(b.done) || a.rating - b.rating), [items]);
  const doneCount = items.filter((i) => i.done).length;
  const pending = items.filter((i) => !i.reply.trim());

  const patch = (id: string, p: Partial<Item>) => setItems((all) => all.map((x) => (x.id === id ? { ...x, ...p } : x)));

  function addReviews(list: { text: string; rating: number; product?: string }[]) {
    setItems((all) => [
      ...all,
      ...list.map((r) => ({ id: newId(), text: r.text, rating: r.rating, product: r.product ?? "", reply: "", source: "" as const, done: false })),
    ]);
  }

  function addFromText() {
    const list = splitReviews(raw);
    if (!list.length) {
      setError("Вставьте хотя бы один отзыв.");
      return;
    }
    setError(null);
    addReviews(list);
    setRaw("");
  }

  async function addFromFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    try {
      const list = await parseReviewsFile(file);
      addReviews(list);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не удалось прочитать файл.");
    }
    if (fileRef.current) fileRef.current.value = "";
  }

  async function askAi(targets: Item[]) {
    for (let start = 0; start < targets.length; start += MAX_REVIEWS) {
      const chunk = targets.slice(start, start + MAX_REVIEWS);
      const input: ReviewsInput = {
        shopName: settings.shopName,
        signature: settings.signature,
        tone,
        reviews: chunk.map((r) => ({ text: r.text, rating: r.rating, previous: r.reply.trim() || undefined })),
      };
      const res = await callAi<ReviewsOutput>("/api/ai/reviews", input);
      if (!res.ok) {
        setError(res.error);
        return false;
      }
      setStatus({ demo: res.demo, remaining: res.remaining, locked: res.locked });
      setItems((all) =>
        all.map((x) => {
          const n = chunk.findIndex((c) => c.id === x.id);
          const reply = n >= 0 ? res.data.replies.find((r) => r.index === n + 1)?.reply : undefined;
          return reply ? { ...x, reply, source: "ai" } : x;
        }),
      );
      addHistory({
        id: newId(),
        kind: "reviews",
        createdAt: new Date().toISOString(),
        title: `${chunk.length} отз.: ${chunk[0].text.slice(0, 40)}`,
        demo: res.demo,
        input,
        output: res.data,
      });
    }
    return true;
  }

  async function answerAll() {
    if (!pending.length) return;
    setError(null);
    setBusy(true);
    let n = 0;
    // Экономный режим: позитив — шаблоном, бесплатно
    const viaTemplate = economy ? pending.filter((r) => r.rating >= 4) : [];
    const templateFor = (x: Item) => {
      const s = detectSituation(x.text, x.rating);
      const situation = s && s !== "thanks" ? SITUATIONS.find((t) => t.id === s) : undefined;
      return situation ? situation[tone] : positiveReply(tone, n++);
    };
    setItems((all) => all.map((x) => (viaTemplate.some((t) => t.id === x.id) ? { ...x, reply: sign(templateFor(x)), source: "template" } : x)));
    const viaAi = pending.filter((r) => !viaTemplate.includes(r));
    if (viaAi.length) await askAi(viaAi);
    setBusy(false);
  }

  async function regenerate(item: Item) {
    setBusyId(item.id);
    setError(null);
    await askAi([item]);
    setBusyId(null);
  }

  if (!ready) return <div className="text-muted">Загрузка…</div>;

  return (
    <div className="mx-auto max-w-7xl">
      <PageTitle
        title="Отзывы"
        subtitle="Добавьте отзывы — текстом или файлом из кабинета. На благодарности ответим готовыми шаблонами бесплатно, на жалобы — с помощью ИИ, по существу и без лишних обещаний."
      />
      {error && <div className="mb-4"><ErrorNote text={error} /></div>}

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="flex flex-col gap-4 lg:col-span-4">
          <Card>
            <h2 className="mb-3 font-bold">Добавить отзывы</h2>
            <Field label="Вставить текстом" hint="Каждый отзыв через пустую строку. Оценку можно указать цифрой в начале: «2 Пришло с браком…»">
              <textarea rows={7} className={inputCls} value={raw} onChange={(e) => setRaw(e.target.value)} placeholder={EXAMPLE} />
            </Field>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button onClick={addFromText} disabled={!raw.trim()}>
                <ListPlus className="h-4 w-4" /> Добавить
              </Button>
              <Button variant="ghost" onClick={() => setRaw(EXAMPLE)}>
                <Sparkles className="h-4 w-4" /> Пример
              </Button>
            </div>
            <div className="my-4 border-t border-border" />
            <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={(e) => addFromFile(e.target.files?.[0])} />
            <Button variant="secondary" onClick={() => fileRef.current?.click()}>
              <FileUp className="h-4 w-4" /> Загрузить файл Excel / CSV
            </Button>
            <p className="mt-2 text-xs text-muted">Выгрузка отзывов из кабинета WB или Ozon. Найдём колонки с текстом, достоинствами, недостатками и оценкой.</p>
          </Card>

          <Card>
            <h2 className="mb-3 font-bold">Стиль ответов</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              <Field label="Название магазина">
                <input className={inputCls} value={settings.shopName} onChange={(e) => updateSettings({ shopName: e.target.value })} placeholder="Уютный дом" />
              </Field>
              <Field label="Тон">
                <select className={inputCls} value={tone} onChange={(e) => updateSettings({ replyTone: e.target.value as "friendly" | "business" })}>
                  <option value="friendly">Дружелюбный</option>
                  <option value="business">Деловой</option>
                </select>
              </Field>
            </div>
            <div className="mt-3">
              <Field label="Подпись" hint="Если пусто — «Команда <название магазина>»">
                <input className={inputCls} value={settings.signature} onChange={(e) => updateSettings({ signature: e.target.value })} />
              </Field>
            </div>
            <label className="mt-4 flex items-start gap-3 rounded-lg bg-brand-soft p-3 text-sm">
              <input type="checkbox" className="mt-1" checked={economy} onChange={(e) => setEconomy(e.target.checked)} />
              <span>
                <b className="inline-flex items-center gap-1">
                  <PiggyBank className="h-4 w-4" /> Экономный режим
                </b>
                <br />
                <span className="text-muted">На отзывы 4–5★ — готовые тёплые ответы без ИИ. ИИ отвечает только на жалобы.</span>
              </span>
            </label>
          </Card>
        </div>

        <div className="flex flex-col gap-4 lg:col-span-8">
          {items.length > 0 && (
            <Card className="flex flex-wrap items-center gap-3">
              <div className="flex-1">
                <div className="text-sm font-semibold">
                  Готово {doneCount} из {items.length}
                </div>
                <div className="mt-1.5 h-2 rounded-full bg-background">
                  <div className="h-2 rounded-full bg-success transition-all" style={{ width: `${(doneCount / items.length) * 100}%` }} />
                </div>
              </div>
              <Button onClick={answerAll} disabled={busy || !pending.length}>
                <MessageSquareText className="h-4 w-4" />
                {busy ? "Пишем ответы…" : pending.length ? `Ответить на ${pending.length}` : "Все ответы готовы"}
              </Button>
              <Button variant="ghost" onClick={() => setItems([])}>
                <Trash2 className="h-4 w-4" /> Очистить
              </Button>
            </Card>
          )}
          {status && <StatusNote demo={status.demo} remaining={status.remaining} locked={status.locked} />}

          {sorted.length === 0 ? (
            <Card className="grid min-h-[240px] place-items-center text-center">
              <div className="max-w-sm text-sm text-muted">
                <MessageSquareText className="mx-auto mb-3 h-8 w-8 text-brand" />
                Добавьте отзывы слева — текстом или файлом. Негативные окажутся вверху списка, чтобы ответить на них первыми.
              </div>
            </Card>
          ) : (
            sorted.map((it) => (
              <ReviewCard
                key={it.id}
                item={it}
                templates={templates}
                suggested={detectSituation(it.text, it.rating)}
                busy={busyId === it.id || (busy && !it.reply)}
                onChange={(p) => patch(it.id, p)}
                onTemplate={(t) => patch(it.id, { reply: sign(t[tone]), source: "template" })}
                onRegenerate={() => regenerate(it)}
                onSaveTemplate={() => {
                  const text = it.reply.replace(sign(""), "").trim() || it.reply;
                  saveCustom([...custom, { id: newId(), name: `Мой: ${text.slice(0, 24)}…`, friendly: text, business: text, custom: true }]);
                }}
                onRemove={() => setItems((all) => all.filter((x) => x.id !== it.id))}
              />
            ))
          )}
          {custom.length > 0 && (
            <p className="text-xs text-muted">
              Своих шаблонов: {custom.length}.{" "}
              <button className="underline" onClick={() => saveCustom([])}>
                Удалить все свои шаблоны
              </button>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function ReviewCard({
  item,
  templates,
  suggested,
  busy,
  onChange,
  onTemplate,
  onRegenerate,
  onSaveTemplate,
  onRemove,
}: {
  item: Item;
  templates: ReplyTemplate[];
  suggested: string | null;
  busy: boolean;
  onChange: (p: Partial<Item>) => void;
  onTemplate: (t: ReplyTemplate) => void;
  onRegenerate: () => void;
  onSaveTemplate: () => void;
  onRemove: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const issues = item.reply.trim() ? lintReply(item.reply) : [];
  const negative = item.rating <= 3;
  return (
    <Card className={item.done ? "opacity-60" : negative ? "border-danger/30" : ""}>
      <div className="mb-2 flex items-center gap-2">
        <Stars value={item.rating} onChange={(v) => onChange({ rating: v })} />
        {item.product && <span className="truncate text-xs text-muted">{item.product}</span>}
        {item.done && (
          <span className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-success">
            <CheckCircle2 className="h-3.5 w-3.5" /> Готово
          </span>
        )}
        <button onClick={onRemove} className={`${item.done ? "" : "ml-auto"} rounded p-1 text-muted hover:bg-danger-soft hover:text-danger`} aria-label="Убрать отзыв">
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
      <p className="mb-3 whitespace-pre-line text-sm text-muted">{item.text}</p>

      <div className="mb-2 flex flex-wrap gap-1.5">
        {templates.map((t) => (
          <button
            key={t.id}
            onClick={() => onTemplate(t)}
            className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
              t.id === suggested ? "bg-accent-soft text-accent-ink ring-1 ring-accent" : "border border-border hover:bg-brand-soft"
            }`}
            title={t.friendly}
          >
            {t.id === suggested ? "★ " : ""}
            {t.name}
          </button>
        ))}
      </div>

      <textarea
        rows={4}
        className={`${inputCls} ${negative ? "bg-accent-soft/40" : "bg-brand-soft/40"}`}
        value={item.reply}
        disabled={busy}
        placeholder={busy ? "Пишем ответ…" : "Ответ появится здесь — нажмите «Ответить», выберите шаблон или напишите сами"}
        onChange={(e) => onChange({ reply: e.target.value, source: "manual", done: false })}
      />

      {issues.length > 0 && (
        <ul className="mt-2 flex flex-col gap-1 text-xs">
          {issues.map((i) => (
            <li key={i.text} className={`flex items-start gap-1.5 ${i.level === "error" ? "text-danger" : "text-accent-ink"}`}>
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {i.text}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          disabled={!item.reply.trim()}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(item.reply);
            } catch {
              // буфер недоступен — пользователь скопирует вручную
            }
            onChange({ done: true });
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
          className="inline-flex items-center gap-1.5 rounded-md bg-brand px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50"
        >
          <Check className="h-3.5 w-3.5" /> {copied ? "Скопировано" : "Скопировать и отметить"}
        </button>
        <button
          disabled={busy}
          onClick={onRegenerate}
          className="inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1.5 text-xs font-semibold hover:bg-brand-soft disabled:opacity-50"
        >
          <RefreshCw className="h-3.5 w-3.5" /> {item.reply ? "Другой вариант (ИИ)" : "Ответить с ИИ"}
        </button>
        {item.reply.trim() && (
          <button onClick={onSaveTemplate} className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold text-muted hover:bg-brand-soft">
            <Save className="h-3.5 w-3.5" /> В мои шаблоны
          </button>
        )}
        {item.done && (
          <button onClick={() => onChange({ done: false })} className="text-xs text-muted underline">
            Вернуть в работу
          </button>
        )}
        {item.source && (
          <span className="ml-auto text-xs text-muted">
            {item.source === "template" ? "шаблон · бесплатно" : item.source === "ai" ? "ИИ" : "вручную"}
          </span>
        )}
      </div>
    </Card>
  );
}

function Stars({ value, onChange }: { value: number; onChange?: (v: number) => void }) {
  return (
    <span className="flex shrink-0">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" disabled={!onChange} onClick={() => onChange?.(n)} aria-label={`${n} из 5`} className={onChange ? "cursor-pointer" : "cursor-default"}>
          <Star className={`h-4 w-4 ${n <= value ? "fill-accent text-accent" : "text-border"}`} />
        </button>
      ))}
    </span>
  );
}
