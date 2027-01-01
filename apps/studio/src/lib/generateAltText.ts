import { aiGatewayClient } from "~/lib/aiGateway"

const ALT_TEXT_MAX_CHARACTERS = 120

const SUPPORTED_IMAGE_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
])

export const isAltTextGenerationSupportedForMimeType = (
  mimeType: string,
): boolean => SUPPORTED_IMAGE_MIME_TYPES.has(mimeType)

export const generateAltText = async (
  imageUrl: string,
  abortSignal?: AbortSignal,
): Promise<string> => {
  if (!aiGatewayClient) {
    throw new Error("AI_GATEWAY_API_KEY is not set")
  }

  return aiGatewayClient.generateText({
    modelId: "anthropic/claude-sonnet-4.6",
    system: `You generate alternative text (alt text) for images for visually impaired users.
Your job:
- Describe the key visual information clearly and concretely.
- Mention only what is visible, no guessing or extra context.
- Use plain language, no emojis.
- HARD LIMIT: Your response MUST be a single sentence of at most ${ALT_TEXT_MAX_CHARACTERS} characters.
- Do NOT include quotes or the words "alt text" in your answer. It cannot be empty, contain only spaces, or have generic terms like 'image', 'logo', 'graph', etc.
Return ONLY the alt text, nothing else.`,
    prompt: [
      {
        type: "text",
        text: `Describe this image for a visually impaired user in at most ${ALT_TEXT_MAX_CHARACTERS} characters.`,
      },
      { type: "file", mediaType: "image", data: new URL(imageUrl) },
    ],
    maxOutputTokens: 300,
    abortSignal,
  })
}
