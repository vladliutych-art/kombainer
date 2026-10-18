import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { getKV } from "./kv";

/**
 * Вход через бота Telegram: сайт создаёт одноразовый код и открывает чат с ботом,
 * человек нажимает Start и «Войти», бот отмечает код, браузер забирает вход
 * и получает нашу подписанную cookie.
 */

const COOKIE = "kmb_user";
const SESSION_DAYS = 30;
/** Одноразовый код входа живёт 10 минут и привязан к браузеру cookie */
const LOGIN_COOKIE = "kmb_login";
const LOGIN_TTL = 10 * 60;

export const botToken = () => process.env.TELEGRAM_BOT_TOKEN ?? "";
export const botUsername = () => (process.env.TELEGRAM_BOT_USERNAME ?? "").replace(/^@/, "");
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

/** Ключи подписи выводим из токена бота: отдельные переменные не нужны. */
function derive(purpose: string) {
  return createHmac("sha256", botToken()).update(purpose).digest();
}
function sign(value: string) {
  return createHmac("sha256", derive("kombainer-session")).update(value).digest("hex");
}

/** Секрет, который Telegram присылает в заголовке webhook: так мы знаем, что запрос от него. */
export const webhookSecret = () => derive("kombainer-webhook").toString("hex").slice(0, 48);
export const checkWebhookSecret = (got: string | null) => !!got && safeEqual(got, webhookSecret());

export type TelegramAuth = Record<string, string | number>;

/** Пользователь Telegram, подтвердивший вход в боте */
export interface TelegramUser {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
}

type LoginState = { status: "wait" } | { status: "ok"; user: TelegramUser };
const loginKey = (code: string) => `login:${code}`;
export const isLoginCode = (code: string) => /^[a-f0-9]{32}$/.test(code);

/** Новый код входа: запоминаем его в базе и в cookie этого браузера. Возвращает ссылку на бота. */
export async function startLogin(): Promise<string> {
  const code = randomBytes(16).toString("hex");
  await getKV().setJSON(loginKey(code), { status: "wait" } satisfies LoginState, LOGIN_TTL);
  (await cookies()).set(LOGIN_COOKIE, code, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: LOGIN_TTL,
  });
  return `https://t.me/${botUsername()}?start=${code}`;
}

/** Бот: человек нажал «Войти» — отмечаем код. false, если код устарел или уже использован. */
export async function confirmLogin(code: string, user: TelegramUser): Promise<boolean> {
  if (!isLoginCode(code)) return false;
  const kv = getKV();
  const state = await kv.getJSON<LoginState>(loginKey(code));
  if (state?.status !== "wait") return false;
  await kv.setJSON(loginKey(code), { status: "ok", user } satisfies LoginState, LOGIN_TTL);
  return true;
}

export async function loginPending(code: string) {
  return isLoginCode(code) && (await getKV().getJSON<LoginState>(loginKey(code)))?.status === "wait";
}

/** Браузер спрашивает, подтверждён ли вход. При подтверждении — входит и гасит код. */
export async function pollLogin(): Promise<"ok" | "wait" | "expired"> {
  const jar = await cookies();
  const code = jar.get(LOGIN_COOKIE)?.value ?? "";
  if (!isLoginCode(code)) return "expired";
  const kv = getKV();
  const state = await kv.getJSON<LoginState>(loginKey(code));
  if (!state) return "expired";
  if (state.status === "wait") return "wait";
  await kv.del(loginKey(code));
  jar.delete(LOGIN_COOKIE);
  const u = state.user;
  await signIn(u.id, { first_name: u.first_name ?? "", last_name: u.last_name ?? "", username: u.username ?? "" });
  return "ok";
}

/** Создаёт или обновляет аккаунт и ставит cookie входа. */
export async function signIn(tgId: number, data: TelegramAuth): Promise<Account> {
  const kv = getKV();
  const id = `tg_${tgId}`;
  const now = new Date().toISOString();
  const prev = await kv.getJSON<Account>(accountKey(id));
  const name = [data.first_name, data.last_name].filter(Boolean).join(" ").trim() || (data.username ? String(data.username) : "Без имени");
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
