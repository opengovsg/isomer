import { IMAGE_ACCEPTED_MIME_TYPE_MAPPING } from "@opengovsg/isomer-components"
import { describe, expect, it } from "vitest"
import {
  FILE_UPLOAD_ACCEPTED_MIME_TYPE_MAPPING,
  MAX_FILE_SIZE_BYTES,
  MAX_IMG_FILE_SIZE_BYTES,
} from "~/lib/fileUpload"

import {
  fileNameAndSizeSchema,
  getPresignedPutUrlForBakeSchema,
  getPresignedPutUrlSchema,
  uploadSvgSchema,
} from "../asset"

describe("getPresignedPutUrlSchema", () => {
  const validBaseData = {
    siteId: 1,
    resourceId: "test-resource-id",
    fileSize: 1,
  }

  describe("fileName validation", () => {
    describe("file extension validation", () => {
      // Test all allowed image extensions except .svg (handled by uploadSvg endpoint)
      Object.keys(IMAGE_ACCEPTED_MIME_TYPE_MAPPING)
        .filter((ext) => ext !== ".svg")
        .forEach((extension) => {
          it(`should accept valid image extension: ${extension}`, () => {
            // Arrange
            const fileName = `test-image${extension}`

            // Act
            const result = getPresignedPutUrlSchema.safeParse({
              ...validBaseData,
              fileName,
            })

            // Assert
            expect(result.success).toBe(true)
          })
        })

      it("should reject .svg files (use uploadSvg endpoint instead)", () => {
        // Arrange / Act
        const result = getPresignedPutUrlSchema.safeParse({
          ...validBaseData,
          fileName: "test-image.svg",
        })

        // Assert
        expect(result.success).toBe(false)
      })

      // Test all allowed file extensions
      Object.keys(FILE_UPLOAD_ACCEPTED_MIME_TYPE_MAPPING).forEach(
        (extension) => {
          it(`should accept valid file extension: ${extension}`, () => {
            // Arrange
            const fileName = `test-file${extension}`

            // Act
            const result = getPresignedPutUrlSchema.safeParse({
              ...validBaseData,
              fileName,
            })

            // Assert
            expect(result.success).toBe(true)
          })
        },
      )

      // Test case insensitivity
      it("should accept extensions with different cases", () => {
        // Arrange / Act / Assert
        const testCases = ["test.PNG", "test.JPEG", "test.PDF", "test.XLSX"]

        testCases.forEach((fileName) => {
          const result = getPresignedPutUrlSchema.safeParse({
            ...validBaseData,
            fileName,
          })
          expect(result.success).toBe(true)
        })
      })

      // Test files with multiple dots
      it("should extract extension from files with multiple dots", () => {
        // Arrange / Act / Assert
        const testCases = [
          "my.file.name.png",
          "document.final.pdf",
          "data.backup.xlsx",
        ]

        testCases.forEach((fileName) => {
          const result = getPresignedPutUrlSchema.safeParse({
            ...validBaseData,
            fileName,
          })
          expect(result.success).toBe(true)
        })
      })

      // Test invalid extensions
      it("should reject invalid file extensions", () => {
        // Arrange / Act / Assert
        const invalidExtensions = [
          "test.exe",
          "test.bat",
          "test.sh",
          "test.js",
          "test.html",
          "test.php",
          "test.py",
          "test.zip",
          "test.rar",
          "test.html",
        ]

        invalidExtensions.forEach((fileName) => {
          const result = getPresignedPutUrlSchema.safeParse({
            ...validBaseData,
            fileName,
          })
          expect(result.success).toBe(false)
          if (!result.success) {
            expect(result.error.issues[0]?.message).toBe(
              "File type not allowed. Please upload a supported file type.",
            )
          }
        })
      })

      // Test files without extensions
      it("should reject files without extensions", () => {
        // Arrange / Act / Assert
        const filesWithoutExtensions = [
          "testfile",
          "my-document",
          "image",
          "file",
        ]

        filesWithoutExtensions.forEach((fileName) => {
          const result = getPresignedPutUrlSchema.safeParse({
            ...validBaseData,
            fileName,
          })
          expect(result.success).toBe(false)
          if (!result.success) {
            expect(result.error.issues[0]?.message).toBe(
              "File type not allowed. Please upload a supported file type.",
            )
          }
        })
      })

      // Test files with only dots
      it("should reject files with only dots", () => {
        // Arrange / Act / Assert
        const invalidFiles = [".", "..", "...", "file.", ".file"]

        invalidFiles.forEach((fileName) => {
          const result = getPresignedPutUrlSchema.safeParse({
            ...validBaseData,
            fileName,
          })
          expect(result.success).toBe(false)
        })
      })
    })

    describe("file name starting character validation", () => {
      it("should accept file names starting with letters", () => {
        // Arrange / Act / Assert
        const validNames = [
          "test.png",
          "image.jpeg",
          "document.pdf",
          "MyFile.xlsx",
        ]

        validNames.forEach((fileName) => {
          const result = getPresignedPutUrlSchema.safeParse({
            ...validBaseData,
            fileName,
          })
          expect(result.success).toBe(true)
        })
      })

      it("should accept file names starting with numbers", () => {
        // Arrange / Act / Assert
        const validNames = ["1test.png", "123image.jpeg", "0document.pdf"]

        validNames.forEach((fileName) => {
          const result = getPresignedPutUrlSchema.safeParse({
            ...validBaseData,
            fileName,
          })
          expect(result.success).toBe(true)
        })
      })

      it("should accept file names starting with hyphens", () => {
        // Arrange / Act / Assert
        const validNames = ["-test.png", "-image.jpeg", "-document.pdf"]

        validNames.forEach((fileName) => {
          const result = getPresignedPutUrlSchema.safeParse({
            ...validBaseData,
            fileName,
          })
          expect(result.success).toBe(true)
        })
      })

      it("should accept file names starting with underscores", () => {
        // Arrange / Act / Assert
        const validNames = ["_test.png", "_image.jpeg", "_document.pdf"]

        validNames.forEach((fileName) => {
          const result = getPresignedPutUrlSchema.safeParse({
            ...validBaseData,
            fileName,
          })
          expect(result.success).toBe(true)
        })
      })

      it("should reject file names starting with invalid characters", () => {
        // Arrange / Act / Assert
        const invalidNames = [
          " test.png",
          "@test.png",
          "#test.png",
          "$test.png",
          "%test.png",
          "&test.png",
          "*test.png",
          "(test.png",
          ")test.png",
          "+test.png",
          "=test.png",
          "[test.png",
          "]test.png",
          "{test.png",
          "}test.png",
          "|test.png",
          "\\test.png",
          "/test.png",
          "?test.png",
          "!test.png",
          "~test.png",
          "`test.png",
          "'test.png",
          '"test.png',
          ";test.png",
          ":test.png",
          "<test.png",
          ">test.png",
          ",test.png",
        ]

        invalidNames.forEach((fileName) => {
          const result = getPresignedPutUrlSchema.safeParse({
            ...validBaseData,
            fileName,
          })
          expect(result.success).toBe(false)
          if (!result.success) {
            expect(result.error.issues[0]?.message).toBe(
              "File name must start with a letter, number, hyphen, or underscore",
            )
          }
        })
      })
    })

    describe("required field validation", () => {
      it("should reject when fileName is missing", () => {
        // Arrange / Act
        const result = getPresignedPutUrlSchema.safeParse({
          ...validBaseData,
          // fileName is missing
        })

        // Assert
        expect(result.success).toBe(false)
        if (!result.success) {
          expect(result.error.issues[0]?.message).toBe("Missing file name")
        }
      })

      it("should reject when fileName is empty string", () => {
        // Arrange / Act
        const result = getPresignedPutUrlSchema.safeParse({
          ...validBaseData,
          fileName: "",
        })

        // Assert
        expect(result.success).toBe(false)
      })
    })
  })

  describe("fileSize validation", () => {
    it.each([
      [
        "images larger than the image limit",
        "test.png",
        MAX_IMG_FILE_SIZE_BYTES + 1,
        "File size must not exceed 5 MB",
      ],
      [
        "documents larger than the file limit",
        "test.pdf",
        MAX_FILE_SIZE_BYTES + 1,
        "File size must not exceed 50 MB",
      ],
    ])("should reject %s", (_label, fileName, fileSize, message) => {
      // Arrange / Act
      const result = getPresignedPutUrlSchema.safeParse({
        ...validBaseData,
        fileName,
        fileSize,
      })

      // Assert
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0]?.path).toEqual(["fileSize"])
        expect(result.error.issues[0]?.message).toBe(message)
      }
    })
  })
})

