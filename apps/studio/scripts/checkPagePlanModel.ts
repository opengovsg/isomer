import { DOCUMENT_PAGE_LAYOUTS } from "~/schemas/ai"
import { assemblePage } from "~/server/modules/ai/documentPage/assemblePage"
import { PLAN_MODEL_ID } from "~/server/modules/ai/documentPage/generatePlan"
import { PLAN_SCHEMAS } from "~/server/modules/ai/documentPage/plan"
import {
  getSystemPrompt,
  getUserPrompt,
} from "~/server/modules/ai/documentPage/prompt"
import { cleanUnits } from "~/server/modules/ai/documentPage/units"

import { createAiGatewayClient } from "@isomer/ai"

// oxlint-disable-next-line node/no-process-env
const apiKey = process.env.AI_GATEWAY_API_KEY
if (!apiKey) throw new Error("Set AI_GATEWAY_API_KEY first")

const text = (value: string) => [{ type: "text", text: value }]
const heading = (value: string) => ({
  type: "content" as const,
  node: { type: "heading", attrs: { level: 2 }, content: text(value) },
})
const paragraph = (value: string) => ({
  type: "content" as const,
  node: { type: "paragraph", content: text(value) },
})

const title = "Community gardens"
const { units } = cleanUnits([
  paragraph("The Community Garden Grant helps residents start gardens."),
  heading("How to apply"),
  paragraph("Form a group of at least five residents."),
  paragraph("Choose a site and check it with your town council."),
  paragraph("Submit the form before 31 March 2027."),
  heading("Frequently asked questions"),
  heading("Who can apply?"),
  paragraph("Any resident aged 18 or older."),
])

const checkLayout = async (layout: (typeof DOCUMENT_PAGE_LAYOUTS)[number]) => {
  const start = Date.now()
  const { object, finishReason, usage } = await createAiGatewayClient({
    apiKey,
  }).generateObject({
    modelId: PLAN_MODEL_ID,
    schema: PLAN_SCHEMAS[layout],
    system: getSystemPrompt(layout),
    prompt: getUserPrompt({ title, units }),
    reasoning: "medium",
    maxOutputTokens: 32_000,
  })
  if (!object) throw new Error(`${layout}: no usable plan (${finishReason})`)
  const { page } = assemblePage({ layout, units, plan: object })
  console.log(
    `${layout}: OK in ${Date.now() - start} ms,`,
    `${usage?.inputTokens} tokens in, ${usage?.outputTokens} out.`,
    `Blocks: ${page.content.map(({ type }) => type).join(", ")}`,
  )
}

await Promise.all(DOCUMENT_PAGE_LAYOUTS.map(checkLayout))
