import { runAi } from "@/lib/ai/run";
import { ReviewsInput, ReviewsOutput } from "@/lib/ai/schemas";
import { REVIEWS_SYSTEM, reviewsPrompt } from "@/lib/ai/prompts";
import { demoReviews } from "@/lib/ai/demo";

// Нейросеть отвечает 10–40 секунд
export const maxDuration = 60;

export async function POST(req: Request) {
  return runAi({
    req,
    input: ReviewsInput,
    output: ReviewsOutput,
    system: REVIEWS_SYSTEM,
    prompt: reviewsPrompt,
    demo: demoReviews,
  });
}
