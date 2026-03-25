import { getOpenAIClient } from "@/lib/openai/client";
import { buildSystemPrompt, buildUserMessage, WORKOUT_JSON_SCHEMA } from "@/lib/openai/prompts";
import type { AIWorkoutOutput, GenerateRoutineRequest } from "@/types";
import { isVisionError } from "@/types";

/**
 * Service responsible for interacting with OpenAI.
 * Abstracts all logic related to structured generation and retries.
 */
export const aiService = {
  /**
   * Generates a structured AI workout routine using vision.
   */
  async generateRoutine(
    imageUrl: string,
    days: GenerateRoutineRequest["days"],
    time: GenerateRoutineRequest["time"],
    goal: GenerateRoutineRequest["goal"],
    level: GenerateRoutineRequest["level"],
    isPro: boolean,
    assessment: GenerateRoutineRequest["assessment"]
  ): Promise<AIWorkoutOutput> {
    const openai = getOpenAIClient();
    const systemPrompt = buildSystemPrompt({ days, time, goal, level, is_pro: isPro, assessment });
    const userMessage = buildUserMessage(imageUrl, level, {
      days,
      time,
      goal,
      is_pro: isPro,
    });

    let rawContent: string;

    try {
      const completion = await aiService.withRetry(() =>
        openai.chat.completions.create({
          model: "gpt-4o-mini",
          // +20% vs 4096 para rutinas largas (varios días × muchos ejercicios) sin truncar JSON
          max_tokens: 4915,
          response_format: {
            type: "json_schema",
            // eslint-disable-next-line @typescript-eslint/ban-ts-comment
            // @ts-ignore
            json_schema: WORKOUT_JSON_SCHEMA,
          },
          messages: [
            { role: "system", content: systemPrompt },
            {
              role: "user",
              content: [
                { type: "text", text: userMessage },
                {
                  type: "image_url",
                  image_url: { url: imageUrl, detail: "high" },
                },
              ],
            },
          ],
        })
      );

      const choice = completion.choices[0];

      if (choice.finish_reason === "content_filter") {
        throw new Error("CONTENT_POLICY");
      }

      rawContent = choice.message.content ?? "";
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "";
      if (msg.includes("CONTENT_POLICY") || msg.toLowerCase().includes("content filter")) {
        throw new Error("CONTENT_POLICY");
      }
      const detail = msg.slice(0, 240).trim();
      throw new Error(`OPENAI_ERROR${detail ? `: ${detail}` : ""}`);
    }

    try {
      const parsed: unknown = JSON.parse(rawContent);

      if (typeof parsed !== "object" || parsed === null) throw new Error("PARSE_ERROR");
      const r = parsed as Record<string, unknown>;

      if (typeof r.error === "string" && isVisionError(r.error)) {
        throw new Error(r.error);
      }

      if (!Array.isArray(r.equipment_detected) || !Array.isArray(r.routine)) {
        throw new Error("PARSE_ERROR");
      }

      return parsed as AIWorkoutOutput;
    } catch (err: unknown) {
      if (err instanceof Error && isVisionError(err.message)) {
        // Preservar errores de visión para que el backend los traduzca a un mensaje amigable
        throw err;
      }
      throw new Error("PARSE_ERROR");
    }
  },

  /**
   * Exponential backoff retry wrapper for 5xx errors.
   */
  async withRetry<T>(fn: () => Promise<T>, maxAttempts = 3, baseDelayMs = 500): Promise<T> {
    let lastError: unknown;
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      try {
        return await fn();
      } catch (err: unknown) {
        lastError = err;
        const errMsg = err instanceof Error ? err.message.toLowerCase() : "";
        const isRetryable =
          err instanceof Error &&
          (errMsg.includes("500") ||
            errMsg.includes("502") ||
            errMsg.includes("503") ||
            errMsg.includes("504") ||
            errMsg.includes("529") ||
            errMsg.includes("429") ||
            errMsg.includes("rate limit") ||
            errMsg.includes("timeout") ||
            errMsg.includes("timed out") ||
            errMsg.includes("network") ||
            errMsg.includes("econnreset") ||
            errMsg.includes("etimedout") ||
            errMsg.includes("temporarily unavailable"));
        
        if (!isRetryable || attempt === maxAttempts - 1) throw err;
        const delay = baseDelayMs * 2 ** attempt + Math.random() * 100;
        await new Promise((res) => setTimeout(res, delay));
      }
    }
    throw lastError;
  }
};
