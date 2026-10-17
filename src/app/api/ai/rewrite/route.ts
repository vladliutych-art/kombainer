import { runAi } from "@/lib/ai/run";
import { RewriteInput, RewriteOutput } from "@/lib/ai/schemas";
import { CARD_SYSTEM, rewritePrompt } from "@/lib/ai/prompts";
import { demoRewrite } from "@/lib/ai/demo";

// Нейросеть отвечает 5–30 секунд
export const maxDuration = 60;

export async function POST(req: Request) {
  return runAi({
    req,
    input: RewriteInput,
    output: RewriteOutput,
    system: CARD_SYSTEM,
    prompt: rewritePrompt,
    demo: demoRewrite,
  });
}
