import Ajv2019 from "ajv/dist/2019"
import { describe, expect, it } from "vitest"
import { schema } from "~/schemas"

// Studio's options: a stricter or looser validator would test another schema.
const validate = new Ajv2019({
  useDefaults: true,
  allErrors: true,
  strict: false,
  logger: false,
  discriminator: true,
  unicodeRegExp: false,
}).compile(schema)

const pageWithImage = (src: string) => ({
  version: "0.1.0",
  layout: "content",
  page: { contentPageHeader: { summary: "", showThumbnail: false } },
  content: [{ type: "image", src, alt: "The minister at the launch" }],
})

describe("image sources", () => {
  it("accepts Studio uploads, Isomer's default images and a cleared image", () => {
    for (const src of [
      "/12/0f1e2d3c-4b5a-6978-8a9b-0c1d2e3f4a5b/launch.jpg",
      "/placeholder_no_image.png",
      "/isomer-logo.svg",
      "/hero-banner.png",
      "",
    ]) {
      expect(validate(pageWithImage(src)), src).toBe(true)
    }
  })

  it("refuses paths that do not resolve, and images hosted elsewhere", () => {
    for (const src of [
      "/images/launch.jpg",
      "https://www.agency.gov.sg/images/launch.jpg",
      "/placeholder_no_image.png.evil",
      "//cdn.example.com/a.png",
    ]) {
      expect(validate(pageWithImage(src)), src).toBe(false)
    }
  })
})
