import { isAdmin } from "@/lib/server/adminAuth";
import { telegramConfigured, webhookSecret } from "@/lib/server/session";
import { tg } from "@/lib/server/telegram";

/** Подключает бота к сайту: Telegram будет присылать сообщения боту на наш адрес. */
export async function POST(req: Request) {
  if (!(await isAdmin())) return Response.json({ ok: false, error: "Нужен вход в админку." }, { status: 401 });
  if (!telegramConfigured()) return Response.json({ ok: false, error: "Не заданы TELEGRAM_BOT_TOKEN и TELEGRAM_BOT_USERNAME." }, { status: 503 });
  const url = `${new URL(req.url).origin}/api/tg/webhook`;
  const res = await tg("setWebhook", { url, secret_token: webhookSecret(), allowed_updates: ["message", "callback_query"], drop_pending_updates: true });
  const info = await tg<{ url: string; pending_update_count: number; last_error_message?: string }>("getWebhookInfo", {});
  return Response.json({ ok: res.ok, error: res.ok ? undefined : res.description, webhook: info.result });
}
