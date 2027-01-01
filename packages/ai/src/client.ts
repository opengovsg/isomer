import type { LanguageModel, LanguageModelUsage, UserContent } from "ai"
import type { z } from "zod"
import {
  createGateway,
  generateText,
  NoObjectGeneratedError,
  NoOutputGeneratedError,
  Output,
} from "ai"

export interface AiGatewayClientConfig {
  apiKey: string
}

export interface GenerateAiGatewayObjectInput<T> {
  modelId: string
  system?: string
  prompt: UserContent
  schema: z.ZodType<T>
  /** How much the model thinks first. Omit for the provider's default. */
  reasoning?: "low" | "medium" | "high"
  maxOutputTokens?: number
  abortSignal?: AbortSignal
}

export interface GenerateAiGatewayObjectResult<T> {
  /** Null when the model returned nothing that matches the schema. */
  object: T | null
  /** "length" means the output was cut off, so a retry would be cut off too. */
  finishReason: string | undefined
  usage: Pick<LanguageModelUsage, "inputTokens" | "outputTokens"> | undefined
}

// Agency content: only route to providers that neither retain nor train on it.
// The gateway fails the request if none qualify.
const PRIVACY_PROVIDER_OPTIONS = {
  gateway: { zeroDataRetention: true, disallowPromptTraining: true },
}

const generateObjectWithModel = async <T>(
  model: LanguageModel,
  {
    system,
    prompt,
    schema,
    reasoning,
    maxOutputTokens,
    abortSignal,
  }: Omit<GenerateAiGatewayObjectInput<T>, "modelId">,
): Promise<GenerateAiGatewayObjectResult<T>> => {
  try {
    const result = await generateText({
      model,
      instructions: system,
      messages: [{ role: "user", content: prompt }],
      output: Output.object({ schema }),
      reasoning,
      maxOutputTokens,
      abortSignal,
      // Callers decide whether to retry. The SDK would add two of its own.
      maxRetries: 0,
      // Telemetry integrations record prompts and outputs by default.
      telemetry: { isEnabled: false },
      providerOptions: PRIVACY_PROVIDER_OPTIONS,
    })
    const { finishReason, usage } = result

    try {
      return { object: result.output, finishReason, usage }
    } catch (error) {
      if (!NoOutputGeneratedError.isInstance(error)) throw error
      return { object: null, finishReason, usage }
    }
  } catch (error) {
    if (!NoObjectGeneratedError.isInstance(error)) throw error
    return {
      object: null,
      finishReason: error.finishReason,
      usage: error.usage,
    }
  }
}

/**
 * Vercel AI Gateway client. This package does not read application env and does
 * not know about product use cases — callers pass a key, an optional system
 * prompt, and the user prompt.
 */
export const createAiGatewayClient = ({ apiKey }: AiGatewayClientConfig) => {
  const gateway = createGateway({ apiKey })

  return {
    generateObject: <T>({
      modelId,
      ...input
    }: GenerateAiGatewayObjectInput<T>) =>
      generateObjectWithModel(gateway(modelId), input),
  }
}
