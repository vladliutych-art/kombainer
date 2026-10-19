import Link from "next/link";
import { ArrowRight, BarChart3, Bell, Calculator, Check, FileSpreadsheet, MessageSquareText, PenLine, ShieldCheck, Sparkles } from "lucide-react";
import { Logo } from "@/components/Logo";
import { MODULES } from "@/lib/modules";

const PAINS = [
  { title: "«Продал на 100 000 — на счёт пришло 65 000»", text: "Комиссии, логистика, хранение, штрафы и реклама приходят разными отчётами. Комбайнер собирает их в одну понятную цифру по каждому товару." },
  { title: "Выручку считают прибылью", text: "Чистую прибыль отслеживает лишь каждый пятый селлер. Остальные узнают об убытке, когда заканчиваются деньги." },
  { title: "Правила меняются каждый месяц", text: "Новые оферты, штрафы и тарифы. Мы показываем изменения простым языком и считаем, сколько они стоят именно вам." },
];

const MODULE_POINTS: Record<string, string[]> = {
  profit: ["Прибыль по каждому товару", "Товары в минусе и что с ними делать", "Выгрузка в Excel для бухгалтера"],
  unit: ["WB и Ozon рядом", "Цена под нужную маржу", "Наборы условий по категориям"],
  cards: ["Тексты из любого описания", "Товар в ИИ-сцене и 5 слайдов", "Всё одним архивом за минуту"],
  reviews: ["Шаблоны на позитив бесплатно", "ИИ отвечает на жалобы", "Загрузка отзывов файлом"],
  news: ["Только то, что касается вас", "Сколько стоит вам изменение", "Чек-лист дел"],
};

const STEPS = [
  { n: "1", title: "Скачайте отчёт", text: "Из личного кабинета WB или Ozon — за минуту, инструкция внутри." },
  { n: "2", title: "Перетащите файл", text: "Комбайнер сам поймёт площадку и валюту и разложит все расходы по товарам." },
  { n: "3", title: "Действуйте", text: "Получите главный вывод, минимальные цены для убыточных товаров и список дел." },
];

const FAQ = [
  { q: "Куда уходят мои отчёты?", a: "Никуда. Отчёты разбираются прямо в вашем браузере и не отправляются на сервер. Сохранить копию данных можно в настройках." },
  { q: "Нужно ли давать доступ к кабинету?", a: "Нет. Вы сами скачиваете отчёт из кабинета и загружаете файл. Пароли и ключи от кабинета не нужны." },
  { q: "Подходит ли для Беларуси?", a: "Да — учёт в BYN, УСН 6% и НДС 20% на вознаграждение Ozon, который платят белорусские продавцы." },
  { q: "Это бесплатно?", a: "Пока сервис в бета-версии — да. Генерация текстов нейросетью ограничена несколькими запросами в день." },
];

/** Стеклянная карточка тёмной витрины */
const glass = "rounded-2xl border border-white/[0.08] bg-white/[0.03] backdrop-blur-sm";
const pillPrimary =
  "inline-flex items-center justify-center gap-2 rounded-full bg-accent px-6 py-3 font-bold text-[#1b1406] shadow-[0_0_30px_-6px_rgba(242,179,61,0.7)] transition hover:brightness-110";
const pillSecondary =
  "inline-flex items-center justify-center gap-2 rounded-full border border-white/15 bg-white/[0.04] px-6 py-3 font-semibold text-foreground transition hover:bg-white/[0.08]";

