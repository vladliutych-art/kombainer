import "server-only";
import { Redis } from "@upstash/redis";

/**
 * Небольшое хранилище ключ-значение.
 * На сайте — Upstash Redis (переменные от интеграции Vercel или Upstash),
 * на ПК без базы — временная память процесса (сбрасывается при перезапуске).
 */
export interface KV {
  getJSON<T>(key: string): Promise<T | null>;
  /** ttlSeconds — через сколько секунд запись удалится сама */
  setJSON(key: string, value: unknown, ttlSeconds?: number): Promise<void>;
  del(key: string): Promise<void>;
  sadd(key: string, member: string): Promise<void>;
  smembers(key: string): Promise<string[]>;
  /** Увеличивает счётчик и задаёт срок жизни ключа. Возвращает новое значение. */
  incr(key: string, ttlSeconds: number): Promise<number>;
  decr(key: string): Promise<void>;
  getNumber(key: string): Promise<number>;
}

function redisKV(r: Redis): KV {
  return {
    async getJSON<T>(key: string) {
      return ((await r.get<T>(key)) ?? null) as T | null;
    },
    async setJSON(key, value, ttl) {
      if (ttl) await r.set(key, value, { ex: ttl });
      else await r.set(key, value);
    },
    async del(key) {
      await r.del(key);
    },
    async sadd(key, member) {
      await r.sadd(key, member);
    },
    async smembers(key) {
      return (await r.smembers(key)) as string[];
    },
    async incr(key, ttl) {
      const n = await r.incr(key);
      if (n === 1) await r.expire(key, ttl);
      return n;
    },
    async decr(key) {
      const n = await r.decr(key);
      if (n < 0) await r.set(key, 0);
    },
    async getNumber(key) {
      return Number((await r.get<number>(key)) ?? 0);
    },
  };
}

function memoryKV(): KV {
  const data = new Map<string, { v: unknown; until?: number }>();
  const sets = new Map<string, Set<string>>();
  const counters = new Map<string, { n: number; until: number }>();
  const counter = (key: string) => {
    const c = counters.get(key);
    if (c && c.until < Date.now()) {
      counters.delete(key);
      return undefined;
    }
    return c;
  };
  return {
    async getJSON<T>(key: string) {
      const e = data.get(key);
      if (e?.until && e.until < Date.now()) {
        data.delete(key);
        return null;
      }
      return (e?.v as T) ?? null;
    },
    async setJSON(key, value, ttl) {
      data.set(key, { v: JSON.parse(JSON.stringify(value)), until: ttl ? Date.now() + ttl * 1000 : undefined });
    },
    async del(key) {
      data.delete(key);
    },
    async sadd(key, member) {
      if (!sets.has(key)) sets.set(key, new Set());
      sets.get(key)!.add(member);
    },
    async smembers(key) {
      return [...(sets.get(key) ?? [])];
    },
    async incr(key, ttl) {
      const c = counter(key) ?? { n: 0, until: Date.now() + ttl * 1000 };
      c.n++;
      counters.set(key, c);
      return c.n;
    },
    async decr(key) {
      const c = counter(key);
      if (c && c.n > 0) c.n--;
    },
    async getNumber(key) {
      return counter(key)?.n ?? 0;
    },
  };
}

// Храним на globalThis, чтобы временная память переживала перезагрузку модулей при разработке
const g = globalThis as unknown as { __kombainerKV?: KV };

/**
 * Адрес и ключ базы. Интеграция Vercel называет переменные по выбранному префиксу
 * (KV_REST_API_URL, STORAGE_KV_REST_API_URL…), поэтому ищем по окончанию имени.
 */
function credentials() {
  const env = process.env;
  const pick = (exact: string[], suffix: string) =>
    exact.map((k) => env[k]).find(Boolean) ??
    Object.entries(env).find(([k, v]) => v && k.endsWith(suffix) && !k.includes("READ_ONLY"))?.[1];
  return {
    url: pick(["UPSTASH_REDIS_REST_URL", "KV_REST_API_URL"], "REST_API_URL"),
    token: pick(["UPSTASH_REDIS_REST_TOKEN", "KV_REST_API_TOKEN"], "REST_API_TOKEN"),
  };
}

export function getKV(): KV {
  if (g.__kombainerKV) return g.__kombainerKV;
  const { url, token } = credentials();
  g.__kombainerKV = url && token ? redisKV(new Redis({ url, token })) : memoryKV();
  return g.__kombainerKV;
}

export const hasDatabase = () => {
  const { url, token } = credentials();
  return !!(url && token);
};
