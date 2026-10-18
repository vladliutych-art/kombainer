import { clientId } from "@/lib/ai/server";
import { getKV } from "@/lib/server/kv";
import { startLogin, telegramConfigured } from "@/lib/server/session";

/** Начало входа: одноразовая ссылка на бота. Не больше 30 попыток в час с одного адреса. */
export async function POST(req: Request) {
  if (!telegramConfigured()) return Response.json({ ok: false, error: "Вход через Telegram ещё не настроен." }, { status: 503 });
  const n = await getKV().incr(`login:rate:${clientId(req)}`, 60 * 60);
  if (n > 30) return Response.json({ ok: false, error: "Слишком много попыток входа. Подождите час." }, { status: 429 });
  return Response.json({ ok: true, url: await startLogin() });
}
