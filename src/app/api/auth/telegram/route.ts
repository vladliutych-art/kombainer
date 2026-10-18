import { signIn, signOut, verifyTelegram, type TelegramAuth } from "@/lib/server/session";

const FIELDS = ["id", "first_name", "last_name", "username", "photo_url", "auth_date", "hash"];

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== "object") return Response.json({ ok: false, error: "Некорректный запрос." }, { status: 400 });
  // Берём только поля Telegram: подпись считается ровно по ним
  const data: TelegramAuth = {};
  for (const k of FIELDS) {
    const v = body[k];
    if (typeof v === "string" || typeof v === "number") data[k] = v;
  }
  const check = verifyTelegram(data);
  if (!check.ok) return Response.json({ ok: false, error: check.error }, { status: 401 });
  const account = await signIn(check.tgId, data);
  return Response.json({ ok: true, account: { name: account.name, username: account.username, photo: account.photo } });
}

export async function DELETE() {
  await signOut();
  return Response.json({ ok: true });
}
