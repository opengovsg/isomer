import type { z } from "zod"
import type { DocumentPageLayout } from "~/schemas/ai"
import { get } from "lodash-es"
import { aiGatewayClient } from "~/lib/aiGateway"

import type { Logger } from "@isomer/logging"

import type { Plan } from "./plan"
import type { SourceUnit } from "./units"
import { PLAN_SCHEMAS } from "./plan"
import { getSystemPrompt, getUserPrompt } from "./prompt"

const PLAN_MODEL_ID = "anthropic/claude-sonnet-5.6"

const MAX_ATTEMPTS = 2
// Two attempts must fit in the 300 seconds that Vercel allows a request
const ATTEMPT_TIMEOUT_MS = 130_000
// Covers the model's thinking as well as the plan, which is mostly short IDs
const MAX_OUTPUT_TOKENS = 32_000

export const getPlanRequest = ({
  layout,
  title,
  units,
}: Pick<GeneratePlanProps, "layout" | "title" | "units">) => ({
  modelId: PLAN_MODEL_ID,
  schema: PLAN_SCHEMAS[layout] as z.ZodType<Plan>,
  system: getSystemPrompt(layout),
  prompt: getUserPrompt({ title, units }),
  reasoning: "medium" as const,
  maxOutputTokens: MAX_OUTPUT_TOKENS,
})

interface GeneratePlanProps {
  layout: DocumentPageLayout
  title: string
  units: SourceUnit[]
  logger: Logger<string>
  abortSignal: AbortSignal
}

export const generatePlan = async ({
  layout,
  title,
  units,
  logger,
  abortSignal,
}: GeneratePlanProps): Promise<Plan | null> => {
  if (!aiGatewayClient) {
    logger.warn("AI_GATEWAY_API_KEY is not set, so no page plan was generated")
    return null
  }

  const request = getPlanRequest({ layout, title, units })
  let isInvalidLastTime = false

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const start = Date.now()
    try {
      const { object, finishReason, usage } =
        await aiGatewayClient.generateObject({
          ...request,
          prompt: isInvalidLastTime
            ? [
                ...request.prompt,
                {
                  type: "text",
                  text: "An earlier answer didn't match the required structure. Follow it exactly.",
                },
              ]
            : request.prompt,
          abortSignal: AbortSignal.any([
            abortSignal,
            AbortSignal.timeout(ATTEMPT_TIMEOUT_MS),
          ]),
        })
      logger.info(
        {
          attempt,
          durationMs: Date.now() - start,
          finishReason,
          hasPlan: object !== null,
          inputTokens: usage?.inputTokens,
          outputTokens: usage?.outputTokens,
        },
        "Page plan attempt finished",
      )
      if (object) return object
      const wouldRetryBeCutOffToo = finishReason === "length"
      if (wouldRetryBeCutOffToo) return null
      isInvalidLastTime = true
    } catch (error) {
      if (abortSignal.aborted) throw abortSignal.reason
      // Provider errors can quote the request, so log only what kind it was
      logger.warn(
        {
          attempt,
          durationMs: Date.now() - start,
          errorName: get(error, "name"),
          errorStatusCode: get(error, "statusCode"),
        },
        "Page plan attempt failed",
      )
    }
  }
  return null
}
