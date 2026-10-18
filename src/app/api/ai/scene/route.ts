import { z } from "zod";
import { refundScene, takeScene } from "@/lib/server/access";
import { currentUserId } from "@/lib/server/session";
import { SCENES, SCENE_SUFFIX } from "@/lib/scenes";

/** Генератор отвечает за 1–5 секунд, с запасом на перевод своего описания */
export const maxDuration = 30;

const Body = z.object({
  scene: z.string().max(40).optional(),
  custom: z.string().trim().max(300).optional(),
});

const cf = () => ({ account: process.env.CLOUDFLARE_ACCOUNT_ID ?? "", token: process.env.CLOUDFLARE_API_TOKEN ?? "" });

async function run<T>(model: string, input: Record<string, unknown>): Promise<T> {
  const { account, token } = cf();
  const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/ai/run/${model}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(input),
    signal: AbortSignal.timeout(25000),
  });
  const j = await res.json().catch(() => null);
  if (!res.ok || !j?.success) throw new Error(`Cloudflare ${res.status}: ${JSON.stringify(j?.errors ?? j).slice(0, 300)}`);
  return j.result as T;
}

/** Своё описание переводим на английский бесплатной моделью Cloudflare: генератор лучше понимает английский */
async function toEnglish(text: string) {
  if (!/[а-яё]/i.test(text)) return text;
  try {
    const r = await run<{ translated_text?: string }>("@cf/meta/m2m100-1.2b", { text, source_lang: "russian", target_lang: "english" });
    return r.translated_text?.trim() || text;
  } catch {
    return text;
  }
}

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ ok: false, error: "Некорректный запрос." }, { status: 400 });
  const { scene, custom } = parsed.data;
  const preset = SCENES.find((s) => s.id === scene);
  if (!preset && !custom) return Response.json({ ok: false, error: "Выберите сцену или опишите свою." }, { status: 400 });

  const { account, token } = cf();
  if (!account || !token) return Response.json({ ok: false, error: "ИИ-фоны скоро заработают: генератор ещё подключается." }, { status: 503 });

  const user = await currentUserId();
  const use = await takeScene(user);
  if (!use.ok) {
    if (use.reason === "no-access") return Response.json({ ok: false, locked: true });
    return Response.json(
      { ok: false, error: use.reason === "limit" ? "Лимит ИИ-фонов на сегодня исчерпан. Попробуйте завтра." : "Сегодня сервис перегружен, лимит ИИ-фонов исчерпан. Попробуйте завтра." },
      { status: 429 },
    );
  }

  try {
    const base = custom ? await toEnglish(custom) : preset!.prompt;
    const r = await run<{ image?: string }>("@cf/black-forest-labs/flux-1-schnell", {
      prompt: base + SCENE_SUFFIX,
      steps: 6,
      seed: Math.floor(Math.random() * 1e9),
    });
    if (!r.image) throw new Error("пустой ответ");
    return Response.json({ ok: true, image: `data:image/jpeg;base64,${r.image}`, remaining: use.remaining });
  } catch (e) {
    await refundScene(user);
    console.error("[scene]", e);
    return Response.json({ ok: false, error: "Генератор не ответил. Попробуйте ещё раз через минуту." }, { status: 502 });
  }
}
