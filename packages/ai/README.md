# @isomer/ai

Shared Vercel AI Gateway client for Isomer. This package does **not** import application env modules and does **not** own product prompts. Callers pass a validated API key, a model id, an optional system prompt, and the user prompt.

## API

- **`createAiGatewayClient({ apiKey })`** — returns a [Vercel AI Gateway](https://vercel.com/docs/ai-gateway) client:
  - `generateText({ modelId, system?, prompt, maxOutputTokens?, abortSignal? })` — one completion. `modelId` is a gateway id such as `anthropic/claude-sonnet-4.6`. `prompt` is the user message content. `maxOutputTokens` and `abortSignal` are forwarded only when the caller sets them. Throws when the model returns empty text. Every request sets `zeroDataRetention` and `disallowPromptTraining`, and fails if no provider for the model qualifies.

## Usage in Studio

Keep a thin adapter in the app that reads validated env. Alt-text suggestions live in `apps/studio/src/lib/generateAltText.ts`. That call builds the image into the user prompt before it reaches this package.
