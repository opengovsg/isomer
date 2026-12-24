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

export interface GenerateAiGatewayTextInput {
  modelId: string
  system?: string
  prompt: UserContent
  maxOutputTokens?: number
  abortSignal?: AbortSignal
}

export interface GenerateAiGatewayObjectInput<
  T,
> extends GenerateAiGatewayTextInput {
  schema: z.ZodType<T>
  /** How much the model thinks first. Omit for the provider's default. */
  reasoning?: "low" | "medium" | "high"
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

export const generateObjectWithModel = async <T>(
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
      providerOptions: PRIVACY_PROVIDER_OPTIONS,
    })

    const text = response.text.trim()
    if (!text) {
      throw new Error("AI Gateway returned no text")
    }

    return text
  }

  return {
    generateText: generateAiGatewayText,
    generateObject: <T>({
      modelId,
      ...input
    }: GenerateAiGatewayObjectInput<T>) =>
      generateObjectWithModel(gateway(modelId), input),
  }
}
