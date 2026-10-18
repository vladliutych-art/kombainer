import "server-only";
import { getKV } from "./kv";

export type AccessStatus = "pending" | "approved" | "rejected" | "disabled";

export interface AccessUser {
  /** Идентификатор аккаунта (tg_<id в Telegram>) */
  token: string;
  name: string;
  contact: string;
  status: AccessStatus;
  /** Лимит генераций в день */
  limit: number;
  /** Всего генераций за всё время */
  total: number;
  createdAt: string;
  updatedAt: string;
}

export const DEFAULT_LIMIT = Number(process.env.AI_DAILY_LIMIT ?? 20);
export const GLOBAL_LIMIT = Number(process.env.AI_GLOBAL_DAILY_LIMIT ?? 200);
const REQUESTS_PER_IP = 3;
const DAY = 60 * 60 * 26; // счётчики живут чуть больше суток

const K = {
  user: (t: string) => `access:user:${t}`,
  index: "access:index",
  usage: (t: string, day: string) => `access:usage:${t}:${day}`,
  global: (day: string) => `access:global:${day}`,
  reqRate: (ip: string, day: string) => `access:req:${ip}:${day}`,
};

export const today = () => new Date().toISOString().slice(0, 10);

export async function getUser(token: string) {
  return getKV().getJSON<AccessUser>(K.user(token));
}

async function saveUser(u: AccessUser) {
  const kv = getKV();
  await kv.setJSON(K.user(u.token), { ...u, updatedAt: new Date().toISOString() });
  await kv.sadd(K.index, u.token);
}

export type RequestResult = { ok: true; user: AccessUser } | { ok: false; error: string; status: number };

/** Заявка на доступ от вошедшего пользователя. Повторная заявка обновляет имя и контакт, но не меняет одобренный статус. */
export async function requestAccess(token: string, name: string, contact: string, ip: string): Promise<RequestResult> {
  const kv = getKV();
  const existing = await getUser(token);
  if (existing && existing.status !== "rejected") {
    if (existing.status === "pending") await saveUser({ ...existing, name, contact });
    return { ok: true, user: existing.status === "pending" ? { ...existing, name, contact } : existing };
  }
  const n = await kv.incr(K.reqRate(ip, today()), DAY);
  if (n > REQUESTS_PER_IP) return { ok: false, status: 429, error: "Слишком много заявок с вашего адреса сегодня. Попробуйте завтра." };
  const now = new Date().toISOString();
  const user: AccessUser = { token, name, contact, status: "pending", limit: DEFAULT_LIMIT, total: existing?.total ?? 0, createdAt: now, updatedAt: now };
  await saveUser(user);
  return { ok: true, user };
}

export async function usageToday(token: string) {
  return getKV().getNumber(K.usage(token, today()));
}

export type UseResult =
  | { ok: true; remaining: number }
  | { ok: false; reason: "no-access" | "limit" | "global" };

/** Списывает одну генерацию у одобренного пользователя. */
export async function takeUse(token: string | null): Promise<UseResult> {
  if (!token) return { ok: false, reason: "no-access" };
  const user = await getUser(token);
  if (!user || user.status !== "approved") return { ok: false, reason: "no-access" };
  const kv = getKV();
  const day = today();
  const used = await kv.incr(K.usage(token, day), DAY);
  if (used > user.limit) {
    await kv.decr(K.usage(token, day));
    return { ok: false, reason: "limit" };
  }
  const all = await kv.incr(K.global(day), DAY);
  if (all > GLOBAL_LIMIT) {
    await kv.decr(K.global(day));
    await kv.decr(K.usage(token, day));
    return { ok: false, reason: "global" };
  }
  await saveUser({ ...user, total: user.total + 1 });
  return { ok: true, remaining: user.limit - used };
}

/** Возврат генерации, если нейросеть не ответила. */
export async function refundUse(token: string | null) {
  if (!token) return;
  const kv = getKV();
  const day = today();
  await kv.decr(K.usage(token, day));
  await kv.decr(K.global(day));
  const user = await getUser(token);
  if (user && user.total > 0) await saveUser({ ...user, total: user.total - 1 });
}

export async function listUsers() {
  const kv = getKV();
  const tokens = await kv.smembers(K.index);
  const day = today();
  const users = await Promise.all(
    tokens.map(async (t) => {
      const u = await getUser(t);
      return u ? { ...u, today: await kv.getNumber(K.usage(t, day)) } : null;
    }),
  );
  return {
    users: users.filter((u): u is AccessUser & { today: number } => !!u).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    globalToday: await kv.getNumber(K.global(day)),
    globalLimit: GLOBAL_LIMIT,
  };
}

export async function updateUser(token: string, patch: { status?: AccessStatus; limit?: number }) {
  const user = await getUser(token);
  if (!user) return null;
  const next = { ...user };
  if (patch.status) next.status = patch.status;
  if (patch.limit != null) next.limit = Math.max(0, Math.min(500, Math.round(patch.limit)));
  await saveUser(next);
  return next;
}

/** ИИ-фоны (картинки) считаем отдельно от текстов: у генератора свой бесплатный дневной лимит */
export const SCENE_LIMIT = Number(process.env.AI_SCENE_DAILY_LIMIT ?? 10);
export const SCENE_GLOBAL_LIMIT = Number(process.env.AI_SCENE_GLOBAL_DAILY_LIMIT ?? 150);
const SK = {
  usage: (t: string, day: string) => `scene:usage:${t}:${day}`,
  global: (day: string) => `scene:global:${day}`,
};

/** Списывает один ИИ-фон у одобренного пользователя. */
export async function takeScene(token: string | null): Promise<UseResult> {
  if (!token) return { ok: false, reason: "no-access" };
  const user = await getUser(token);
  if (!user || user.status !== "approved") return { ok: false, reason: "no-access" };
  const kv = getKV();
  const day = today();
  const used = await kv.incr(SK.usage(token, day), DAY);
  if (used > SCENE_LIMIT) {
    await kv.decr(SK.usage(token, day));
    return { ok: false, reason: "limit" };
  }
  const all = await kv.incr(SK.global(day), DAY);
  if (all > SCENE_GLOBAL_LIMIT) {
    await kv.decr(SK.global(day));
    await kv.decr(SK.usage(token, day));
    return { ok: false, reason: "global" };
  }
  return { ok: true, remaining: SCENE_LIMIT - used };
}

export async function refundScene(token: string | null) {
  if (!token) return;
  const kv = getKV();
  const day = today();
  await kv.decr(SK.usage(token, day));
  await kv.decr(SK.global(day));
}