describe("fileNameAndSizeSchema", () => {
  it("should validate a file without site or resource identifiers", () => {
    // Arrange / Act
    const result = fileNameAndSizeSchema.safeParse({
      fileName: "test.png",
      fileSize: 1,
    })

    // Assert
    expect(result.success).toBe(true)
  })

  it("should apply the file type-specific size limit", () => {
    // Arrange / Act
    const result = fileNameAndSizeSchema.safeParse({
      fileName: "test.png",
      fileSize: MAX_IMG_FILE_SIZE_BYTES + 1,
    })

    // Assert
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0]?.path).toEqual(["fileSize"])
      expect(result.error.issues[0]?.message).toBe(
        "File size must not exceed 5 MB",
      )
    }
  })
})

describe("getPresignedPutUrlForBakeSchema", () => {
  const baseInput = {
    siteId: 1,
    resourceId: "1",
    src: "https://example.com/image.jpg",
    originalKey: "1/uuid/image.jpg",
    ext: "jpeg" as const,
  }

  it("rejects a fileSize above the image size limit", () => {
    // Arrange / Act
    const result = getPresignedPutUrlForBakeSchema.safeParse({
      ...baseInput,
      fileSize: MAX_IMG_FILE_SIZE_BYTES + 1,
    })

    // Assert
    expect(result.success).toBe(false)
  })

  it("accepts a fileSize at the image size limit", () => {
    // Arrange / Act
    const result = getPresignedPutUrlForBakeSchema.safeParse({
      ...baseInput,
      fileSize: MAX_IMG_FILE_SIZE_BYTES,
    })

    // Assert
    expect(result.success).toBe(true)
  })

  it("rejects an originalKey longer than the S3 key limit", () => {
    // Arrange / Act
    const result = getPresignedPutUrlForBakeSchema.safeParse({
      ...baseInput,
      originalKey: "a".repeat(1025),
      fileSize: 1000,
    })

    // Assert
    expect(result.success).toBe(false)
  })
})

