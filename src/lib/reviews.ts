import * as XLSX from "xlsx";
import { lintText, type LintIssue } from "./cardLint";
import { readWorkbook, toNum } from "./parsers";

export type Tone = "friendly" | "business";

export interface ReplyTemplate {
  id: string;
  name: string;
  friendly: string;
  business: string;
  custom?: boolean;
}

/** Готовые ответы на типичные ситуации. */
export const SITUATIONS: ReplyTemplate[] = [
  {
    id: "size",
    name: "Не подошёл размер",
    friendly: "Спасибо, что поделились! Очень жаль, что размер не подошёл. Загляните, пожалуйста, в таблицу размеров в карточке — там указаны точные мерки. Если сомневаетесь, напишите нам в чат продавца, поможем подобрать.",
    business: "Благодарим за отзыв. Сожалеем, что размер не подошёл. Рекомендуем свериться с таблицей размеров в карточке товара. Если потребуется помощь с выбором, напишите нам в чат продавца.",
  },
  {
    id: "defect",
    name: "Брак или повреждение",
    friendly: "Нам очень жаль, что товар пришёл с дефектом — так быть не должно. Пожалуйста, напишите нам в чат продавца с фото, мы обязательно разберёмся.",
    business: "Приносим извинения за ситуацию с качеством товара. Просим связаться с нами через чат продавца и приложить фото — мы разберём каждый случай.",
  },
  {
    id: "delivery",
    name: "Долгая доставка",
    friendly: "Понимаем, ждать всегда неприятно, и просим прощения за задержку. Сроки доставки зависят от службы маркетплейса, но мы передали ваш отзыв и стараемся отгружать заказы как можно быстрее.",
    business: "Приносим извинения за задержку. Сроки доставки определяются логистикой маркетплейса; со своей стороны мы отгружаем заказы в кратчайшие сроки.",
  },
  {
    id: "color",
    name: "Цвет не как на фото",
    friendly: "Спасибо за отзыв! Оттенок может немного отличаться из-за настроек экрана и освещения при съёмке. Нам жаль, что ожидания не совпали — напишите в чат продавца, подскажем, какой цвет лучше подойдёт.",
    business: "Благодарим за отзыв. Оттенок на экране может отличаться от реального из-за настроек дисплея. Если у вас есть вопросы по цвету, напишите нам в чат продавца.",
  },
  {
    id: "thanks",
    name: "Благодарность",
    friendly: "Спасибо огромное за тёплый отзыв! Очень рады, что покупка понравилась. Будем ждать вас снова!",
    business: "Благодарим за отзыв и высокую оценку. Рады, что товар соответствует вашим ожиданиям. Будем рады видеть вас снова.",
  },
];

/** Варианты на позитив, чтобы ответы не повторялись слово в слово. */
const POSITIVE: Record<Tone, string[]> = {
  friendly: [
    "Спасибо огромное за тёплый отзыв! Очень рады, что покупка понравилась. Будем ждать вас снова!",
    "Ура, нам очень приятно! Спасибо, что нашли время написать. Носите с удовольствием!",
    "Спасибо за высокую оценку! Такие слова вдохновляют нас работать ещё лучше.",
    "Очень рады, что вам всё понравилось! Спасибо, что выбрали нас — заглядывайте ещё.",
    "Благодарим за отзыв! Приятно знать, что товар оправдал ожидания. Хорошего дня!",
  ],
  business: [
    "Благодарим за отзыв и высокую оценку. Рады, что товар соответствует вашим ожиданиям.",
    "Спасибо за обратную связь. Нам важно, что покупка вас порадовала. Будем рады видеть вас снова.",
    "Благодарим за выбор нашего магазина и положительный отзыв.",
    "Спасибо за отзыв. Рады, что товар вам подошёл.",
  ],
};

export function positiveReply(tone: Tone, n: number) {
  const list = POSITIVE[tone];
  return list[n % list.length];
}

const SITUATION_RULES: [string, RegExp][] = [
  ["size", /размер|маломер|большемер|маленьк|велик|не подош|не сел/i],
  ["defect", /брак|дефект|затяжк|дыр|сломан|порван|трещин|не работает|пятн|запах|бракован/i],
  ["delivery", /доставк|долго|ждал|опозда|задерж|курьер/i],
  ["color", /цвет|оттен|не как на фото|не соответству/i],
];

