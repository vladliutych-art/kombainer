"use client";

import { useRef, useState } from "react";
import {
  CheckCircle2,
  Circle,
  ClipboardCheck,
  Download,
  Eraser,
  FileArchive,
  ImagePlus,
  Loader2,
  MinusCircle,
  Sparkles,
  Wand2,
  X,
  XCircle,
} from "lucide-react";
import { Button, Card, Field, PageTitle, inputCls } from "@/components/ui";
import { CopyButton, ErrorNote, HistoryList, StatusNote, callAi, newId } from "@/components/ai";
import { useStore } from "@/lib/store";
import { pickScene } from "@/lib/scenes";
import { OZON_TITLE_MAX, WB_TITLE_MAX, type CardBlock, type CardInput, type CardOutput, type RewriteOutput } from "@/lib/ai/schemas";
import { Block, type Action } from "./TextBlock";
import { MAX_PHOTOS, usePhotos } from "./usePhotos";
import { ScenePanel, type SceneHandle } from "./ScenePanel";
import { EMPTY_INFO, InfographicsEditor, type InfoTexts, type InfographicsHandle } from "./InfographicsEditor";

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

const STEPS = [
  { id: "step-1", title: "Товар" },
  { id: "step-2", title: "Тексты" },
  { id: "step-3", title: "Главное фото" },
  { id: "step-4", title: "Инфографика" },
  { id: "step-5", title: "Скачать всё" },
];

type RunKey = "texts" | "cutout" | "scene" | "slides";
type RunStatus = "wait" | "work" | "done" | "skip" | "fail";
const RUN_LABELS: Record<RunKey, string> = {
  texts: "Пишем тексты карточки",
  cutout: "Убираем фон с фото",
  scene: "Рисуем сцену для главного фото",
  slides: "Собираем инфографику",
};

interface Result {
  data: CardOutput;
  demo: boolean;
  remaining: number | null;
  locked?: boolean;
  manual?: boolean;
}

const fileSafe = (s: string) => s.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "").slice(0, 40) || "tovar";

