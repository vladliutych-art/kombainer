import { z } from "zod";

export const WB_TITLE_MAX = 60;
export const OZON_TITLE_MAX = 200;
export const MAX_REVIEWS = 20;

export const CardInput = z
  .object({
    marketplace: z.enum(["wb", "ozon", "both"]),
    name: z.string().trim().max(200).default(""),
    category: z.string().trim().max(200).default(""),
    specs: z.string().trim().max(3000).default(""),
    benefits: z.string().trim().max(2000).default(""),
    audience: z.string().trim().max(500).default(""),
    /** Быстрый режим: всё о товаре одним текстом */
    raw: z.string().trim().max(6000).default(""),
  })
  .refine((i) => i.name.length >= 2 || i.raw.length >= 20, {
    message: "Укажите название товара или вставьте текст о нём",
  });
export type CardInput = z.infer<typeof CardInput>;

export const CARD_BLOCKS = ["titleWb", "titleOzon", "description", "benefits", "keywords"] as const;
export type CardBlock = (typeof CARD_BLOCKS)[number];
export const REWRITE_ACTIONS = ["rewrite", "shorter", "emotional"] as const;

/** Доработка одного блока карточки */
export const RewriteInput = z.object({
  block: z.enum(CARD_BLOCKS),
  action: z.enum(REWRITE_ACTIONS),
  current: z.string().trim().min(1).max(6000),
  name: z.string().trim().max(200).default(""),
  marketplace: z.enum(["wb", "ozon", "both"]).default("both"),
});
export type RewriteInput = z.infer<typeof RewriteInput>;

export const RewriteOutput = z.object({
  value: z.string().describe("Новый текст блока. Для списков — по одному пункту на строку"),
});
export type RewriteOutput = z.infer<typeof RewriteOutput>;

export const CardOutput = z.object({
  titleWb: z.string().describe(`Заголовок для Wildberries, не длиннее ${WB_TITLE_MAX} символов`),
  titleOzon: z.string().describe("Заголовок для Ozon: тип товара, бренд/модель, ключевые характеристики"),
  description: z.string().describe("Продающее описание 1000–2000 символов, абзацы через пустую строку"),
  benefits: z.array(z.string()).describe("5 коротких преимуществ для инфографики, до 40 символов каждое"),
  keywords: z.array(z.string()).describe("15–25 поисковых запросов покупателей"),
});
export type CardOutput = z.infer<typeof CardOutput>;

export const ReviewTone = z.enum(["friendly", "business"]);

export const ReviewsInput = z.object({
  shopName: z.string().trim().max(100).default(""),
  signature: z.string().trim().max(200).default(""),
  tone: ReviewTone.default("friendly"),
  reviews: z
    .array(
      z.object({
        text: z.string().trim().min(1).max(3000),
        rating: z.number().int().min(1).max(5),
        /** Прошлый ответ — если просят другой вариант */
        previous: z.string().trim().max(2000).optional(),
      }),
    )
    .min(1)
    .max(MAX_REVIEWS),
});
export type ReviewsInput = z.infer<typeof ReviewsInput>;

export const ReviewsOutput = z.object({
  replies: z.array(
    z.object({
      index: z.number().int().describe("Номер отзыва из запроса, начиная с 1"),
      reply: z.string().describe("Готовый ответ продавца"),
    }),
  ),
});
export type ReviewsOutput = z.infer<typeof ReviewsOutput>;

/** Ответ наших API-маршрутов. */
export type AiResponse<T> =
  | { ok: true; demo: boolean; locked?: boolean; data: T; remaining: number | null }
  | { ok: false; error: string };
