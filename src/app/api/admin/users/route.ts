import { z } from "zod";
import { adminConfigured, isAdmin } from "@/lib/server/adminAuth";
import { listUsers, updateUser } from "@/lib/server/access";
import { hasDatabase } from "@/lib/server/kv";

export const dynamic = "force-dynamic";

const deny = () =>
  Response.json(
    { ok: false, error: adminConfigured() ? "Войдите в админку." : "Админка не настроена: задайте ADMIN_PASSWORD." },
    { status: 401 },
  );

export async function GET() {
  if (!(await isAdmin())) return deny();
  return Response.json({ ok: true, database: hasDatabase(), ...(await listUsers()) });
}

const Action = z.object({
  // tg_<id> — аккаунт Telegram; длинные строки — заявки старого образца
  token: z.string().regex(/^(tg_\d{1,20}|[A-Za-z0-9_-]{16,64})$/),
  action: z.enum(["approve", "reject", "disable", "limit"]),
  limit: z.number().int().min(0).max(500).optional(),
});

const STATUS = { approve: "approved", reject: "rejected", disable: "disabled" } as const;

export async function POST(req: Request) {
  if (!(await isAdmin())) return deny();
  const parsed = Action.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ ok: false, error: "Некорректный запрос." }, { status: 400 });
  const { token, action, limit } = parsed.data;
  const user = await updateUser(token, action === "limit" ? { limit } : { status: STATUS[action] });
  if (!user) return Response.json({ ok: false, error: "Заявка не найдена." }, { status: 404 });
  return Response.json({ ok: true, user });
}