describe("upload link target", () => {
  const presignBase = { siteId: 1, fileName: "logo.png", fileSize: 1 }
  const svgBase = { siteId: 1, fileName: "logo.svg", content: "<svg />" }

  it("should accept a site-wide source without a resourceId", () => {
    // Arrange / Act
    const presign = getPresignedPutUrlSchema.safeParse({
      ...presignBase,
      source: "NAVBAR",
    })
    const svg = uploadSvgSchema.safeParse({ ...svgBase, source: "FOOTER" })

    // Assert
    expect(presign.success).toBe(true)
    expect(svg.success).toBe(true)
  })

  it("should reject an empty resourceId", () => {
    // Arrange / Act
    const presign = getPresignedPutUrlSchema.safeParse({
      ...presignBase,
      resourceId: "",
    })
    const svg = uploadSvgSchema.safeParse({ ...svgBase, resourceId: "" })

    // Assert
    expect(presign.success).toBe(false)
    expect(svg.success).toBe(false)
  })

  it("should reject a source together with a resourceId", () => {
    // Arrange / Act
    const presign = getPresignedPutUrlSchema.safeParse({
      ...presignBase,
      resourceId: "1",
      source: "SITE_CONFIG",
    })
    const svg = uploadSvgSchema.safeParse({
      ...svgBase,
      resourceId: "1",
      source: "SITE_CONFIG",
    })

    // Assert
    expect(presign.success).toBe(false)
    expect(svg.success).toBe(false)
  })

  it("should reject RESOURCE as a source, since page uploads pass resourceId", () => {
    // Arrange / Act
    const result = getPresignedPutUrlSchema.safeParse({
      ...presignBase,
      source: "RESOURCE",
    })

    // Assert
    expect(result.success).toBe(false)
  })

  it("should accept neither a resourceId nor a source", () => {
    // Arrange / Act
    const result = getPresignedPutUrlSchema.safeParse(presignBase)

    // Assert
    expect(result.success).toBe(true)
  })
})
