import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check, Send, Sparkles } from "lucide-react";
import { Logo } from "@/components/Logo";
import { MODULES } from "@/lib/modules";

export const metadata: Metadata = {
  title: "Комбайнер — для инвесторов",
  description: "Сервис-комбайн для продавцов Wildberries и Ozon: рынок, продукт, модель и план развития.",
};

const SRC = {
  ecomhub: "https://ecomhub.ru/marketplace-sellers-profile-2025-russian-goods-wildberries-ozon-yandexbank-turnover-advertising/",
  inclient: "https://inclient.ru/marketplaces-stats/",
  podelu: "https://podelu.by/article/tendencii-marketplejsov-v-2026-godu-zolotoj-vek-belorusskih-brendov-i-zakat-mikrosellerov-v-rossii",
  kommersant: "https://www.kommersant.ru/doc/8462726",
  onliner: "https://money.onliner.by/2026/08/21/wb-belorusskie-sellery",
  revenuegeeks: "https://revenuegeeks.com/sellerboard-pricing/",
};

const CONTACT = {
  telegram: "Best_PKM_user",
  name: "Влад Лютыч",
  role: "основатель",
};
const TG_URL = `https://t.me/${CONTACT.telegram}`;

const STATS = [
  { value: "1,2–1,3 млн", label: "продавцов зарегистрировано на WB и Ozon", src: SRC.inclient },
  { value: "22%", label: "продавцов отслеживают чистую прибыль — остальные считают выручку", src: SRC.ecomhub },
  { value: "31–33%", label: "цены забирают площадки (было 20–22%), с логистикой и рекламой — до 50–70%", src: SRC.podelu },
  { value: "15–22 тыс.", label: "белорусских продавцов на WB, рост ~20% в год", src: SRC.onliner },
];

const COMPETITORS = [
  ["MPSTATS", "от 6 990 ₽, полный тариф 30–50 тыс. ₽", "Мощная аналитика, но дорого для малого продавца"],
  ["Ozon Premium", "9 990–70 000 ₽", "Только Ozon, без себестоимости и налогов"],
  ["Restata, Mpfinassist, Sellerdata", "690–2 500 ₽", "Только прибыль, без белорусских налогов"],
  ["Бесплатные боты и Excel", "0 ₽", "Нет налогов, советов и связки с другими задачами"],
];

const ROADMAP = [
  { when: "Сейчас", what: "Бета-версия: 6 модулей работают, сайт открыт, ИИ подключён" },
  { when: "Ноябрь–декабрь 2026", what: "Проверка спроса: 15–20 платящих продавцов через бухгалтеров и чаты селлеров" },
  { when: "I квартал 2027", what: "Аккаунты и облачное хранение, оплата, Telegram-бот с еженедельной сводкой прибыли" },
  { when: "II квартал 2027", what: "Подключение по API через каталог решений WB и OAuth Ozon, выход на Россию" },
  { when: "2027", what: "Казахстан и Kaspi, партнёрская программа для бухгалтеров и курсов" },
];

const glass = "rounded-2xl border border-white/[0.08] bg-white/[0.03]";

