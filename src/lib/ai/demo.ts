import {
  WB_TITLE_MAX,
  type CardInput,
  type CardOutput,
  type ReviewsInput,
  type ReviewsOutput,
  type RewriteInput,
  type RewriteOutput,
} from "./schemas";

const lines = (s: string) =>
  s
    .split(/[\n;]+/)
    .map((x) => x.replace(/^[-•*\s]+/, "").trim())
    .filter(Boolean);

function cut(s: string, max: number) {
  if (s.length <= max) return s;
  const short = s.slice(0, max);
  return short
    .slice(0, short.lastIndexOf(" ") > 20 ? short.lastIndexOf(" ") : max)
    .replace(/[\s,;:–—-]+$/, "")
    .trim();
}

/** Шаблонная карточка из введённых данных — показывает, как будет выглядеть результат. */
export function demoCard(i: CardInput): CardOutput {
  // Быстрый режим: первая строка — название, остальное — характеристики
  const rawLines = lines(i.raw);
  const specs = lines(i.specs).length ? lines(i.specs) : rawLines.slice(1, 6);
  const benefits = lines(i.benefits);
  const firstSpecs = specs.slice(0, 2).join(", ");
  const name = i.name.trim() || cut(rawLines[0] ?? "Товар", 60);
  const cat = i.category.trim();

  const titleWb = cut([name, firstSpecs].filter(Boolean).join(", "), WB_TITLE_MAX);
  const titleOzon = [cat && !name.toLowerCase().includes(cat.toLowerCase()) ? cat : "", name, specs.slice(0, 4).join(", ")]
    .filter(Boolean)
    .join(" ");

  const bens = (benefits.length ? benefits : ["Качественные материалы", "Удобно в использовании", "Продуманные детали", "Подходит в подарок", "Быстрая доставка"]).slice(0, 5);
  const who = i.audience ? ` Отлично подойдёт: ${i.audience.trim()}.` : "";

  const description = [
    `${name}${cat ? ` (${cat.toLowerCase()})` : ""} — продуманная вещь на каждый день.${who}`,
    bens.length ? `Почему выбирают нас:\n${bens.map((b) => `— ${b}`).join("\n")}` : "",
    specs.length ? `Характеристики:\n${specs.map((s) => `— ${s}`).join("\n")}` : "",
    "Добавьте товар в корзину и оцените качество сами. Если возникнут вопросы — напишите нам, мы быстро ответим.",
    "[Генерация в стадии доработки: это шаблон. Скоро текст будет уникальным и продающим.]",
  ]
    .filter(Boolean)
    .join("\n\n");

  const base = [name, cat, ...specs.slice(0, 3)].filter(Boolean).map((s) => s.toLowerCase());
  const keywords = Array.from(
    new Set([
      ...base,
      `${name.toLowerCase()} купить`,
      `${name.toLowerCase()} недорого`,
      cat ? `${cat.toLowerCase()} купить` : "",
      cat ? `${cat.toLowerCase()} в подарок` : "",
    ].filter(Boolean)),
  );

  return { titleWb, titleOzon, description, benefits: bens.map((b) => cut(b, 40)), keywords };
}

/** Без нейросети: короче — обрезаем, иначе возвращаем как есть с пометкой. */
export function demoRewrite(i: RewriteInput): RewriteOutput {
  if (i.action === "shorter") {
    if (i.block === "benefits" || i.block === "keywords") {
      const items = lines(i.current);
      return { value: items.slice(0, Math.max(1, Math.ceil(items.length / 2))).join("\n") };
    }
    if (i.block === "description") {
      const paras = i.current.split(/\n\s*\n/);
      return { value: paras.slice(0, Math.max(1, Math.ceil(paras.length / 2))).join("\n\n") };
    }
    return { value: cut(i.current, Math.max(20, Math.round(i.current.length * 0.7))) };
  }
  return { value: i.current };
}

export function demoReviews(i: ReviewsInput): ReviewsOutput {
  const friendly = i.tone === "friendly";
  const sign = i.signature || (i.shopName ? `Команда ${i.shopName}` : "");
  return {
    replies: i.reviews.map((r, idx) => {
      let body: string;
      if (r.rating >= 4) {
        body = friendly
          ? "Спасибо огромное за тёплый отзыв! Очень рады, что покупка понравилась. Будем ждать вас снова!"
          : "Благодарим за отзыв и высокую оценку. Рады, что товар соответствует ожиданиям. Будем рады видеть вас снова.";
      } else if (r.rating === 3) {
        body = friendly
          ? "Спасибо, что поделились мнением! Нам важно, чтобы всё было идеально. Напишите, пожалуйста, что можно улучшить — мы обязательно учтём."
          : "Благодарим за отзыв. Нам важно ваше мнение — уточните, пожалуйста, что можно улучшить, и мы учтём это в работе.";
      } else {
        body = friendly
          ? "Нам очень жаль, что покупка расстроила. Пожалуйста, напишите нам в чат продавца — разберёмся и постараемся помочь."
          : "Приносим извинения за доставленные неудобства. Просим связаться с нами через чат продавца — мы разберём ситуацию.";
      }
      return { index: idx + 1, reply: [body, sign].filter(Boolean).join("\n") };
    }),
  };
}
