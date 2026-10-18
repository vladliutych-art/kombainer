import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { getKV } from "./kv";

/**
 * Вход через Telegram (Login Widget): Telegram подписывает данные пользователя
 * секретом нашего бота, мы проверяем подпись и выдаём свою подписанную cookie.
 */

const COOKIE = "kmb_user";
const SESSION_DAYS = 30;
/** Данные от Telegram принимаем, только если они свежие */
const AUTH_MAX_AGE = 24 * 60 * 60;

export const botToken = () => process.env.TELEGRAM_BOT_TOKEN ?? "";
export const botUsername = () => (process.env.TELEGRAM_BOT_USERNAME ?? "").replace(/^@/, "");
/** Числовой id бота — первая часть токена, он не секретный: нужен окну входа Telegram */
export const botId = () => Number(botToken().split(":")[0]) || null;
export const telegramConfigured = () => !!(botToken() && botUsername());

export interface Account {
  /** Внутренний идентификатор: tg_<id в Telegram> */
  id: string;
  tgId: number;
  name: string;
  username?: string;
  photo?: string;
  createdAt: string;
  lastLoginAt: string;
}

const accountKey = (id: string) => `account:${id}`;

function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Ключ подписи cookie выводим из токена бота: отдельная переменная не нужна. */
function sign(value: string) {
  const key = createHmac("sha256", botToken()).update("kombainer-session").digest();
  return createHmac("sha256", key).update(value).digest("hex");
}

export type TelegramAuth = Record<string, string | number>;

/** Проверка подписи по правилам Telegram: core.telegram.org/widgets/login#checking-authorization */
export function verifyTelegram(data: TelegramAuth): { ok: true; tgId: number } | { ok: false; error: string } {
  if (!telegramConfigured()) return { ok: false, error: "Вход через Telegram ещё не настроен." };
  const hash = String(data.hash ?? "");
  const checkString = Object.keys(data)
    .filter((k) => k !== "hash" && data[k] != null && data[k] !== "")
    .sort()
    .map((k) => `${k}=${data[k]}`)
    .join("\n");
  const secret = createHash("sha256").update(botToken()).digest();
  const expected = createHmac("sha256", secret).update(checkString).digest("hex");
  if (!hash || !safeEqual(hash, expected)) return { ok: false, error: "Не удалось подтвердить вход. Попробуйте ещё раз." };
  const age = Date.now() / 1000 - Number(data.auth_date);
  if (!(age < AUTH_MAX_AGE)) return { ok: false, error: "Данные входа устарели. Нажмите кнопку ещё раз." };
  const tgId = Number(data.id);
  if (!Number.isSafeInteger(tgId) || tgId <= 0) return { ok: false, error: "Не удалось подтвердить вход." };
  return { ok: true, tgId };
}

/** Создаёт или обновляет аккаунт и ставит cookie входа. */
export async function signIn(tgId: number, data: TelegramAuth): Promise<Account> {
  const kv = getKV();
  const id = `tg_${tgId}`;
  const now = new Date().toISOString();
  const prev = await kv.getJSON<Account>(accountKey(id));
  const name = [data.first_name, data.last_name].filter(Boolean).join(" ").trim() || String(data.username ?? "Без имени");
  const account: Account = {
    id,
    tgId,
    name,
    username: data.username ? String(data.username) : undefined,
    photo: typeof data.photo_url === "string" && data.photo_url.startsWith("https://") ? data.photo_url : undefined,
    createdAt: prev?.createdAt ?? now,
    lastLoginAt: now,
  };
  await kv.setJSON(accountKey(id), account);
  const exp = String(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  const value = `${id}.${exp}`;
  (await cookies()).set(COOKIE, `${value}.${sign(value)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
  return account;
}

/** Идентификатор вошедшего пользователя или null. */
export async function currentUserId(): Promise<string | null> {
  if (!botToken()) return null;
  const raw = (await cookies()).get(COOKIE)?.value ?? "";
  const [id, exp, sig] = raw.split(".");
  if (!id || !exp || !sig || !/^tg_\d+$/.test(id) || Number(exp) < Date.now()) return null;
  return safeEqual(sig, sign(`${id}.${exp}`)) ? id : null;
}

export async function currentAccount(): Promise<Account | null> {
  const id = await currentUserId();
  return id ? getKV().getJSON<Account>(accountKey(id)) : null;
}

export async function signOut() {
  (await cookies()).delete(COOKIE);
}
