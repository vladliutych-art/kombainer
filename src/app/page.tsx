import Link from "next/link";
import { ArrowRight, Check, ShieldCheck } from "lucide-react";
import { Logo } from "@/components/Logo";
import { MODULES } from "@/lib/modules";

const PAINS = [
  { title: "«Продал на 100 000 — на счёт пришло 65 000»", text: "Комиссии, логистика, хранение, штрафы и реклама приходят разными отчётами. Комбайнер собирает их в одну понятную цифру." },
  { title: "Выручку считают прибылью", text: "По опросам, чистую прибыль отслеживает лишь каждый пятый селлер. Остальные узнают об убытке, когда заканчиваются деньги." },
  { title: "Правила меняются каждый месяц", text: "Новая оферта, новые штрафы, рост комиссий. Мы показываем, как изменения бьют именно по вашим товарам." },
];

export default function Home() {
  return (
    <div className="min-h-screen">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5">
        <Logo />
        <nav className="flex items-center gap-2 text-sm">
          <a href="#modules" className="hidden rounded-lg px-3 py-2 font-medium hover:bg-brand-soft sm:block">Возможности</a>
          <a href="#price" className="hidden rounded-lg px-3 py-2 font-medium hover:bg-brand-soft sm:block">Цена</a>
          <Link href="/app/profit" className="rounded-lg bg-brand px-4 py-2 font-semibold text-white hover:opacity-90">
            Открыть кабинет
          </Link>
        </nav>
      </header>

      <section className="mx-auto max-w-6xl px-4 pb-16 pt-10 md:pt-16">
        <div className="max-w-3xl">
          <span className="rounded-full bg-accent-soft px-3 py-1 text-xs font-bold uppercase tracking-wide text-[#8a5a00]">
            Для продавцов Wildberries и Ozon · Беларусь и Россия
          </span>
          <h1 className="mt-5 text-4xl font-extrabold leading-tight md:text-6xl">
            Один комбайн <br className="hidden md:block" />
            для всей работы селлера
          </h1>
          <p className="mt-5 max-w-2xl text-lg text-muted">
            Узнайте, сколько на самом деле зарабатывает каждый товар. Найдите позиции, которые работают в минус.
            Считайте юнит-экономику до закупки — а скоро и создавайте карточки и отвечайте на отзывы с помощью ИИ.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/app/profit" className="inline-flex items-center gap-2 rounded-xl bg-brand px-6 py-3 font-semibold text-white hover:opacity-90">
              Посчитать прибыль бесплатно <ArrowRight className="h-4 w-4" />
            </Link>
            <Link href="/app/unit" className="rounded-xl border border-border bg-surface px-6 py-3 font-semibold hover:bg-brand-soft">
              Калькулятор юнит-экономики
            </Link>
          </div>
          <p className="mt-4 flex items-center gap-2 text-sm text-muted">
            <ShieldCheck className="h-4 w-4 text-success" /> Отчёты считаются в вашем браузере и никуда не отправляются
          </p>
        </div>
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
        <p className="mt-2 text-muted">Все инструменты продавца в одном кабинете. Новые модули появляются по мере развития сервиса.</p>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {MODULES.map((m) => {
            const Icon = m.icon;
            return (
              <Link key={m.slug} href={m.href} className="group rounded-xl border border-border bg-surface p-5 transition hover:border-brand">
                <div className="flex items-center justify-between">
                  <span className={`grid h-10 w-10 place-items-center rounded-lg ${m.ready ? "bg-brand-soft text-brand" : "bg-accent-soft text-[#8a5a00]"}`}>
                    <Icon className="h-5 w-5" />
                  </span>
                  {m.ready && m.beta ? (
                    <span className="text-xs font-semibold text-brand">Бета</span>
                  ) : m.ready ? (
                    <span className="text-xs font-semibold text-success">Доступно</span>
                  ) : (
                    <span className="text-xs font-semibold text-[#8a5a00]">Скоро</span>
                  )}
                </div>
                <h3 className="mt-4 font-bold group-hover:text-brand">{m.title}</h3>
                <p className="mt-1 text-sm text-muted">{m.description}</p>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="bg-brand text-white">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 md:grid-cols-2">
          <div>
            <h2 className="text-3xl font-extrabold">Сделано с учётом Беларуси</h2>
            <p className="mt-3 text-white/80">
              Российские сервисы не знают про белорусские налоги и считают прибыль завышенной. Комбайнер — знает.
            </p>
          </div>
          <ul className="flex flex-col gap-3">
            {[
              "Учёт в BYN и пересчёт отчётов из российских рублей",
              "УСН 6% и другие режимы налогообложения",
              "НДС 20% на вознаграждение Ozon для белорусских продавцов",
              "Wildberries и Ozon в одном расчёте",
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
            <p className="mt-2 text-sm text-muted">Пока сервис в бета-версии, все доступные модули открыты без оплаты.</p>
          </div>
          <div className="rounded-xl border-2 border-accent bg-surface p-6">
            <div className="text-sm font-semibold text-muted">После запуска</div>
            <div className="mt-2 text-4xl font-extrabold">
              от 19 BYN <span className="text-lg font-semibold text-muted">/ мес</span>
            </div>
            <p className="mt-2 text-sm text-muted">Около 590 ₽. В разы дешевле крупных аналитических сервисов.</p>
          </div>
        </div>
      </section>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-8 text-sm text-muted md:flex-row md:justify-between">
          <span>© 2026 Комбайнер</span>
          <span>Сервис не связан с Wildberries и Ozon.</span>
        </div>
      </footer>
    </div>
  );
}
