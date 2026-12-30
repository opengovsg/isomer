import type { IsomerComponent } from "@opengovsg/isomer-components"
import { describe, expect, it } from "vitest"
import { DEFAULT_BLOCKS } from "~/components/PageEditor/constants"

import { getIndexPageContent } from "../getIndexPageContent"

const prose: IsomerComponent = { type: "prose", content: [] }

describe("getIndexPageContent", () => {
  it("adds a child pages block to a page without one", () => {
    expect(getIndexPageContent([prose])).toEqual([
      prose,
      DEFAULT_BLOCKS.childrenpages,
    ])
  })

  it("shows a hidden child pages block instead of adding a second", () => {
    const hidden = { ...DEFAULT_BLOCKS.childrenpages, isHidden: true }

    expect(getIndexPageContent([hidden, prose])).toEqual([
      { ...hidden, isHidden: false },
      prose,
    ])
  })
})
