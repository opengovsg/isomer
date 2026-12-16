import { getComponentSchema } from "@opengovsg/isomer-components"
import { describe, expect, it } from "vitest"
import { DEFAULT_BLOCKS } from "~/components/PageEditor/constants"
import { ajv } from "~/utils/ajv"

const validate = ajv.compile(getComponentSchema({ component: "timeline" }))

const entry = { date: "1984", description: "The board is formed." }
const block = (entries: Record<string, unknown>[], rest = {}) => ({
  type: "timeline",
  entries,
  ...rest,
})

describe("timeline schema", () => {
  it("accepts a timeline with no title", () => {
    expect(validate(block([entry]))).toBe(true)
  })

  it("accepts an entry with no image and no alt text", () => {
    expect(validate(block([entry], { title: "Our history" }))).toBe(true)
  })

  it("rejects an entry with an image and no alt text", () => {
    expect(validate(block([{ ...entry, imageSrc: "/images/a.png" }]))).toBe(
      false,
    )
    expect(validate.errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          keyword: "required",
          instancePath: "/entries/0",
          params: { missingProperty: "imageAlt" },
        }),
      ]),
    )
  })

  it("accepts an entry with an image and alt text", () => {
    expect(
      validate(
        block([
          {
            ...entry,
            imageSrc: "/images/a.png",
            imageAlt: "Staff outside the first office",
          },
        ]),
      ),
    ).toBe(true)
  })

  it("accepts alt text left behind after the image is removed", () => {
    expect(
      validate(block([{ ...entry, imageAlt: "Staff outside the office" }])),
    ).toBe(true)
  })

  it("accepts a long description", () => {
    expect(
      validate(block([{ ...entry, description: "A sentence. ".repeat(200) }])),
    ).toBe(true)
  })

  it("accepts the block added from the block picker", () => {
    expect(validate(structuredClone(DEFAULT_BLOCKS.timeline))).toBe(true)
  })
})
