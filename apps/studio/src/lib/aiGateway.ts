import { env } from "~/env.mjs"

import { createAiGatewayClient } from "@isomer/ai"

export const aiGatewayClient = env.AI_GATEWAY_API_KEY
  ? createAiGatewayClient({ apiKey: env.AI_GATEWAY_API_KEY })
  : undefined