export default function Home() {
  return (
    <div className="theme-dark relative min-h-screen overflow-x-hidden">
      {/* Свечение фона */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[900px]">
        <div className="kmb-glow absolute left-1/2 top-[-260px] h-[620px] w-[900px] max-w-[160vw] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(76,201,138,0.28),transparent)]" />
        <div className="absolute right-[-180px] top-[120px] h-[420px] w-[420px] rounded-full bg-[radial-gradient(closest-side,rgba(242,179,61,0.14),transparent)]" />
      </div>

      <div className="relative">
        <header className="mx-auto max-w-6xl px-4 pt-5">
          <div className={`${glass} flex items-center justify-between gap-3 py-3 pl-4 pr-3`}>
            <Logo />
            <nav className="flex items-center gap-1 text-sm sm:gap-2">
              <a href="#modules" className="hidden rounded-full px-3 py-2 font-medium text-muted hover:text-foreground md:block">Возможности</a>
              <a href="#price" className="hidden rounded-full px-3 py-2 font-medium text-muted hover:text-foreground md:block">Цена</a>
              <Link href="/invest" className="hidden rounded-full border border-white/15 px-4 py-2 font-semibold hover:bg-white/[0.06] sm:block">Инвесторам</Link>
              <Link href="/app" className="rounded-full bg-accent px-4 py-2 font-bold text-[#1b1406] hover:brightness-110">
                Кабинет
              </Link>
            </nav>
          </div>
        </header>

        <section className="mx-auto max-w-6xl px-4 pb-10 pt-14 text-center md:pt-20">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs font-semibold text-muted">
            <span className="h-1.5 w-1.5 rounded-full bg-accent shadow-[0_0_8px_#f2b33d]" />
            Для продавцов Wildberries и Ozon · Беларусь и Россия
          </span>
          <h1 className="mx-auto mt-6 max-w-3xl text-4xl font-bold leading-[1.1] tracking-tight md:text-6xl">
            Один комбайн для всей <span className="bg-gradient-to-r from-[#7fe0ad] to-accent bg-clip-text text-transparent">работы селлера</span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-base text-muted md:text-lg">
            Узнайте, сколько на самом деле зарабатывает каждый товар, найдите позиции в минусе, посчитайте новинку до закупки,
            сделайте карточку и инфографику и ответьте на отзывы — в одном кабинете.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/app?demo=1" className={pillPrimary}>
              <Sparkles className="h-4 w-4" /> Попробовать на демо
            </Link>
            <Link href="/app/profit" className={pillSecondary}>
              Загрузить свой отчёт <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <p className="mt-5 flex items-start justify-center gap-2 text-sm text-muted sm:items-center">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-success sm:mt-0" /> Без регистрации. Отчёты считаются в вашем браузере и никуда не отправляются.
          </p>
          {/* Отступы по бокам: на телефоне узлы схемы иначе прижимаются к краям экрана */}
          <div className="px-6 sm:px-10 lg:px-0">
            <HeroDiagram />
          </div>
          {/* На телефоне подписи узлов не помещаются в схему — показываем их списком под ней */}
          <div className="mx-auto mt-6 grid max-w-sm grid-cols-[1fr_auto_1fr] items-center gap-3 text-left text-sm lg:hidden">
            <NodeList nodes={LEFT} />
            <ArrowRight className="h-4 w-4 text-accent" />
            <NodeList nodes={RIGHT} />
          </div>
        </section>

        <section className="mx-auto grid max-w-6xl gap-4 px-4 py-12 md:grid-cols-3">
          {PAINS.map((p) => (
            <div key={p.title} className={`${glass} p-6`}>
              <h3 className="text-lg font-bold">{p.title}</h3>
              <p className="mt-2 text-sm text-muted">{p.text}</p>
            </div>
          ))}
        </section>

        <section id="modules" className="mx-auto max-w-6xl scroll-mt-6 px-4 py-16">
          <h2 className="text-3xl font-bold tracking-tight md:text-4xl">Что умеет Комбайнер</h2>
          <p className="mt-2 text-muted">Инструменты работают вместе: данные из отчёта подтягиваются в калькулятор, тексты карточки — в инфографику.</p>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {MODULES.filter((m) => m.ready).map((m) => {
              const Icon = m.icon;
              return (
                <Link
                  key={m.slug}
                  href={m.href}
                  className={`${glass} group flex flex-col p-6 transition hover:border-accent/40 hover:shadow-[0_0_40px_-12px_rgba(242,179,61,0.45)]`}
                >
                  <div className="flex items-center justify-between">
                    <span className="grid h-11 w-11 place-items-center rounded-xl border border-white/10 bg-gradient-to-b from-white/[0.08] to-white/[0.02] text-brand">
                      <Icon className="h-5 w-5" />
                    </span>
                    {m.beta && <span className="rounded-full border border-accent/30 px-2 py-0.5 text-[11px] font-semibold text-accent">Бета</span>}
                  </div>
                  <h3 className="mt-5 text-lg font-bold group-hover:text-accent">{m.title}</h3>
                  <p className="mt-1 text-sm text-muted">{m.description}</p>
                  <ul className="mt-4 flex flex-col gap-1.5 text-sm">
                    {(MODULE_POINTS[m.slug] ?? []).map((p) => (
                      <li key={p} className="flex items-start gap-2">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" /> {p}
                      </li>
                    ))}
                  </ul>
                </Link>
              );
            })}
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-16">
          <div className={`${glass} p-8 md:p-10`}>
            <h2 className="text-3xl font-bold tracking-tight">Три шага до ответа «сколько я заработал»</h2>
            <div className="mt-8 grid gap-6 md:grid-cols-3">
              {STEPS.map((s) => (
                <div key={s.n} className="flex gap-4">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-accent/50 bg-accent/10 text-lg font-bold text-accent shadow-[0_0_20px_-6px_rgba(242,179,61,0.8)]">
                    {s.n}
                  </span>
                  <div>
                    <h3 className="font-bold">{s.title}</h3>
                    <p className="mt-1 text-sm text-muted">{s.text}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-16">
          <div className="relative overflow-hidden rounded-2xl border border-brand/25 bg-[linear-gradient(135deg,rgba(76,201,138,0.14),rgba(76,201,138,0.03))] p-8 md:p-10">
            <div aria-hidden className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[radial-gradient(closest-side,rgba(76,201,138,0.3),transparent)]" />
            <div className="relative grid gap-10 md:grid-cols-2">
              <div>
                <h2 className="text-3xl font-bold tracking-tight">Сделано с учётом Беларуси</h2>
                <p className="mt-3 text-muted">Российские сервисы не знают про белорусские налоги и показывают прибыль выше реальной. Комбайнер — знает.</p>
              </div>
              <ul className="flex flex-col gap-3">
                {[
                  "Учёт в BYN и пересчёт отчётов из российских рублей",
                  "УСН 6% и другие режимы налогообложения",
                  "НДС 20% на вознаграждение Ozon для белорусских продавцов",
                  "Лента изменений, отобранная для белорусских продавцов",
                ].map((t) => (
                  <li key={t} className="flex items-start gap-3">
                    <Check className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
                    {t}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section id="price" className="mx-auto max-w-6xl scroll-mt-6 px-4 py-16">
          <h2 className="text-3xl font-bold tracking-tight md:text-4xl">Цена</h2>
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            <div className={`${glass} p-7`}>
              <div className="text-sm font-semibold text-muted">Сейчас</div>
              <div className="mt-2 text-4xl font-bold">Бесплатно</div>
              <p className="mt-2 text-sm text-muted">Пока сервис в бета-версии, все модули открыты. Нейросеть — несколько генераций в день.</p>
            </div>
            <div className="rounded-2xl border border-accent/50 bg-accent/[0.06] p-7 shadow-[0_0_50px_-20px_rgba(242,179,61,0.7)]">
              <div className="text-sm font-semibold text-muted">После запуска</div>
              <div className="mt-2 text-4xl font-bold">
                от 19 BYN <span className="text-lg font-semibold text-muted">/ мес</span>
              </div>
              <p className="mt-2 text-sm text-muted">Около 590 ₽. В разы дешевле крупных аналитических сервисов, с длинным бесплатным периодом.</p>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-3xl px-4 py-16">
          <h2 className="text-3xl font-bold tracking-tight md:text-4xl">Частые вопросы</h2>
          <div className="mt-6 flex flex-col gap-3">
            {FAQ.map((f) => (
              <details key={f.q} className={`${glass} group p-5`}>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-semibold [&::-webkit-details-marker]:hidden">
                  {f.q}
                  <span className="text-xl leading-none text-accent transition group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 text-sm text-muted">{f.a}</p>
              </details>
            ))}
          </div>
          <div className="mt-10 text-center">
            <Link href="/app?demo=1" className={pillPrimary}>
              <Sparkles className="h-4 w-4" /> Попробовать на демо
            </Link>
          </div>
        </section>

        <footer className="border-t border-white/[0.08]">
          <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-8 text-sm text-muted md:flex-row md:justify-between">
            <span>© 2026 Комбайнер</span>
            <span className="flex flex-wrap gap-x-4 gap-y-1">
              <Link href="/invest" className="hover:text-foreground">Инвесторам</Link>
              <span>Сервис не связан с Wildberries и Ozon.</span>
            </span>
          </div>
        </footer>
      </div>
    </div>
  );
}

/* ---------- Схема на первом экране: комбайн в центре, линии к источникам данных и разделам ---------- */

type Node = {
  label: string;
  x: number;
  y: number;
  icon?: React.ComponentType<{ className?: string }>;
  badge?: { text: string; cls: string };
};

// Координаты в системе 1000×440 — как viewBox у SVG
const LEFT: Node[] = [
  { label: "Wildberries", x: 120, y: 60, badge: { text: "WB", cls: "text-[#d8a4ff]" } },
  { label: "Ozon", x: 70, y: 170, badge: { text: "Oz", cls: "text-[#8fb8ff]" } },
  { label: "Отчёты Excel", x: 70, y: 280, icon: FileSpreadsheet },
  { label: "Изменения площадок", x: 120, y: 390, icon: Bell },
];
const RIGHT: Node[] = [
  { label: "Прибыль", x: 880, y: 60, icon: BarChart3 },
  { label: "Юнит-экономика", x: 930, y: 170, icon: Calculator },
  { label: "Карточка товара", x: 930, y: 280, icon: PenLine },
  { label: "Отзывы", x: 880, y: 390, icon: MessageSquareText },
];
const CX = 500;
const CY = 225;
/** Половина ширины центрального блока */
const CHIP = 72;
const pinY = (i: number) => CY - 36 + i * 24;

/** Линия «как дорожка на плате»: от узла горизонтально, наискось к контакту, горизонтально в блок */
function trace(n: Node, i: number, side: -1 | 1) {
  const chipX = CX + side * CHIP;
  const bendX = CX + side * (CHIP + 60 + Math.abs(i - 1.5) * 22);
  const midX = n.x + (bendX - n.x) * 0.3;
  return `M ${n.x} ${n.y} H ${midX} L ${bendX} ${pinY(i)} H ${chipX}`;
}

function NodeList({ nodes }: { nodes: Node[] }) {
  return (
    <ul className="flex flex-col gap-2">
      {nodes.map((n) => {
        const Icon = n.icon;
        return (
          <li key={n.label} className="flex items-center gap-2 text-[#cfe0d6]">
            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md border border-white/12 bg-white/[0.05]">
              {n.badge ? <span className={`text-[9px] font-extrabold ${n.badge.cls}`}>{n.badge.text}</span> : Icon && <Icon className="h-3.5 w-3.5" />}
            </span>
            <span className="leading-tight">{n.label}</span>
          </li>
        );
      })}
    </ul>
  );
}

function HeroDiagram() {
  const nodes = [
    ...LEFT.map((n, i) => ({ n, i, side: -1 as const })),
    ...RIGHT.map((n, i) => ({ n, i, side: 1 as const })),
  ];
  return (
    <div className="relative mx-auto mt-14 aspect-[1000/440] w-full max-w-5xl" aria-hidden>
      <svg viewBox="0 0 1000 440" className="absolute inset-0 h-full w-full overflow-visible" fill="none">
        <defs>
          <radialGradient id="kmbCore">
            <stop offset="0" stopColor="#4cc98a" stopOpacity="0.4" />
            <stop offset="1" stopColor="#4cc98a" stopOpacity="0" />
          </radialGradient>
        </defs>
        <ellipse cx={CX} cy={CY} rx="240" ry="160" fill="url(#kmbCore)" className="kmb-glow" />
        {nodes.map(({ n, i, side }) => (
          <path key={n.label} d={trace(n, i, side)} stroke="rgba(255,255,255,0.14)" strokeWidth="1.5" />
        ))}
        {nodes.map(({ n, i, side }, k) => (
          <path
            key={`pulse-${n.label}`}
            d={trace(n, i, side)}
            pathLength={1000}
            stroke="#f2b33d"
            strokeWidth="2.2"
            strokeLinecap="round"
            className="kmb-pulse"
            style={{
              animationDelay: `${-((k * 1.13) % 4.5)}s`,
              filter: "drop-shadow(0 0 5px rgba(242,179,61,0.9))",
            }}
          />
        ))}
        {[-1, 1].map((side) => [0, 1, 2, 3].map((i) => <circle key={`${side}-${i}`} cx={CX + side * CHIP} cy={pinY(i)} r="3" fill="#f2b33d" />))}
      </svg>

      {/* Центральный блок — сам Комбайнер */}
      <div
        className="absolute flex flex-col items-center justify-center gap-2 rounded-2xl border border-white/15 bg-gradient-to-b from-[#17271e] to-[#0a120d] shadow-[0_0_70px_-10px_rgba(76,201,138,0.65),inset_0_1px_0_rgba(255,255,255,0.14)]"
        style={{ left: `${((CX - CHIP) / 1000) * 100}%`, top: `${((CY - 64) / 440) * 100}%`, width: `${((CHIP * 2) / 1000) * 100}%`, height: `${(128 / 440) * 100}%` }}
      >
        <span className="grid aspect-square w-[42%] place-items-center rounded-xl bg-accent text-[#1f4d3a] shadow-[0_0_26px_-4px_rgba(242,179,61,0.95)]">
          <svg viewBox="0 0 24 24" className="h-[62%] w-[62%]" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 17h12l3-5h3v5h-2" />
            <circle cx="7" cy="17" r="2.5" />
            <circle cx="17.5" cy="17.5" r="1.5" />
            <path d="M5 12V7h6l2 5" />
          </svg>
        </span>
        <span className="hidden text-sm font-bold tracking-wide md:block">Комбайнер</span>
      </div>

      {nodes.map(({ n, side }) => {
        const Icon = n.icon;
        return (
          <div
            key={`node-${n.label}`}
            className={`absolute flex -translate-y-1/2 items-center gap-3 ${side < 0 ? "-translate-x-full flex-row-reverse" : ""}`}
            style={{ left: `${(n.x / 1000) * 100}%`, top: `${(n.y / 440) * 100}%` }}
          >
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-white/15 bg-[#0d1611] bg-gradient-to-b from-white/[0.1] to-white/[0.02] shadow-[inset_0_1px_0_rgba(255,255,255,0.1)] sm:h-10 sm:w-10 md:h-12 md:w-12 md:rounded-xl">
              {n.badge ? (
                <span className={`text-[11px] font-extrabold sm:text-xs md:text-sm ${n.badge.cls}`}>{n.badge.text}</span>
              ) : (
                Icon && <Icon className="h-4 w-4 text-[#cfe0d6] md:h-5 md:w-5" />
              )}
            </span>
            <span className="hidden whitespace-nowrap text-sm font-semibold text-[#cfe0d6] lg:block">{n.label}</span>
          </div>
        );
      })}
    </div>
  );
}
