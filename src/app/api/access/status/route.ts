import { getUser, usageToday } from "@/lib/server/access";
import { currentUserId } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export async function GET() {
  const id = await currentUserId();
  if (!id) return Response.json({ status: "guest" });
  const user = await getUser(id);
  if (!user) return Response.json({ status: "none" });
  const used = user.status === "approved" ? await usageToday(user.token) : 0;
  return Response.json({ status: user.status, name: user.name, limit: user.limit, usedToday: used });
}
