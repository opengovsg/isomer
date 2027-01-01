import type { IsomerComponent } from "@opengovsg/isomer-components"

import { countRevealParts, getRevealedContent } from "../revealContent"

const paragraph = (text: string) => ({
  type: "paragraph" as const,
  content: [{ type: "text" as const, text }],
})
const content: IsomerComponent[] = [
  { type: "prose", content: [paragraph("a"), paragraph("b")] },
  { type: "callout", content: { type: "prose", content: [paragraph("c")] } },
  { type: "prose", content: [paragraph("d")] },
]

describe("getRevealedContent", () => {
  it("shows text a paragraph at a time and other blocks whole", () => {
    const [first, callout] = content

    expect(countRevealParts(content)).toBe(4)
    expect(getRevealedContent(content, 0)).toEqual([])
    expect(getRevealedContent(content, 1)).toEqual([
      { type: "prose", content: [paragraph("a")] },
    ])
    expect(getRevealedContent(content, 3)).toEqual([first, callout])
    expect(getRevealedContent(content, 4)).toEqual(content)
  })
})
