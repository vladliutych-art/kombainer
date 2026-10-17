import "server-only";
import Anthropic from "@anthropic-ai/sdk";

export const MODEL = "claude-haiku-5-5";
export const DAILY_LIMIT = Number(process.env.AI_DAILY_LIMIT ?? 20);

let client: Anthropic | null = null;

/** null — ключа нет, работаем в демо-режиме. */
export function getClient(): Anthropic | null {
  if (!process.env.ANTHROPIC_API_KEY) return null;
  client ??= new Anthropic();
  return client;
}

// Простой лимит в памяти сервера: сбрасывается при перезапуске.
// Когда появится база данных, лимит переедет туда.
const usage = new Map<string, { day: string; count: number }>();

export function clientId(req: Request) {
  const fwd = req.headers.get("x-forwarded-for");
  return fwd?.split(",")[0].trim() || req.headers.get("x-real-ip") || "local";
}

/** Списывает одну генерацию. Возвращает остаток или null, если лимит исчерпан. */
export function takeQuota(id: string): number | null {
  const day = new Date().toISOString().slice(0, 10);
  const u = usage.get(id);
  const count = u && u.day === day ? u.count : 0;
  if (count >= DAILY_LIMIT) return null;
  usage.set(id, { day, count: count + 1 });
  return DAILY_LIMIT - count - 1;
}

export function refundQuota(id: string) {
  const u = usage.get(id);
  if (u && u.count > 0) u.count--;
}

export function friendlyError(e: unknown): string {
  if (e instanceof Anthropic.AuthenticationError)
    return "Ключ нейросети недействителен. Проверьте ANTHROPIC_API_KEY.";
  if (e instanceof Anthropic.PermissionDeniedError)
    return "Нет доступа к нейросети с этим ключом.";
  if (e instanceof Anthropic.RateLimitError)
    return "Нейросеть перегружена или закончился баланс. Попробуйте через минуту.";
  if (e instanceof Anthropic.BadRequestError)
    return "Нейросеть не приняла запрос. Попробуйте сократить текст.";
  if (e instanceof Anthropic.APIConnectionError)
    return "Нет связи с нейросетью. Проверьте интернет на сервере.";
  if (e instanceof Anthropic.APIError)
    return `Ошибка нейросети (${e.status}). Попробуйте ещё раз.`;
  return "Не удалось получить ответ. Попробуйте ещё раз.";
}
