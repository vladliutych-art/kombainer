import { runAi } from "@/lib/ai/run";
import { CardInput, CardOutput } from "@/lib/ai/schemas";
import { CARD_SYSTEM, cardPrompt } from "@/lib/ai/prompts";
import { demoCard } from "@/lib/ai/demo";

export async function POST(req: Request) {
  return runAi({
    req,
    input: CardInput,
    output: CardOutput,
    system: CARD_SYSTEM,
    prompt: cardPrompt,
    demo: demoCard,
    effort: "medium",
  });
}
