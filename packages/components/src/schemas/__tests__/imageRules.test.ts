import { describe, expect, it } from "vitest"

import { validate } from "./studioValidator"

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

  it("takes an upload as one image file in its upload folder", () => {
    const folder = "/12/0f1e2d3c-4b5a-6978-8a9b-0c1d2e3f4a5b/"

    expect(validate(pageWithImage(`${folder}Launch.JPG`))).toBe(true)
    for (const src of [
      folder,
      `${folder}report.pdf`,
      `${folder}extra/photo.jpg`,
    ]) {
      expect(validate(pageWithImage(src)), src).toBe(false)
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
