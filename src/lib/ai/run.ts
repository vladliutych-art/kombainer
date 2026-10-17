import "server-only";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { z } from "zod";
import { clientId, friendlyError, getClient, MODEL, refundQuota, takeQuota } from "./server";
import type { AiResponse } from "./schemas";

interface RunOptions<I, O> {
  req: Request;
  input: z.ZodType<I>;
  output: z.ZodType<O>;
  system: string;
  prompt: (i: I) => string;
  demo: (i: I) => O;
  effort: "low" | "medium";
}

const json = <T,>(body: AiResponse<T>, status = 200) => Response.json(body, { status });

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

  const client = getClient();
  if (!client) return json({ ok: true, demo: true, data: o.demo(input), remaining: null });

  const id = clientId(o.req);
  const remaining = takeQuota(id);
  if (remaining == null)
    return json<O>({ ok: false, error: "Дневной лимит генераций исчерпан. Попробуйте завтра." }, 429);

  try {
    const res = await client.messages.parse({
      model: MODEL,
      max_tokens: 16000,
      output_config: { effort: o.effort, format: zodOutputFormat(o.output) },
      system: o.system,
      messages: [{ role: "user", content: o.prompt(input) }],
    });
    if (res.stop_reason === "refusal" || !res.parsed_output) {
      refundQuota(id);
      return json<O>({ ok: false, error: "Нейросеть не смогла обработать этот текст. Измените формулировки и попробуйте снова." }, 422);
    }
    return json({ ok: true, demo: false, data: res.parsed_output as O, remaining });
  } catch (e) {
    refundQuota(id);
    console.error("[ai]", e);
    return json<O>({ ok: false, error: friendlyError(e) }, 502);
  }
}
