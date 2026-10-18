import { z } from "zod";
import { clientId } from "@/lib/ai/server";
import { readToken, requestAccess } from "@/lib/server/access";

const Body = z.object({
  name: z.string().trim().min(2).max(80),
  contact: z.string().trim().min(3).max(120),
});

export async function POST(req: Request) {
  const token = readToken(req);
  if (!token) return Response.json({ ok: false, error: "Обновите страницу и попробуйте снова." }, { status: 400 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ ok: false, error: "Укажите имя и контакт для связи." }, { status: 400 });
  const res = await requestAccess(token, parsed.data.name, parsed.data.contact, clientId(req));
  if (!res.ok) return Response.json({ ok: false, error: res.error }, { status: res.status });
  return Response.json({ ok: true, status: res.user.status });
}
