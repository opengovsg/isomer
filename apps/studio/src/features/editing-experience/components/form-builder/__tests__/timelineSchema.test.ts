import { getComponentSchema } from "@opengovsg/isomer-components"
import { describe, expect, it } from "vitest"
import { DEFAULT_BLOCKS } from "~/components/PageEditor/constants"
import { ajv } from "~/utils/ajv"

const validate = ajv.compile(getComponentSchema({ component: "timeline" }))

const entry = { date: "1984", title: "The board is formed" }
const block = (entries: Record<string, unknown>[], rest = {}) => ({
  type: "timeline",
  entries,
  ...rest,
})

describe("timeline schema", () => {
  it("accepts a timeline with no title", () => {
    // Arrange / Act
    const isValid = validate(block([entry]))

    // Assert
    expect(isValid).toBe(true)
  })

  it("accepts an entry with no image and no alt text", () => {
    // Arrange / Act
    const isValid = validate(block([entry], { title: "Our history" }))

    // Assert
    expect(isValid).toBe(true)
  })

  it("rejects an entry with an image and no alt text", () => {
    // Arrange
    const data = block([{ ...entry, imageSrc: "/images/a.png" }])

    // Act
    const isValid = validate(data)

    // Assert
    expect(isValid).toBe(false)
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
    // Arrange
    const data = block([
      {
        ...entry,
        imageSrc: "/images/a.png",
        imageAlt: "Staff outside the first office",
      },
    ])

    // Act
    const isValid = validate(data)

    // Assert
    expect(isValid).toBe(true)
  })

  it("accepts alt text left behind after the image is removed", () => {
    // Arrange / Act
    const isValid = validate(
      block([{ ...entry, imageAlt: "Staff outside the office" }]),
    )

    // Assert
    expect(isValid).toBe(true)
  })

  it("accepts a long description", () => {
    // Arrange
    const description = "A sentence. ".repeat(200)

    // Act
    const isValid = validate(block([{ ...entry, description }]))

    // Assert
    expect(isValid).toBe(true)
  })

  it("accepts an entry with only a date and a title", () => {
    // Arrange / Act
    const isValid = validate(block([{ date: "1984", title: "Formed" }]))

    // Assert
    expect(isValid).toBe(true)
  })

  it("rejects an entry with no title", () => {
    // Arrange
    const data = block([{ date: "1984", description: "The board is formed." }])

    // Act
    const isValid = validate(data)

    // Assert
    expect(isValid).toBe(false)
    expect(validate.errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          keyword: "required",
          instancePath: "/entries/0",
          params: { missingProperty: "title" },
        }),
      ]),
    )
  })

  it("rejects an entry whose title is only spaces", () => {
    // Arrange / Act
    const isValid = validate(block([{ date: "1984", title: "   " }]))

    // Assert
    expect(isValid).toBe(false)
  })

  it("accepts a description that was typed and then cleared", () => {
    // Arrange / Act
    const isValid = validate(block([{ ...entry, description: "" }]))

    // Assert
    expect(isValid).toBe(true)
  })

  it("accepts the block added from the block picker", () => {
    // Arrange / Act
    const isValid = validate(structuredClone(DEFAULT_BLOCKS.timeline))

    // Assert
    expect(isValid).toBe(true)
  })
})
