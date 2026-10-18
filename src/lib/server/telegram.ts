import "server-only";
import { botToken } from "./session";

/** Вызов Bot API Telegram. Ошибки не бросает: бот не должен ронять ответ сайта. */
export async function tg<T = unknown>(method: string, body: Record<string, unknown>): Promise<{ ok: boolean; result?: T; description?: string }> {
  try {
    const res = await fetch(`https://api.telegram.org/bot${botToken()}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(8000),
    });
    return await res.json();
  } catch (e) {
    console.error("[telegram]", method, e);
    return { ok: false, description: "Нет связи с Telegram" };
  }
}
