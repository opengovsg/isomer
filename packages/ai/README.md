# @isomer/ai

Shared Vercel AI Gateway client for Isomer. This package does **not** import application env modules and does **not** own product prompts. Callers pass a validated API key, a model id, an optional system prompt, and the user prompt.

## API

- **`createAiGatewayClient({ apiKey })`** — returns a [Vercel AI Gateway](https://vercel.com/docs/ai-gateway) client:
  - `generateObject({ modelId, schema, system?, prompt, reasoning?, maxOutputTokens?, abortSignal? })` — one structured output call. `modelId` is a gateway id such as `anthropic/claude-sonnet-5.6`. `schema` is a Zod schema. Returns `{ object, finishReason, usage }`, where `object` is `null` when the model returned nothing that matches the schema. It doesn't retry, so callers decide. Every request sets `zeroDataRetention` and `disallowPromptTraining`, and fails if no provider for the model qualifies. Telemetry is off so prompts aren't recorded.

## Usage

Keep a thin adapter in the app that reads validated env and passes the key to `createAiGatewayClient`.
