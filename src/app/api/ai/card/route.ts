import { runAi } from "@/lib/ai/run";
import { CardInput, CardOutput } from "@/lib/ai/schemas";
import { CARD_SYSTEM, cardPrompt } from "@/lib/ai/prompts";
import { demoCard } from "@/lib/ai/demo";

// Нейросеть отвечает 10–40 секунд
export const maxDuration = 60;

export async function POST(req: Request) {
  return runAi({
    req,
    input: CardInput,
    output: CardOutput,
    system: CARD_SYSTEM,
    prompt: cardPrompt,
    demo: demoCard,
  });
}
