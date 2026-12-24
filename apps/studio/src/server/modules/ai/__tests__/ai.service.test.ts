import { inspect } from "util"

import type { Logger } from "@isomer/logging"

import { generatePageFromDocument } from "../ai.service"

const { generateObject } = vi.hoisted(() => ({ generateObject: vi.fn() }))
vi.mock("~/lib/aiGateway", () => ({ aiGatewayClient: { generateObject } }))

const DOCUMENT_TEXT = "Confidential paragraph"
const MODEL_TEXT = "Summary by the model"
const TITLE = "Unannounced scheme"

describe("generatePageFromDocument", () => {
  it.each([
    [
      "the model returns a plan",
      () => ({
        object: {
          summary: { generated: MODEL_TEXT },
          blocks: [{ type: "accordion", titleId: "u1", unitIds: ["u2"] }],
          altTexts: [],
          omitted: [],
        },
        finishReason: "stop",
      }),
    ],
    [
      "the model fails with an error that quotes the request",
      () => {
        throw new Error(`Bad request: ${TITLE}, ${DOCUMENT_TEXT}`)
      },
    ],
  ])("logs no document or model text when %s", async (_, respond) => {
    // Arrange
    generateObject.mockImplementation(async () => Promise.resolve(respond()))
    const logged: unknown[] = []
    const record = (...args: unknown[]) => logged.push(args)
    const logger = {
      debug: record,
      info: record,
      warn: record,
      error: record,
    } as unknown as Logger<string>

    // Act
    await generatePageFromDocument({
      fileType: "docx",
      layout: "content",
      title: TITLE,
      units: ["heading?", "body"].map((part) => ({
        type: "content",
        node: {
          type: "paragraph",
          content: [{ type: "text", text: `${DOCUMENT_TEXT} ${part}` }],
        },
      })),
      logger,
      abortSignal: new AbortController().signal,
    })

    // Assert
    const output = inspect(logged, { depth: null })
    expect(output).toContain("Generated a page from a document")
    expect(output).not.toContain(DOCUMENT_TEXT)
    expect(output).not.toContain(MODEL_TEXT)
    expect(output).not.toContain(TITLE)
  })
})