export default function InvestPage() {
  return (
    <div className="theme-dark relative min-h-screen overflow-x-hidden">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[700px]">
        <div className="kmb-glow absolute left-1/2 top-[-280px] h-[560px] w-[860px] max-w-[160vw] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(76,201,138,0.24),transparent)]" />
      </div>
      <div className="relative">
      <header className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-5">
        <Logo />
        <div className="flex items-center gap-2">
          <a href={TG_URL} target="_blank" rel="noopener noreferrer" className="hidden items-center gap-1.5 rounded-full border border-white/15 px-4 py-2 text-sm font-semibold hover:bg-white/[0.06] sm:inline-flex">
            <Send className="h-4 w-4" /> Связаться
          </a>
          <Link href="/app?demo=1" className="inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-sm font-bold text-[#1b1406] hover:brightness-110">
            <Sparkles className="h-4 w-4" /> Демо
          </Link>
        </div>
      </header>

      <section className="mx-auto max-w-5xl px-4 pb-12 pt-6">
        <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs font-semibold text-muted">
          <span className="h-1.5 w-1.5 rounded-full bg-accent shadow-[0_0_8px_#f2b33d]" />
          Для инвесторов и партнёров
        </span>
        <h1 className="mt-5 text-4xl font-bold leading-[1.1] tracking-tight md:text-5xl">Комбайнер помогает продавцам маркетплейсов зарабатывать, а не просто продавать</h1>
        <p className="mt-5 max-w-3xl text-lg text-muted">
          Один недорогой сервис вместо пяти: прибыль по каждому товару, юнит-экономика, карточки, инфографика, ответы на отзывы
          и изменения правил площадок. Старт — Беларусь, где у продавцов нет инструментов под местные налоги, дальше Россия и СНГ.
        </p>
      </section>

      <section>
        <div className="mx-auto grid max-w-5xl gap-4 px-4 py-8 sm:grid-cols-2 lg:grid-cols-4">
          {STATS.map((s) => (
            <a key={s.label} href={s.src} target="_blank" rel="noopener noreferrer" className={`${glass} p-5 transition hover:border-accent/40`}>
              <div className="num text-3xl font-bold text-accent">{s.value}</div>
              <div className="mt-1 text-sm text-muted">{s.label}</div>
              <div className="mt-2 text-[11px] text-muted underline">источник</div>
            </a>
          ))}
        </div>
      </section>

      <Section title="Проблема">
        <p>
          Площадки забирают всё большую долю цены, правила и штрафы меняются каждый месяц, а расходы приходят разными отчётами.
          Типичная картина: в кабинете 100 000 продаж, на счёт пришло 65 000 — и продавец не знает, какой товар его кормит, а какой
          тянет в минус. В 2025 году число активных продавцов впервые сократилось на 6,9%{" "}
          (<a className="text-brand underline" href={SRC.kommersant} target="_blank" rel="noopener noreferrer">Коммерсант</a>) — уходят те, кто не считает деньги.
        </p>
        <p className="mt-3">
          Белорусским продавцам сложнее всех: российские сервисы не учитывают BYN, УСН и НДС 20% на услуги Ozon и показывают прибыль выше реальной.
          Продажи белорусских товаров на WB за 2025 год выросли на 40%, до 2,3 млрд BYN (
          <a className="text-brand underline" href={SRC.onliner} target="_blank" rel="noopener noreferrer">Onliner</a>), а инструментов под них нет.
        </p>
      </Section>

      <Section title="Решение — уже работает">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {MODULES.filter((m) => m.ready).map((m) => {
            const Icon = m.icon;
            return (
              <div key={m.slug} className={`${glass} p-5`}>
                <div className="flex items-center gap-2 font-bold">
                  <Icon className="h-4 w-4 text-brand" /> {m.title}
                </div>
                <p className="mt-1 text-sm text-muted">{m.short}</p>
              </div>
            );
          })}
        </div>
        <Link href="/app?demo=1" className="mt-5 inline-flex items-center gap-2 font-semibold text-brand hover:underline">
          Открыть демо-кабинет <ArrowRight className="h-4 w-4" />
        </Link>
      </Section>

      <Section title="Конкуренты и наше отличие">
        {/* Телефон: карточки вместо широкой таблицы */}
        <div className="flex flex-col gap-2 md:hidden">
          {COMPETITORS.map(([n, p, w]) => (
            <div key={n} className={`${glass} p-4`}>
              <div className="font-semibold">{n}</div>
              <div className="mt-0.5 text-sm">{p}</div>
              <div className="mt-1 text-sm text-muted">{w}</div>
            </div>
          ))}
          <div className="rounded-2xl border border-accent/60 bg-accent/[0.06] p-4">
            <div className="font-extrabold text-accent">Комбайнер</div>
            <div className="mt-0.5 text-sm font-semibold">от 19 BYN (~590 ₽)</div>
            <div className="mt-1 text-sm">Все задачи продавца в одном месте, белорусские налоги, советы простым языком</div>
          </div>
        </div>
        <div className={`${glass} hidden overflow-x-auto md:block`}>
          <table className="w-full min-w-[560px] text-sm">
            <thead className="text-left text-xs uppercase text-muted">
              <tr>
                <th className="px-4 py-3">Кто</th>
                <th className="px-4 py-3">Цена в месяц</th>
                <th className="px-4 py-3">Ограничение</th>
              </tr>
            </thead>
            <tbody>
              {COMPETITORS.map(([n, p, w]) => (
                <tr key={n} className="border-t border-white/[0.08]">
                  <td className="px-4 py-3 font-semibold">{n}</td>
                  <td className="px-4 py-3">{p}</td>
                  <td className="px-4 py-3 text-muted">{w}</td>
                </tr>
              ))}
              <tr className="border-t-2 border-accent/60 bg-accent/[0.06]">
                <td className="px-4 py-3 font-extrabold text-accent">Комбайнер</td>
                <td className="px-4 py-3 font-semibold">от 19 BYN (~590 ₽)</td>
                <td className="px-4 py-3">Все задачи продавца в одном месте, белорусские налоги, советы простым языком</td>
              </tr>
            </tbody>
          </table>
        </div>
        <ul className="mt-5 flex flex-col gap-2">
          {[
            "Единственный найденный сервис с учётом BYN, УСН 6% и НДС на услуги Ozon для белорусских продавцов",
            "Не только цифры, а конкретные действия: минимальная цена, что исправить, список дел",
            "Не требует доступа к кабинету: работает с выгрузками отчётов, данные остаются у продавца",
            "Путь sellerboard (Amazon, $19–79/мес): сначала точная прибыль, затем остальные инструменты",
          ].map((t) => (
            <li key={t} className="flex items-start gap-2">
              <Check className="mt-0.5 h-5 w-5 shrink-0 text-success" /> {t}
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Модель">
        <div className="grid gap-4 md:grid-cols-3">
          {[
            ["Подписка", "от 19 BYN / ~590 ₽ в месяц, длинный бесплатный период — минимум один полный финансовый отчёт"],
            ["Экономика клиента", "≈14 месяцев жизни при оттоке 7%/мес, ≈240 BYN выручки с клиента; привлечение должно стоить до ~80 BYN"],
            ["Каналы", "Бухгалтерские фирмы и союзы предпринимателей (партнёрские 20–25%), чаты селлеров, недорогая реклама в Telegram"],
          ].map(([t, d]) => (
            <div key={t} className={`${glass} p-5`}>
              <div className="font-bold">{t}</div>
              <p className="mt-1 text-sm text-muted">{d}</p>
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs text-muted">Расчёты — оценка на допущениях, отраслевых замеров по этой нише нет.</p>
      </Section>

      <Section title="План">
        <ol className="flex flex-col gap-3">
          {ROADMAP.map((r) => (
            <li key={r.when} className={`${glass} flex flex-col gap-1 p-5 sm:flex-row sm:gap-4`}>
              <span className="w-48 shrink-0 font-bold text-accent">{r.when}</span>
              <span>{r.what}</span>
            </li>
          ))}
        </ol>
      </Section>

      <Section title="Риски — честно">
        <ul className="flex list-disc flex-col gap-2 pl-5 text-muted">
          <li>Площадки меняют правила и продают собственную аналитику. Защита — то, чего площадки делать не станут: себестоимость, налоги, сведение WB и Ozon.</li>
          <li>Доступ к API WB для облачных сервисов — только через платный каталог решений. Поэтому первая версия работает с выгрузками отчётов.</li>
          <li>Рынок Беларуси небольшой — это стартовая площадка, основная выручка — Россия и СНГ.</li>
          <li>Налоговая логика РБ трактуется по-разному — проверяем её с бухгалтерами-партнёрами.</li>
        </ul>
      </Section>

      <section className="mx-auto max-w-5xl px-4 py-12">
        <div className="relative overflow-hidden rounded-2xl border border-brand/25 bg-[linear-gradient(135deg,rgba(76,201,138,0.16),rgba(76,201,138,0.03))] px-6 py-14 text-center">
          <div aria-hidden className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[radial-gradient(closest-side,rgba(76,201,138,0.3),transparent)]" />
          <div className="relative">
          <h2 className="text-3xl font-bold tracking-tight">Обсудим?</h2>
          <p className="mx-auto mt-2 max-w-xl text-muted">
            Расскажу о продукте, цифрах и планах, отвечу на вопросы. Демо-магазин на WB и Ozon открывается без регистрации.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <a href={TG_URL} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-full bg-accent px-6 py-3 font-bold text-[#1b1406] shadow-[0_0_30px_-6px_rgba(242,179,61,0.7)] hover:brightness-110">
              <Send className="h-4 w-4" /> Написать в Telegram
            </a>
            <Link href="/app?demo=1" className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.04] px-6 py-3 font-semibold hover:bg-white/[0.08]">
              <Sparkles className="h-4 w-4" /> Открыть демо
            </Link>
          </div>
          <p className="mt-5 text-sm text-muted">
            {CONTACT.name}, {CONTACT.role} ·{" "}
            <a href={TG_URL} target="_blank" rel="noopener noreferrer" className="underline">
              @{CONTACT.telegram}
            </a>
          </p>
          </div>
        </div>
      </section>

      <footer className="mx-auto max-w-5xl px-4 py-8 text-xs text-muted">
        Цифры рынка — из открытых источников (ссылки в карточках). © 2026 Комбайнер. Сервис не связан с Wildberries и Ozon.
      </footer>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mx-auto max-w-5xl px-4 py-12">
      <h2 className="mb-5 text-2xl font-bold tracking-tight md:text-3xl">{title}</h2>
      <div className="text-base leading-relaxed">{children}</div>
    </section>
  );
}
