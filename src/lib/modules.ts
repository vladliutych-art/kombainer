import {
  BarChart3,
  Bell,
  Calculator,
  Image as ImageIcon,
  MessageSquareText,
  PenLine,
  Plug,
  Settings,
  type LucideIcon,
} from "lucide-react";

export interface AppModule {
  slug: string;
  href: string;
  title: string;
  short: string;
  description: string;
  icon: LucideIcon;
  ready: boolean;
  /** Работает, но ещё дорабатывается */
  beta?: boolean;
}

export const MODULES: AppModule[] = [
  {
    slug: "profit",
    href: "/app/profit",
    title: "Прибыль",
    short: "Чистая прибыль по каждому товару",
    description:
      "Загрузите отчёт WB или Ozon — увидите, сколько реально заработал каждый товар после комиссий, логистики, хранения, штрафов, рекламы и налогов.",
    icon: BarChart3,
    ready: true,
  },
  {
    slug: "unit",
    href: "/app/unit",
    title: "Юнит-экономика",
    short: "Посчитать товар до закупки",
    description:
      "Введите цену, себестоимость и комиссию — калькулятор покажет прибыль с одной штуки и минимальную цену без убытка.",
    icon: Calculator,
    ready: true,
  },
  {
    slug: "cards",
    href: "/app/cards",
    title: "Карточки",
    short: "Заголовок, описание и ключевые слова",
    description:
      "ИИ пишет продающий заголовок, описание и подбирает ключевые слова под требования Wildberries и Ozon.",
    icon: PenLine,
    ready: true,
    beta: true,
  },
  {
    slug: "infographics",
    href: "/app/infographics",
    title: "Инфографика",
    short: "Картинки для карточки по шаблонам",
    description:
      "Готовые шаблоны инфографики: загрузите фото товара, впишите преимущества — получите слайды для карточки.",
    icon: ImageIcon,
    ready: true,
  },
  {
    slug: "reviews",
    href: "/app/reviews",
    title: "Отзывы",
    short: "Ответы на отзывы с помощью ИИ",
    description:
      "Вставьте сразу пачку отзывов — ИИ напишет вежливый ответ на каждый в вашем стиле, останется только скопировать.",
    icon: MessageSquareText,
    ready: true,
    beta: true,
  },
  {
    slug: "news",
    href: "/app/news",
    title: "Изменения площадок",
    short: "Комиссии, штрафы, новые правила",
    description:
      "Лента изменений Wildberries и Ozon простым языком: что поменялось и как это ударит по вашей прибыли.",
    icon: Bell,
    ready: true,
  },
  {
    slug: "api",
    href: "/app/api",
    title: "Подключение по API",
    short: "Данные без ручной загрузки",
    description:
      "Автоматическая загрузка продаж и расходов из кабинетов WB и Ozon — без скачивания отчётов.",
    icon: Plug,
    ready: false,
  },
];

export const SETTINGS_MODULE = {
  href: "/app/settings",
  title: "Настройки",
  icon: Settings,
};
