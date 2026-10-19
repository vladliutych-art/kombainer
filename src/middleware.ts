import { NextResponse, type NextRequest } from "next/server";

/**
 * Первая линия защиты API от флуда — до обращений к базе и нейросетям.
 * Основной лимит стоит в файрволе Vercel; здесь — запасной, в памяти экземпляра сервера,
 * чтобы один адрес не мог выжечь лимиты базы, даже если файрвол что-то пропустил.
 */

const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 90;
/** Сколько разных адресов помним, чтобы память не росла бесконечно */
const MAX_TRACKED = 5_000;
/** Предельный размер тела запроса: синхронизация кабинета крупнее остальных */
const MAX_BODY = { sync: 8_000_000, other: 512_000 };

const hits = new Map<string, { n: number; until: number }>();

export function clientIp(req: NextRequest) {
  // На Vercel x-real-ip ставит сама платформа — его нельзя подделать с клиента
  return req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
}

function tooMany(ip: string) {
  const now = Date.now();
  let h = hits.get(ip);
  if (!h || h.until < now) {
    if (hits.size >= MAX_TRACKED) {
      for (const [k, v] of hits) if (v.until < now) hits.delete(k);
      if (hits.size >= MAX_TRACKED) hits.clear();
    }
    h = { n: 0, until: now + WINDOW_MS };
    hits.set(ip, h);
  }
  h.n++;
  return h.n > MAX_PER_WINDOW;
}

export function middleware(req: NextRequest) {
  const path = req.nextUrl.pathname;
  // Сообщения бота приходят с серверов Telegram и защищены секретным заголовком
  if (path === "/api/tg/webhook") return NextResponse.next();

  const size = Number(req.headers.get("content-length") ?? 0);
  if (size > (path === "/api/sync" ? MAX_BODY.sync : MAX_BODY.other))
    return NextResponse.json({ ok: false, error: "Слишком большой запрос." }, { status: 413 });

  if (tooMany(clientIp(req)))
    return NextResponse.json(
      { ok: false, error: "Слишком много запросов. Подождите минуту и попробуйте снова." },
      { status: 429, headers: { "Retry-After": "60" } },
    );
  return NextResponse.next();
}

export const config = { matcher: "/api/:path*" };
