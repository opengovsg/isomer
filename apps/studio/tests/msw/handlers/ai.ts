import type { z } from "zod"
import type { generatePageFromDocumentSchema } from "~/schemas/ai"
import type { RouterOutput } from "~/utils/trpc"
import { TRPCError } from "@trpc/server"
import { delay } from "msw"

import { trpcMsw } from "../mockTrpc"

const text = (value: string) => ({ type: "text" as const, text: value })
const paragraph = (value: string) => ({
  type: "paragraph" as const,
  content: [text(value)],
})
const heading = (value: string) => ({
  type: "heading" as const,
  attrs: { level: 2 },
  content: [text(value)],
})
const prose = (...content: object[]) => ({ type: "prose", content })

export const GENERATED_PAGE = {
  content: {
    version: "0.1.0",
    layout: "content",
    page: {
      contentPageHeader: {
        summary:
          "The Community Garden Grant helps residents start gardens in their neighbourhood. It pays for soil, tools and training.",
      },
    },
    content: [
      {
        type: "steps",
        title: "How to apply",
        steps: [
          {
            title: "Form a group",
            description: "gather at least five residents.",
          },
          {
            title: "Choose a site",
            description: "check it with your town council.",
          },
          {
            title: "Submit the form",
            description: "apply before 31 March 2027.",
          },
        ],
      },
      {
        type: "infocols",
        title: "What the grant covers",
        infoBoxes: [
          { title: "Soil and compost" },
          { title: "Tools" },
          { title: "Training" },
        ],
      },
      {
        type: "image",
        src: "document-image:img1",
        alt: "Residents planting herbs",
        size: "default",
      },
      prose(heading("How much you can get"), {
        type: "table",
        attrs: { caption: "Grant by group size" },
        content: [
          ["Group size", "Grant"],
          ["5 to 10", "$1,000"],
          ["11 to 20", "$2,500"],
        ].map((cells, index) => ({
          type: "tableRow",
          content: cells.map((cell) => ({
            type: index === 0 ? "tableHeader" : "tableCell",
            attrs: { colspan: 1, rowspan: 1 },
            content: [paragraph(cell)],
          })),
        })),
      }),
      prose(heading("Frequently asked questions")),
      {
        type: "accordion",
        summary: "Who can apply?",
        details: prose(paragraph("Any resident aged 18 or older.")),
      },
      {
        type: "accordion",
        summary: "When will we hear back?",
        details: prose(paragraph("Within six weeks.")),
      },
    ],
  },
  reviewItems: [
    { type: "aiSummary" },
    { type: "aiTitle", title: "How much you can get" },
    { type: "aiAltText", alt: "Residents planting herbs" },
    { type: "leftOut", text: "Community Garden Grant" },
  ],
} as unknown as RouterOutput["ai"]["generatePageFromDocument"]

type GenerateInput = z.infer<typeof generatePageFromDocumentSchema>

export const aiHandlers = {
  generatePageFromDocument: {
    default: ({ onCall }: { onCall?: (input: GenerateInput) => void } = {}) =>
      trpcMsw.ai.generatePageFromDocument.mutation(({ input }) => {
        onCall?.(input)
        return GENERATED_PAGE
      }),
    loading: () =>
      trpcMsw.ai.generatePageFromDocument.mutation(async () => {
        await delay("infinite")
        return GENERATED_PAGE
      }),
    rateLimited: () =>
      trpcMsw.ai.generatePageFromDocument.mutation(() => {
        throw new TRPCError({
          code: "TOO_MANY_REQUESTS",
          message: "Too many requests, please try again in 300s",
        })
      }),
  },
}
