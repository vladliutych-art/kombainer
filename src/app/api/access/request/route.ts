import { clientId } from "@/lib/ai/server";
import { requestAccess } from "@/lib/server/access";
import { currentAccount } from "@/lib/server/session";

/** Заявка на ИИ — только после входа через Telegram: имя и контакт берём оттуда. */
export async function POST(req: Request) {
  const account = await currentAccount();
  if (!account) return Response.json({ ok: false, error: "Сначала войдите через Telegram." }, { status: 401 });
  const contact = account.username ? `@${account.username}` : `Telegram ID ${account.tgId}`;
  const res = await requestAccess(account.id, account.name, contact, clientId(req));
  if (!res.ok) return Response.json({ ok: false, error: res.error }, { status: res.status });
  return Response.json({ ok: true, status: res.user.status });
}
