import "server-only";

// Нейросеть Kimi (Moonshot AI), OpenAI-совместимый API
export const KIMI_BASE_URL = process.env.KIMI_BASE_URL ?? "https://api.moonshot.ai/v1";
// kimi-k2.6 без «размышлений»: быстро и примерно в 5–10 раз дешевле kimi-k3
export const MODEL = process.env.KIMI_MODEL ?? "kimi-k2.6";
const THINKING = process.env.KIMI_THINKING ?? "disabled";
/** Лимит генераций на одного посетителя в день */
export const DAILY_LIMIT = Number(process.env.AI_DAILY_LIMIT ?? 10);
/** Общий лимит генераций в день на весь сайт — защита баланса */
export const GLOBAL_DAILY_LIMIT = Number(process.env.AI_GLOBAL_DAILY_LIMIT ?? 100);

/**
 * Коды доступа к нейросети (через запятую в AI_ACCESS_CODES).
 * Если переменная не задана — доступ открыт всем (удобно на ПК при разработке).
 */
export function hasAccess(req: Request): boolean {
  // Разделители — запятые, точки с запятой, пробелы или переносы строк
  const codes = (process.env.AI_ACCESS_CODES ?? "")
    .split(/[\s,;]+/)
    .map((c) => c.trim())
    .filter(Boolean);
  if (!codes.length) return true;
  const sent = (req.headers.get("x-access-code") ?? "").trim();
  return codes.includes(sent);
}

/** null — ключа нет, работаем в демо-режиме. */
export function getApiKey(): string | null {
  return process.env.KIMI_API_KEY || null;
}

export class KimiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

/** Запрос к Kimi с ответом в JSON. Возвращает текст ответа модели. */
export async function kimiJson(key: string, messages: ChatMessage[]): Promise<string> {
  let res: Response;
  try {
    res = await fetch(`${KIMI_BASE_URL}/chat/completions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: MODEL,
        messages,
        response_format: { type: "json_object" },
        max_tokens: 4000,
        ...(THINKING === "disabled" ? { thinking: { type: "disabled" } } : {}),
      }),
      signal: AbortSignal.timeout(55_000),
    });
  } catch (e) {
    throw new KimiError(0, e instanceof Error ? e.message : "network error");
  }
  const body = (await res.json().catch(() => null)) as
    | { choices?: { message?: { content?: string }; finish_reason?: string }[]; error?: { message?: string } }
    | null;
  if (!res.ok) throw new KimiError(res.status, body?.error?.message ?? res.statusText);
  const content = body?.choices?.[0]?.message?.content;
  if (!content) throw new KimiError(502, "empty response");
  return content;
}

// Простой лимит в памяти сервера: сбрасывается при перезапуске.
// Когда появится база данных, лимит переедет туда.
const usage = new Map<string, { day: string; count: number }>();
const total = { day: "", count: 0 };

export function clientId(req: Request) {
  const fwd = req.headers.get("x-forwarded-for");
  return fwd?.split(",")[0].trim() || req.headers.get("x-real-ip") || "local";
}

/** Списывает одну генерацию. Возвращает остаток или null, если лимит исчерпан. */
export function takeQuota(id: string): number | null {
  const day = new Date().toISOString().slice(0, 10);
  const u = usage.get(id);
  const count = u && u.day === day ? u.count : 0;
  if (total.day !== day) Object.assign(total, { day, count: 0 });
  if (count >= DAILY_LIMIT || total.count >= GLOBAL_DAILY_LIMIT) return null;
  usage.set(id, { day, count: count + 1 });
  total.count++;
  return DAILY_LIMIT - count - 1;
}

export function refundQuota(id: string) {
  const u = usage.get(id);
  if (u && u.count > 0) u.count--;
  if (total.count > 0) total.count--;
}

export function friendlyError(e: unknown): string {
  if (e instanceof KimiError) {
    if (e.status === 401) return "Ключ нейросети недействителен. Проверьте KIMI_API_KEY.";
    if (e.status === 429) return "Нейросеть перегружена или закончился баланс. Попробуйте через минуту.";
    if (e.status === 400) return "Нейросеть не приняла запрос. Попробуйте сократить текст.";
    if (e.status === 0) return "Нет связи с нейросетью или она слишком долго отвечает. Попробуйте ещё раз.";
    if (e.status >= 500) return "Нейросеть временно недоступна. Попробуйте через минуту.";
  }
  return "Не удалось получить ответ. Попробуйте ещё раз.";
}
