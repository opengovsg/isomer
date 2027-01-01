import { createGateway, generateText, type UserContent } from "ai"

export interface AiGatewayClientConfig {
  apiKey: string
}

export interface GenerateAiGatewayTextInput {
  modelId: string
  system?: string
  prompt: UserContent
  maxOutputTokens?: number
  abortSignal?: AbortSignal
}

/**
 * Vercel AI Gateway client. This package does not read application env and does
 * not know about product use cases — callers pass a key, an optional system
 * prompt, and the user prompt.
 */
export const createAiGatewayClient = ({ apiKey }: AiGatewayClientConfig) => {
  const gateway = createGateway({ apiKey })

  const generateAiGatewayText = async ({
    modelId,
    system,
    prompt,
    maxOutputTokens,
    abortSignal,
  }: GenerateAiGatewayTextInput): Promise<string> => {
    const response = await generateText({
      model: gateway(modelId),
      instructions: system,
      messages: [{ role: "user", content: prompt }],
      maxOutputTokens,
      abortSignal,
      // Agency content: only route to providers that neither retain nor train
      // on it. The gateway fails the request if none qualify.
      providerOptions: {
        gateway: { zeroDataRetention: true, disallowPromptTraining: true },
      },
    })

    const text = response.text.trim()
    if (!text) {
      throw new Error("AI Gateway returned no text")
    }

    return text
  }

  return { generateText: generateAiGatewayText }
}
