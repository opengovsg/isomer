import { env } from "~/env.mjs"

import { createAiGatewayClient } from "@isomer/ai"

/**
 * Studio adapter for `@isomer/ai`. Absent when AI_GATEWAY_API_KEY is unset
 * so callers can skip model calls instead of failing at import.
 */
export const aiGatewayClient = env.AI_GATEWAY_API_KEY
  ? createAiGatewayClient({ apiKey: env.AI_GATEWAY_API_KEY })
  : undefined
