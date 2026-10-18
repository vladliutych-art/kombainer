import { getUser, readToken, usageToday } from "@/lib/server/access";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const token = readToken(req);
  const user = token ? await getUser(token) : null;
  if (!user) return Response.json({ status: "none" });
  const used = user.status === "approved" ? await usageToday(user.token) : 0;
  return Response.json({ status: user.status, name: user.name, limit: user.limit, usedToday: used });
}
