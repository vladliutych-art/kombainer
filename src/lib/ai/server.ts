import "server-only";

// Нейросеть Kimi (Moonshot AI), OpenAI-совместимый API
export const KIMI_BASE_URL = process.env.KIMI_BASE_URL ?? "https://api.moonshot.ai/v1";
// kimi-k2.6 без «размышлений»: быстро и примерно в 5–10 раз дешевле kimi-k3
export const MODEL = process.env.KIMI_MODEL ?? "kimi-k2.6";
const THINKING = process.env.KIMI_THINKING ?? "disabled";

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

/** IP посетителя — для защиты от спама заявками и подбора пароля. */
/** Адрес посетителя. На Vercel x-real-ip ставит сама платформа — с клиента его не подделать */
export function clientId(req: Request) {
  return req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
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
