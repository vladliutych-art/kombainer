import "server-only";
import { z } from "zod";
import { clientId, friendlyError, getApiKey, hasAccess, kimiJson, refundQuota, takeQuota } from "./server";
import type { AiResponse } from "./schemas";

interface RunOptions<I, O> {
  req: Request;
  input: z.ZodType<I>;
  output: z.ZodType<O>;
  system: string;
  prompt: (i: I) => string;
  demo: (i: I) => O;
}

const json = <T,>(body: AiResponse<T>, status = 200) => Response.json(body, { status });

/** Достаёт JSON из ответа модели (на случай, если она обернула его в ```json). */
function extractJson(text: string): unknown {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/.exec(text);
  const raw = fenced ? fenced[1] : text;
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  return JSON.parse(start >= 0 && end > start ? raw.slice(start, end + 1) : raw);
}

export async function runAi<I, O>(o: RunOptions<I, O>): Promise<Response> {
  let raw: unknown;
  try {
    raw = await o.req.json();
  } catch {
    return json<O>({ ok: false, error: "Некорректный запрос." }, 400);
  }
  const parsed = o.input.safeParse(raw);
  if (!parsed.success)
    return json<O>({ ok: false, error: "Проверьте заполнение полей." }, 400);
  const input = parsed.data;

  const key = getApiKey();
  if (!key) return json({ ok: true, demo: true, data: o.demo(input), remaining: null });
  // Если заданы коды доступа — без верного кода отдаём демо, нейросеть не тратим
  if (!hasAccess(o.req)) return json({ ok: true, demo: true, locked: true, data: o.demo(input), remaining: null });

  const id = clientId(o.req);
  const remaining = takeQuota(id);
  if (remaining == null)
    return json<O>({ ok: false, error: "Дневной лимит генераций исчерпан. Попробуйте завтра." }, 429);

  const schema = JSON.stringify(z.toJSONSchema(o.output));
  const system = `${o.system}\n\nОтвечай строго одним JSON-объектом без пояснений, по этой JSON-схеме:\n${schema}`;

  try {
    // Две попытки: если модель вернёт JSON не по схеме, переспрашиваем один раз
    for (let attempt = 0; attempt < 2; attempt++) {
      const text = await kimiJson(key, [
        { role: "system", content: system },
        { role: "user", content: o.prompt(input) },
      ]);
      let candidate: unknown;
      try {
        candidate = extractJson(text);
      } catch {
        continue;
      }
      const out = o.output.safeParse(candidate);
      if (out.success) return json({ ok: true, demo: false, data: out.data, remaining });
    }
    refundQuota(id);
    return json<O>({ ok: false, error: "Нейросеть ответила в неверном формате. Попробуйте ещё раз." }, 502);
  } catch (e) {
    refundQuota(id);
    console.error("[ai]", e);
    return json<O>({ ok: false, error: friendlyError(e) }, 502);
  }
}
