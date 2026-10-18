import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { getKV } from "./kv";

const COOKIE = "kmb_admin";
const SESSION_DAYS = 7;
const MAX_FAILS = 5;
const FAIL_WINDOW = 15 * 60;

const password = () => process.env.ADMIN_PASSWORD ?? "";
export const adminConfigured = () => password().length >= 8;

function sign(value: string) {
  return createHmac("sha256", password()).update(value).digest("hex");
}

function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export async function isAdmin(): Promise<boolean> {
  if (!adminConfigured()) return false;
  const raw = (await cookies()).get(COOKIE)?.value ?? "";
  const [exp, sig] = raw.split(".");
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  return safeEqual(sig, sign(exp));
}

export type LoginResult = { ok: true } | { ok: false; error: string; status: number };

export async function login(input: string, ip: string): Promise<LoginResult> {
  if (!adminConfigured()) return { ok: false, status: 503, error: "Админка не настроена: задайте ADMIN_PASSWORD (не короче 8 символов)." };
  const kv = getKV();
  const failKey = `admin:fail:${ip}`;
  if ((await kv.getNumber(failKey)) >= MAX_FAILS)
    return { ok: false, status: 429, error: "Слишком много неудачных попыток. Подождите 15 минут." };
  if (!safeEqual(sign(input), sign(password()))) {
    await kv.incr(failKey, FAIL_WINDOW);
    return { ok: false, status: 401, error: "Неверный пароль." };
  }
  const exp = String(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  (await cookies()).set(COOKIE, `${exp}.${sign(exp)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
  return { ok: true };
}

export async function logout() {
  (await cookies()).delete(COOKIE);
}