/** Подсказка, какой шаблон подходит к отзыву. */
export function detectSituation(text: string, rating: number): string | null {
  if (rating === 5) return "thanks";
  // На 4★ тоже бывают жалобы («хорошо, но маломерит») — сначала ищем ситуацию
  for (const [id, re] of SITUATION_RULES) if (re.test(text)) return id;
  return rating >= 4 ? "thanks" : null;
}

export function withSignature(text: string, signature: string, shopName: string) {
  const sign = signature.trim() || (shopName.trim() ? `Команда ${shopName.trim()}` : "");
  return sign ? `${text}\n${sign}` : text;
}

// В JS «\b» не работает с кириллицей, поэтому границы слов задаём через \p{L}
const PROMISE_RULES: { re: RegExp; why: string }[] = [
  { re: /верн[её]м (вам )?деньги|возврат (денег|средств)|компенсац\S*|возместим/iu, why: "обещание возврата денег или компенсации — решение принимает площадка" },
  { re: /промокод|скидк\S* на следующ|подарок за отзыв|бесплатно (отправим|вышлем)/iu, why: "бонусы за отзыв запрещены правилами площадок" },
  { re: /вы сами|ваша вина|вы неправильно|надо было|читайте внимательн/iu, why: "звучит как спор с покупателем" },
];

export function lintReply(text: string): LintIssue[] {
  const issues: LintIssue[] = PROMISE_RULES.filter((r) => r.re.test(text)).map((r) => ({
    level: "error" as const,
    text: `«${text.match(r.re)?.[0]}» — ${r.why}.`,
  }));
  // Общие правила: контакты, ссылки, другие площадки, капс
  return [...issues, ...lintText(text).filter((i) => !/превосходная|оригинал|акции|сертифиц/.test(i.text))];
}

export interface ParsedReview {
  text: string;
  rating: number;
  product: string;
}

const norm = (v: unknown) => String(v ?? "").toLowerCase().replace(/ё/g, "е").trim();

/** Отзывы из Excel/CSV: ищем колонки с текстом, достоинствами, недостатками и оценкой. */
export async function parseReviewsFile(file: File): Promise<ParsedReview[]> {
  const wb = await readWorkbook(file);
  const rows = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: "" });
  const hi = rows.slice(0, 20).findIndex((r) => r.some((c) => /отзыв|текст|комментар|достоинств|недостат/.test(norm(c))));
  if (hi < 0) throw new Error("Не нашли колонку с текстом отзыва. Нужна колонка «Текст», «Отзыв» или «Комментарий».");
  const h = rows[hi].map(norm);
  const col = (re: RegExp) => h.findIndex((x) => re.test(x));
  const c = {
    text: col(/^(текст|отзыв|комментар)|текст отзыва|комментарий/),
    pros: col(/достоинств/),
    cons: col(/недостат/),
    rating: col(/оценк|рейтинг|звезд/),
    product: col(/наименован|товар|артикул/),
  };
  const out: ParsedReview[] = [];
  for (const r of rows.slice(hi + 1)) {
    const parts = [
      c.text >= 0 ? String(r[c.text] ?? "").trim() : "",
      c.pros >= 0 && String(r[c.pros] ?? "").trim() ? `Достоинства: ${String(r[c.pros]).trim()}` : "",
      c.cons >= 0 && String(r[c.cons] ?? "").trim() ? `Недостатки: ${String(r[c.cons]).trim()}` : "",
    ].filter(Boolean);
    const text = parts.join("\n");
    if (!text) continue;
    const rating = c.rating >= 0 ? Math.round(toNum(r[c.rating] as string)) : 5;
    out.push({
      text: text.slice(0, 3000),
      rating: rating >= 1 && rating <= 5 ? rating : 5,
      product: c.product >= 0 ? String(r[c.product] ?? "").trim() : "",
    });
  }
  if (!out.length) throw new Error("В файле не нашлось ни одного отзыва.");
  return out;
}
