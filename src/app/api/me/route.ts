import { botId, botUsername, currentAccount, telegramConfigured } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export async function GET() {
  const account = await currentAccount();
  return Response.json({
    account: account ? { name: account.name, username: account.username, photo: account.photo } : null,
    bot: telegramConfigured() ? botUsername() : null,
    botId: telegramConfigured() ? botId() : null,
  });
}
