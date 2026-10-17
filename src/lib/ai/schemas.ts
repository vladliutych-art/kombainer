import { z } from "zod";

export const WB_TITLE_MAX = 60;
export const OZON_TITLE_MAX = 200;
export const MAX_REVIEWS = 20;

export const CardInput = z.object({
  marketplace: z.enum(["wb", "ozon", "both"]),
  name: z.string().trim().min(2).max(200),
  category: z.string().trim().max(200).default(""),
  specs: z.string().trim().max(3000).default(""),
  benefits: z.string().trim().max(2000).default(""),
  audience: z.string().trim().max(500).default(""),
});
export type CardInput = z.infer<typeof CardInput>;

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
  | { ok: true; demo: boolean; data: T; remaining: number | null }
  | { ok: false; error: string };
