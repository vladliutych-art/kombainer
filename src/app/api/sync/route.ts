import { getKV } from "@/lib/server/kv";
import { currentUserId } from "@/lib/server/session";

export const dynamic = "force-dynamic";

/** Разделы данных кабинета, которые хранятся в аккаунте */
const KEYS = ["reports", "costs", "settings", "history", "unitSaved", "newsRead", "newsTodo"] as const;
type Key = (typeof KEYS)[number];
const MAX_BYTES = 2_000_000;
const MAX_WRITES_PER_DAY = 3000;

const dataKey = (id: string, key: Key) => `data:${id}:${key}`;

export async function GET() {
  const id = await currentUserId();
  if (!id) return Response.json({ ok: false, error: "Войдите через Telegram." }, { status: 401 });
  const kv = getKV();
  const values = await Promise.all(KEYS.map((k) => kv.getJSON<unknown>(dataKey(id, k))));
  const data: Partial<Record<Key, unknown>> = {};
  KEYS.forEach((k, i) => {
    if (values[i] != null) data[k] = values[i];
  });
  return Response.json({ ok: true, data });
}

export async function PUT(req: Request) {
  const id = await currentUserId();
  if (!id) return Response.json({ ok: false, error: "Войдите через Telegram." }, { status: 401 });
  const body = (await req.json().catch(() => null)) as { data?: Record<string, unknown> } | null;
  const entries = Object.entries(body?.data ?? {}).filter(([k]) => (KEYS as readonly string[]).includes(k)) as [Key, unknown][];
  if (!entries.length) return Response.json({ ok: false, error: "Нечего сохранять." }, { status: 400 });
  for (const [k, v] of entries) {
    if (JSON.stringify(v).length > MAX_BYTES)
      return Response.json({ ok: false, error: `Раздел «${k}» слишком большой для сохранения в аккаунте.` }, { status: 413 });
  }
  const kv = getKV();
  const writes = await kv.incr(`data:writes:${id}:${new Date().toISOString().slice(0, 10)}`, 26 * 60 * 60);
  if (writes > MAX_WRITES_PER_DAY) return Response.json({ ok: false, error: "Слишком много сохранений сегодня." }, { status: 429 });
  await Promise.all(entries.map(([k, v]) => kv.setJSON(dataKey(id, k), v)));
  return Response.json({ ok: true });
}
