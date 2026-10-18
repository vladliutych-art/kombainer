import { pollLogin } from "@/lib/server/session";

export const dynamic = "force-dynamic";

/** Браузер раз в пару секунд спрашивает, подтвердил ли человек вход в боте. */
export async function GET() {
  return Response.json({ status: await pollLogin() });
}
