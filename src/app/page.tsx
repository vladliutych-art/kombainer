import Link from "next/link";
import { ArrowRight, Check, ShieldCheck, Sparkles, TrendingDown, TrendingUp } from "lucide-react";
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
  cards: ["Карточка из любого текста", "Доработка по кусочкам", "Проверка на запрещённые слова"],
  infographics: ["5 слайдов в одном стиле", "Удаление фона в браузере", "Скачивание архивом"],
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

export default function Home() {
  return (
    <div className="min-h-screen overflow-x-hidden">
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-5">
        <Logo />
        <nav className="flex items-center gap-1 text-sm sm:gap-2">
          <a href="#modules" className="hidden rounded-lg px-3 py-2 font-medium hover:bg-brand-soft md:block">Возможности</a>
          <a href="#price" className="hidden rounded-lg px-3 py-2 font-medium hover:bg-brand-soft md:block">Цена</a>
          <Link href="/invest" className="hidden rounded-lg px-3 py-2 font-medium hover:bg-brand-soft md:block">Инвесторам</Link>
          <Link href="/app" className="rounded-lg bg-brand px-4 py-2 font-semibold text-white hover:opacity-90">
            Кабинет
          </Link>
        </nav>
      </header>

      <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 pb-16 pt-6 md:pt-12 lg:grid-cols-2">
        <div>
          <span className="rounded-full bg-accent-soft px-3 py-1 text-xs font-bold uppercase tracking-wide text-[#8a5a00]">
            Для продавцов Wildberries и Ozon · Беларусь и Россия
          </span>
          <h1 className="mt-5 text-4xl font-extrabold leading-tight md:text-5xl">Один комбайн для всей работы селлера</h1>
          <p className="mt-5 text-lg text-muted">
            Узнайте, сколько на самом деле зарабатывает каждый товар, найдите позиции в минусе, посчитайте новинку до закупки,
            сделайте карточку и инфографику и ответьте на отзывы — в одном кабинете.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/app?demo=1" className="inline-flex items-center gap-2 rounded-xl bg-brand px-6 py-3 font-semibold text-white hover:opacity-90">
              <Sparkles className="h-4 w-4" /> Попробовать на демо
            </Link>
            <Link href="/app/profit" className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface px-6 py-3 font-semibold hover:bg-brand-soft">
              Загрузить свой отчёт <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <p className="mt-4 flex items-center gap-2 text-sm text-muted">
            <ShieldCheck className="h-4 w-4 shrink-0 text-success" /> Без регистрации. Отчёты считаются в вашем браузере и никуда не отправляются.
          </p>
        </div>
        <HeroPreview />
      </section>

      <section className="border-y border-border bg-surface">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-14 md:grid-cols-3">
          {PAINS.map((p) => (
            <div key={p.title}>
              <h3 className="text-lg font-bold">{p.title}</h3>
              <p className="mt-2 text-sm text-muted">{p.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="modules" className="mx-auto max-w-6xl px-4 py-16">
        <h2 className="text-3xl font-extrabold">Что умеет Комбайнер</h2>
        <p className="mt-2 text-muted">Шесть инструментов, которые работают вместе: данные из отчёта подтягиваются в калькулятор, тексты карточки — в инфографику.</p>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {MODULES.filter((m) => m.ready).map((m) => {
            const Icon = m.icon;
            return (
              <Link key={m.slug} href={m.href} className="group flex flex-col rounded-xl border border-border bg-surface p-5 transition hover:border-brand">
                <div className="flex items-center justify-between">
                  <span className="grid h-10 w-10 place-items-center rounded-lg bg-brand-soft text-brand">
                    <Icon className="h-5 w-5" />
                  </span>
                  {m.beta && <span className="text-xs font-semibold text-brand">Бета</span>}
                </div>
                <h3 className="mt-4 font-bold group-hover:text-brand">{m.title}</h3>
                <p className="mt-1 text-sm text-muted">{m.description}</p>
                <ul className="mt-3 flex flex-col gap-1 text-sm">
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

      <section className="border-y border-border bg-surface">
        <div className="mx-auto max-w-6xl px-4 py-16">
          <h2 className="text-3xl font-extrabold">Три шага до ответа «сколько я заработал»</h2>
          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {STEPS.map((s) => (
              <div key={s.n} className="flex gap-4">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-accent text-lg font-extrabold text-brand">{s.n}</span>
                <div>
                  <h3 className="font-bold">{s.title}</h3>
                  <p className="mt-1 text-sm text-muted">{s.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-brand text-white">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 md:grid-cols-2">
          <div>
            <h2 className="text-3xl font-extrabold">Сделано с учётом Беларуси</h2>
            <p className="mt-3 text-white/80">Российские сервисы не знают про белорусские налоги и показывают прибыль выше реальной. Комбайнер — знает.</p>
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
      </section>

      <section id="price" className="mx-auto max-w-6xl px-4 py-16">
        <h2 className="text-3xl font-extrabold">Цена</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-border bg-surface p-6">
            <div className="text-sm font-semibold text-muted">Сейчас</div>
            <div className="mt-2 text-4xl font-extrabold">Бесплатно</div>
            <p className="mt-2 text-sm text-muted">Пока сервис в бета-версии, все модули открыты. Нейросеть — несколько генераций в день.</p>
          </div>
          <div className="rounded-xl border-2 border-accent bg-surface p-6">
            <div className="text-sm font-semibold text-muted">После запуска</div>
            <div className="mt-2 text-4xl font-extrabold">
              от 19 BYN <span className="text-lg font-semibold text-muted">/ мес</span>
            </div>
            <p className="mt-2 text-sm text-muted">Около 590 ₽. В разы дешевле крупных аналитических сервисов, с длинным бесплатным периодом.</p>
          </div>
        </div>
      </section>

      <section className="border-t border-border bg-surface">
        <div className="mx-auto max-w-3xl px-4 py-16">
          <h2 className="text-3xl font-extrabold">Частые вопросы</h2>
          <div className="mt-6 flex flex-col gap-3">
            {FAQ.map((f) => (
              <details key={f.q} className="rounded-xl border border-border bg-background p-4">
                <summary className="cursor-pointer font-semibold">{f.q}</summary>
                <p className="mt-2 text-sm text-muted">{f.a}</p>
              </details>
            ))}
          </div>
          <div className="mt-8 text-center">
            <Link href="/app?demo=1" className="inline-flex items-center gap-2 rounded-xl bg-brand px-6 py-3 font-semibold text-white hover:opacity-90">
              <Sparkles className="h-4 w-4" /> Попробовать на демо
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-8 text-sm text-muted md:flex-row md:justify-between">
          <span>© 2026 Комбайнер</span>
          <span className="flex gap-4">
            <Link href="/invest" className="hover:text-foreground">Инвесторам</Link>
            <span>Сервис не связан с Wildberries и Ozon.</span>
          </span>
        </div>
      </footer>
    </div>
  );
}

/** Картинка-превью кабинета на главной (статичная, на демо-цифрах). */
function HeroPreview() {
  const rows = [
    { name: "Леггинсы спортивные", mp: "WB", profit: "+1 383", good: true },
    { name: "Худи оверсайз хлопок", mp: "WB", profit: "+902", good: true },
    { name: "Термокружка 450 мл", mp: "Ozon", profit: "−171", good: false },
    { name: "Кабель USB-C 2 м", mp: "Ozon", profit: "−417", good: false },
  ];
  return (
    <div className="relative" aria-hidden>
      <div className="absolute -inset-4 -z-10 rounded-[2rem] bg-gradient-to-br from-brand-soft to-accent-soft" />
      <div className="rounded-2xl border border-border bg-surface p-5 shadow-xl">
        <div className="mb-4 flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-danger/60" />
          <span className="h-2.5 w-2.5 rounded-full bg-accent" />
          <span className="h-2.5 w-2.5 rounded-full bg-success/60" />
          <span className="ml-2 text-xs text-muted">Прибыль · демо-магазин</span>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {[
            ["Продажи", "33 792 BYN", ""],
            ["Площадки", "−41%", "text-muted"],
            ["Прибыль", "3 183 BYN", "text-success"],
          ].map(([l, v, c]) => (
            <div key={l} className="rounded-lg bg-background p-2.5">
              <div className="text-[10px] uppercase text-muted">{l}</div>
              <div className={`num text-sm font-extrabold sm:text-base ${c}`}>{v}</div>
            </div>
          ))}
        </div>
        <div className="mt-3 rounded-lg border border-danger/20 bg-danger-soft/60 p-3 text-xs">
          <b>Главное:</b> 5 товаров в минусе. «Кабель USB-C»: поднимите цену с 13 до 18 BYN.
        </div>
        <div className="mt-3 flex flex-col divide-y divide-border text-sm">
          {rows.map((r) => (
            <div key={r.name} className="flex items-center gap-2 py-2">
              <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${r.mp === "WB" ? "bg-[#f3e8ff] text-[#7e22ce]" : "bg-[#e0ecff] text-[#1d4ed8]"}`}>{r.mp}</span>
              <span className="flex-1 truncate">{r.name}</span>
              <span className={`num inline-flex items-center gap-1 font-bold ${r.good ? "text-success" : "text-danger"}`}>
                {r.good ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
                {r.profit}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
