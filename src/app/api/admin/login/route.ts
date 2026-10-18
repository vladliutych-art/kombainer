import { clientId } from "@/lib/ai/server";
import { login, logout } from "@/lib/server/adminAuth";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { password?: unknown } | null;
  const res = await login(typeof body?.password === "string" ? body.password : "", clientId(req));
  if (!res.ok) return Response.json({ ok: false, error: res.error }, { status: res.status });
  return Response.json({ ok: true });
}

export async function DELETE() {
  await logout();
  return Response.json({ ok: true });
}
