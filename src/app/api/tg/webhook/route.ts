import { checkWebhookSecret, confirmLogin, isLoginCode, loginPending, type TelegramUser } from "@/lib/server/session";
import { tg } from "@/lib/server/telegram";

const SITE = "https://kombainer.vercel.app";
const HELLO = `Это бот сервиса «Комбайнер» — помощника продавца Wildberries и Ozon.\n\nЧтобы войти, откройте сайт и нажмите «Войти через Telegram»:\n${SITE}/app`;

interface Update {
  message?: { chat: { id: number; type: string }; from?: TelegramUser & { is_bot?: boolean }; text?: string };
  callback_query?: { id: string; from: TelegramUser & { is_bot?: boolean }; data?: string; message?: { chat: { id: number }; message_id: number } };
}

/** Сообщения боту от Telegram. Отвечаем всегда 200, иначе Telegram будет повторять запрос. */
export async function POST(req: Request) {
  if (!checkWebhookSecret(req.headers.get("x-telegram-bot-api-secret-token"))) return new Response("forbidden", { status: 403 });
  const update = (await req.json().catch(() => null)) as Update | null;
  try {
    if (update?.message) await onMessage(update.message);
    else if (update?.callback_query) await onButton(update.callback_query);
  } catch (e) {
    console.error("[tg webhook]", e);
  }
  return Response.json({ ok: true });
}

async function onMessage(m: NonNullable<Update["message"]>) {
  if (m.chat.type !== "private" || m.from?.is_bot) return;
  const [cmd, code] = (m.text ?? "").trim().split(/\s+/);
  if (cmd === "/start" && code) {
    if (isLoginCode(code) && (await loginPending(code))) {
      await tg("sendMessage", {
        chat_id: m.chat.id,
        text: "Вход на сайт kombainer.vercel.app\n\nНажмите кнопку ниже, чтобы войти в Комбайнер. Если вы ничего не нажимали на сайте — просто проигнорируйте это сообщение.",
        reply_markup: { inline_keyboard: [[{ text: "✅ Войти в Комбайнер", callback_data: `login:${code}` }]] },
      });
    } else {
      await tg("sendMessage", { chat_id: m.chat.id, text: "Ссылка для входа устарела. Вернитесь на сайт и нажмите «Войти через Telegram» ещё раз." });
    }
    return;
  }
  await tg("sendMessage", { chat_id: m.chat.id, text: HELLO, link_preview_options: { is_disabled: true } });
}

async function onButton(q: NonNullable<Update["callback_query"]>) {
  const code = q.data?.startsWith("login:") ? q.data.slice(6) : "";
  if (!code || q.from.is_bot) {
    await tg("answerCallbackQuery", { callback_query_id: q.id });
    return;
  }
  const { id, first_name, last_name, username } = q.from;
  const ok = await confirmLogin(code, { id, first_name, last_name, username });
  await tg("answerCallbackQuery", { callback_query_id: q.id, text: ok ? "Готово!" : "Ссылка устарела" });
  if (q.message)
    await tg("editMessageText", {
      chat_id: q.message.chat.id,
      message_id: q.message.message_id,
      text: ok
        ? "✅ Вы вошли в Комбайнер.\n\nВернитесь в браузер — кабинет откроется сам."
        : "Ссылка для входа устарела. Вернитесь на сайт и нажмите «Войти через Telegram» ещё раз.",
    });
}