/** Короткое имя товара для слайдов: название из полей или начало заголовка */
function shortName(input: CardInput, d: CardOutput) {
  if (input.name.trim()) return input.name.trim().slice(0, 60);
  const words = (d.titleWb || d.titleOzon || input.raw.split("\n")[0]).split(/[,.;(]/)[0].trim().split(/\s+/);
  // Обрываем перед предлогом, чтобы не было «…стальная с герметичной»
  const cut = words.findIndex((w, i) => i >= 2 && /^(с|со|для|на|из|в|во|под|от|и)$/i.test(w));
  return words.slice(0, Math.min(cut > 0 ? cut : 5, 5)).join(" ").slice(0, 60);
}

/** Характеристики для слайда: строки вида «Название: значение» */
function specsFrom(input: CardInput) {
  const src = input.specs.trim() || input.raw;
  const lines = src
    .split(/\n|\.\s+/)
    .map((l) => l.trim())
    .filter((l) => /^[^:]{2,30}:\s*\S/.test(l));
  return lines.slice(0, 8).join("\n") || input.specs.trim();
}

export default function CardPage() {
  const { history, addHistory, removeHistory } = useStore();
  const [mode, setMode] = useState<"quick" | "full">("quick");
  const [input, setInput] = useState<CardInput>(EMPTY);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [busyBlock, setBusyBlock] = useState<CardBlock | null>(null);
  const [info, setInfo] = useState<InfoTexts>(EMPTY_INFO);
  const [run, setRun] = useState<Partial<Record<RunKey, RunStatus>> | null>(null);
  const [zipBusy, setZipBusy] = useState(false);
  const photos = usePhotos();
  const photoInput = useRef<HTMLInputElement>(null);
  const sceneRef = useRef<SceneHandle>(null);
  const slidesRef = useRef<InfographicsHandle>(null);

  const set = (k: keyof CardInput) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setInput({ ...input, [k]: e.target.value });

  const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });

  function fillInfo(d: CardOutput, src: CardInput = input) {
    setInfo((prev) => ({
      ...prev,
      title: shortName(src, d),
      benefits: d.benefits.map((b) => b.slice(0, 60)).slice(0, 5),
      specs: specsFrom(src) || prev.specs,
    }));
  }

  /** Тексты карточки. Возвращает результат или null при ошибке. */
  async function generate(): Promise<CardOutput | null> {
    const body: CardInput = mode === "quick" ? { ...EMPTY, marketplace: input.marketplace, raw: input.raw } : { ...input, raw: "" };
    if (mode === "quick" ? body.raw.trim().length < 20 : body.name.trim().length < 2) {
      setError(mode === "quick" ? "Вставьте хотя бы пару предложений о товаре." : "Укажите название товара.");
      return null;
    }
    setBusy(true);
    setError(null);
    const res = await callAi<CardOutput>("/api/ai/card", body);
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return null;
    }
    setResult({ data: res.data, demo: res.demo, remaining: res.remaining, locked: res.locked });
    const title = body.name || body.raw.split("\n")[0].slice(0, 60);
    addHistory({ id: newId(), kind: "card", createdAt: new Date().toISOString(), title, demo: res.demo, input: body, output: res.data });
    fillInfo(res.data, body);
    return res.data;
  }

  /** «Сделать всё сразу»: тексты → фон с фото → сцена → слайды */
  async function runAll() {
    const mark = (k: RunKey, v: RunStatus) => setRun((r) => ({ ...r, [k]: v }));
    const hasPhoto = photos.latest.current.length > 0;
    setRun({ texts: "work", cutout: hasPhoto ? "wait" : "skip", scene: hasPhoto ? "wait" : "skip", slides: "wait" });

    const d = await generate();
    if (!d) {
      mark("texts", "fail");
      setRun((r) => ({ ...r, cutout: "skip", scene: "skip", slides: "skip" }));
      return;
    }
    mark("texts", "done");

    if (hasPhoto) {
      mark("cutout", "work");
      const cut = await photos.removeBg(photos.latest.current[0]);
      mark("cutout", cut ? "done" : "fail");
      mark("scene", "work");
      const about = [input.name, input.category, input.raw, d.titleWb].join(" ");
      const ok = await sceneRef.current?.generate(pickScene(about));
      mark("scene", ok ? "done" : "fail");
    }
    mark("slides", "done");
    scrollTo("step-2");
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
  const baseName = fileSafe(input.name || info.title || input.raw.split("\n")[0]);

  function save(blob: Blob, name: string) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  async function downloadAll() {
    setZipBusy(true);
    setError(null);
    try {
      const { default: JSZip } = await import("jszip");
      const zip = new JSZip();
      if (allText) zip.file("teksty-kartochki.txt", allText);
      const main = await sceneRef.current?.toBlob();
      if (main) zip.file("0-glavnoe-foto.jpg", main);
      for (const f of (await slidesRef.current?.renderSlides()) ?? []) zip.file(`infografika/${f.name}`, f.blob);
      if (!Object.keys(zip.files).length) {
        setError("Пока нечего скачивать: создайте тексты или добавьте фото.");
        return;
      }
      save(await zip.generateAsync({ type: "blob" }), `${baseName}-kartochka.zip`);
    } catch (e) {
      console.error(e);
      setError("Не удалось собрать архив. Попробуйте скачать части по отдельности.");
    } finally {
      setZipBusy(false);
    }
  }

  const running = !!run && Object.values(run).some((v) => v === "work");

  return (
    <div className="mx-auto max-w-7xl">
      <PageTitle
        title="Карточка товара"
        subtitle="Фото и пара слов о товаре — и Комбайнер соберёт всё для карточки: заголовки, описание, ключевые слова, главное фото и инфографику. Любой шаг можно поправить."
      />

      <nav className="sticky top-[61px] z-20 -mx-1 mb-5 flex gap-1 overflow-x-auto bg-background/95 px-1 py-2 backdrop-blur lg:top-0">
        {STEPS.map((s, n) => (
          <button
            key={s.id}
            onClick={() => scrollTo(s.id)}
            className="flex shrink-0 items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1.5 text-sm font-semibold hover:border-brand hover:text-brand"
          >
            <span className="grid h-5 w-5 place-items-center rounded-full bg-brand-soft text-xs text-brand">{n + 1}</span>
            {s.title}
          </button>
        ))}
      </nav>

      {error && <div className="mb-4"><ErrorNote text={error} /></div>}

      {/* Шаг 1 */}
      <Section id="step-1" n={1} title="Товар" hint="Добавьте фото и опишите товар — как угодно, своими словами или текстом поставщика.">
        <div className="grid gap-5 lg:grid-cols-12">
          <Card className="min-w-0 lg:col-span-7">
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
                <textarea rows={8} className={inputCls} value={input.raw} onChange={set("raw")} placeholder={EXAMPLE_RAW} />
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
          </Card>

          <Card className="min-w-0 lg:col-span-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3 className="font-bold">Фото товара ({photos.photos.length}/{MAX_PHOTOS})</h3>
              <input
                ref={photoInput}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  photos.addPhotos(e.target.files);
                  e.target.value = "";
                }}
              />
              {photos.photos.length < MAX_PHOTOS && (
                <Button variant="secondary" onClick={() => photoInput.current?.click()}>
                  <ImagePlus className="h-4 w-4" /> Добавить
                </Button>
              )}
            </div>
            {photos.photos.length === 0 ? (
              <button
                onClick={() => photoInput.current?.click()}
                className="flex w-full flex-col items-center gap-2 rounded-lg border-2 border-dashed border-border p-6 text-center text-sm text-muted hover:border-brand hover:text-brand"
              >
                <ImagePlus className="h-7 w-7" />
                Добавьте 1–5 фото: общий вид, детали, вид сзади. Первое фото станет главным.
              </button>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                {photos.photos.map((p, n) => (
                  <div key={p.id} className="group relative overflow-hidden rounded-lg border border-border bg-[repeating-conic-gradient(#eee_0_25%,#fff_0_50%)] bg-[length:16px_16px]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p.url} alt={`Фото ${n + 1}`} className="aspect-square w-full object-contain" />
                    <span className="absolute left-1 top-1 rounded bg-black/60 px-1.5 text-xs font-semibold text-white">{n === 0 ? "Главное" : n + 1}</span>
                    <button
                      onClick={() => photos.removePhoto(p.id)}
                      className="absolute right-1 top-1 rounded bg-black/60 p-0.5 text-white opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
                      aria-label="Удалить фото"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => photos.removeBg(p)}
                      disabled={p.cutout || !!photos.bgBusy}
                      className="absolute inset-x-1 bottom-1 inline-flex items-center justify-center gap-1 rounded bg-black/65 px-1 py-0.5 text-[11px] font-semibold text-white disabled:opacity-70"
                    >
                      <Eraser className="h-3 w-3" /> {photos.bgBusy?.id === p.id ? photos.bgBusy.progress : p.cutout ? "Фон убран" : "Убрать фон"}
                    </button>
                  </div>
                ))}
              </div>
            )}
            {photos.error && <div className="mt-3"><ErrorNote text={photos.error} /></div>}
          </Card>
        </div>

        <Card className="mt-4">
          <div className="flex flex-wrap items-center gap-2">
            <Button onClick={runAll} disabled={running || busy}>
              <Sparkles className="h-4 w-4" /> {running ? "Собираем карточку…" : "Сделать всё сразу"}
            </Button>
            <Button variant="secondary" onClick={async () => (await generate()) && scrollTo("step-2")} disabled={running || busy}>
              <Wand2 className="h-4 w-4" /> {busy && !running ? "Пишем тексты… (10–20 сек)" : "Только тексты"}
            </Button>
            <Button variant="ghost" onClick={() => (mode === "quick" ? setInput({ ...input, raw: EXAMPLE_RAW }) : setInput({ ...EXAMPLE_FULL, marketplace: input.marketplace }))}>
              Пример
            </Button>
            <button
              onClick={() => {
                setResult({ data: EMPTY_CARD, demo: false, remaining: null, manual: true });
                setError(null);
                scrollTo("step-2");
              }}
              className="inline-flex items-center gap-1.5 px-2 text-sm font-semibold text-brand hover:underline"
            >
              <ClipboardCheck className="h-4 w-4" /> Проверить свою готовую карточку
            </button>
          </div>
          <p className="mt-2 text-xs text-muted">
            «Сделать всё сразу» напишет тексты, уберёт фон с главного фото, нарисует для него сцену и соберёт слайды. Первый раз удаление фона занимает до минуты.
          </p>
          {run && (
            <ul className="mt-3 grid gap-1.5 sm:grid-cols-2">
              {(Object.keys(RUN_LABELS) as RunKey[]).map((k) => (
                <li key={k} className="flex items-center gap-2 text-sm">
                  <RunIcon status={run[k] ?? "wait"} />
                  <span className={run[k] === "skip" ? "text-muted line-through" : ""}>{RUN_LABELS[k]}</span>
                  {run[k] === "skip" && (k === "cutout" || k === "scene") && <span className="text-xs text-muted">— нет фото</span>}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </Section>

      {/* Шаг 2 */}
      <Section id="step-2" n={2} title="Тексты" hint="Заголовки, описание и ключевые слова. Любой блок можно поправить руками или попросить ИИ переписать.">
        <div className="flex min-w-0 flex-col gap-4">
          {result && d ? (
            <>
              {!result.manual && <StatusNote demo={result.demo} remaining={result.remaining} locked={result.locked} />}
              {result.manual && (
                <div className="rounded-lg bg-brand-soft p-3 text-sm">Вставьте свои тексты в блоки ниже — проверка на нарушения сработает сразу и бесплатно.</div>
              )}
              <div className="flex flex-wrap justify-end gap-2">
                <CopyButton text={allText} label="Скопировать все тексты" />
              </div>
              <div className="grid gap-4 lg:grid-cols-2">
                {showWb && (
                  <Block label="Заголовок Wildberries" value={d.titleWb} maxLen={WB_TITLE_MAX} onChange={(v) => update("titleWb", v)}
                    actions={["rewrite", "shorter"]} busy={busyBlock === "titleWb"} onAction={(a) => improve("titleWb", a)} />
                )}
                {showOzon && (
                  <Block label="Заголовок Ozon" value={d.titleOzon} maxLen={OZON_TITLE_MAX} onChange={(v) => update("titleOzon", v)}
                    actions={["rewrite", "shorter"]} busy={busyBlock === "titleOzon"} onAction={(a) => improve("titleOzon", a)} />
                )}
              </div>
              <Block label="Описание" value={d.description} rows={10} counter onChange={(v) => update("description", v)}
                actions={["rewrite", "shorter", "emotional"]} busy={busyBlock === "description"} onAction={(a) => improve("description", a)} />
              <div className="grid gap-4 md:grid-cols-2">
                <Block label="Преимущества для инфографики" hint="По одному на строку" value={d.benefits.join("\n")} rows={6}
                  onChange={(v) => update("benefits", v)} actions={["rewrite"]} busy={busyBlock === "benefits"} onAction={(a) => improve("benefits", a)} />
                <Block label="Поисковые запросы" hint="По одному на строку" value={d.keywords.join("\n")} rows={6}
                  onChange={(v) => update("keywords", v)} actions={["rewrite"]} busy={busyBlock === "keywords"} onAction={(a) => improve("keywords", a)} copyValue={d.keywords.join(", ")} />
              </div>
            </>
          ) : (
            <Card className="text-center text-sm text-muted">
              <Wand2 className="mx-auto mb-2 h-7 w-7 text-brand" />
              Здесь появятся тексты карточки. Опишите товар в шаге 1 и нажмите «Сделать всё сразу» или «Только тексты».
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
              fillInfo(h.output, restored);
              setError(null);
            }}
          />
        </div>
      </Section>

      {/* Шаг 3 */}
      <Section id="step-3" n={3} title="Главное фото" hint="Товар остаётся вашим настоящим фото, нейросеть рисует только фон-сцену.">
        <ScenePanel
          ref={sceneRef}
          photos={photos.photos}
          busyPhotoId={photos.bgBusy?.id ?? null}
          onRemoveBg={async (id) => {
            const p = photos.latest.current.find((x) => x.id === id);
            return !!p && !!(await photos.removeBg(p));
          }}
          onUseAsBackground={(img, url) => {
            slidesRef.current?.setBackground(img, url);
            scrollTo("step-4");
          }}
          fileName={baseName}
        />
      </Section>

      {/* Шаг 4 */}
      <Section id="step-4" n={4} title="Инфографика" hint="Заголовок и преимущества подставляются из текстов — поправьте, если нужно.">
        <InfographicsEditor
          ref={slidesRef}
          photos={photos.photos}
          info={info}
          setInfo={setInfo}
          onFillFromTexts={d ? () => fillInfo(d) : null}
        />
      </Section>

      {/* Шаг 5 */}
      <Section id="step-5" n={5} title="Скачать всё" hint="Один архив со всем, что нужно для карточки на WB и Ozon.">
        <Card className="flex flex-col gap-4 md:flex-row md:items-center">
          <ul className="flex-1 text-sm">
            <li className="flex items-center gap-2"><Have ok={!!allText} /> Тексты карточки (заголовки, описание, ключевые слова)</li>
            <li className="flex items-center gap-2"><Have ok={photos.photos.length > 0} /> Главное фото товара в сцене</li>
            <li className="flex items-center gap-2"><Have ok={photos.photos.length > 0 || !!info.title} /> Слайды инфографики 900×1200</li>
          </ul>
          <div className="flex flex-wrap gap-2">
            <Button onClick={downloadAll} disabled={zipBusy}>
              <FileArchive className="h-4 w-4" /> {zipBusy ? "Собираем архив…" : "Скачать всё архивом"}
            </Button>
            {allText && (
              <Button
                variant="secondary"
                onClick={() => save(new Blob([allText], { type: "text/plain;charset=utf-8" }), `${baseName}-teksty.txt`)}
              >
                <Download className="h-4 w-4" /> Только тексты
              </Button>
            )}
          </div>
        </Card>
      </Section>
    </div>
  );
}

function Section({ id, n, title, hint, children }: { id: string; n: number; title: string; hint: string; children: React.ReactNode }) {
  return (
    <section id={id} className="mb-10 scroll-mt-32 lg:scroll-mt-16">
      <div className="mb-3 flex items-start gap-3">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand text-sm font-bold text-white">{n}</span>
        <div>
          <h2 className="text-xl font-extrabold">{title}</h2>
          <p className="text-sm text-muted">{hint}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

function RunIcon({ status }: { status: RunStatus }) {
  if (status === "work") return <Loader2 className="h-4 w-4 shrink-0 animate-spin text-brand" />;
  if (status === "done") return <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />;
  if (status === "fail") return <XCircle className="h-4 w-4 shrink-0 text-danger" />;
  if (status === "skip") return <MinusCircle className="h-4 w-4 shrink-0 text-muted" />;
  return <Circle className="h-4 w-4 shrink-0 text-muted" />;
}

function Have({ ok }: { ok: boolean }) {
  return ok ? <CheckCircle2 className="h-4 w-4 shrink-0 text-success" /> : <Circle className="h-4 w-4 shrink-0 text-muted" />;
}
