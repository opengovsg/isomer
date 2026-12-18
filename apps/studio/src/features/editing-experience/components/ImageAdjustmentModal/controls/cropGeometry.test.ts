import { describe, expect, it } from "vitest"

import {
  CORNER_HANDLES,
  EDGE_HANDLES,
  MIN_CROP_SIZE,
  clampRectToBounds,
  clampUnit,
  clientDeltaToNormalized,
  defaultCropRect,
  getContainedImageBounds,
  moveRect,
  resizeRectByHandle,
} from "./cropGeometry"

describe("cropGeometry", () => {
  describe("clampUnit", () => {
    it("clamps values below 0 to 0", () => {
      // Arrange / Act / Assert
      expect(clampUnit(-0.5)).toBe(0)
      expect(clampUnit(-100)).toBe(0)
    })

    it("clamps values above 1 to 1", () => {
      // Arrange / Act / Assert
      expect(clampUnit(1.5)).toBe(1)
      expect(clampUnit(100)).toBe(1)
    })

    it("passes through values in [0, 1]", () => {
      // Arrange / Act / Assert
      expect(clampUnit(0)).toBe(0)
      expect(clampUnit(0.5)).toBe(0.5)
      expect(clampUnit(1)).toBe(1)
    })

    it("falls back to 0.5 for NaN instead of propagating it", () => {
      // Regression test: a zero-size preview box produces a 0/0 division
      // upstream, and NaN survives Math.min/Math.max untouched.
      // Arrange / Act / Assert
      expect(clampUnit(NaN)).toBe(0.5)
      expect(clampUnit(0 / 0)).toBe(0.5)
    })
  })

  describe("clampRectToBounds", () => {
    it("enforces MIN_CROP_SIZE lower bound", () => {
      // Arrange
      const rect = { x: 0.5, y: 0.5, width: 0.01, height: 0.01 }

      // Act
      const clamped = clampRectToBounds(rect)

      // Assert
      expect(clamped.width).toBe(MIN_CROP_SIZE)
      expect(clamped.height).toBe(MIN_CROP_SIZE)
    })

    it("enforces upper bound of 1", () => {
      // Arrange
      const rect = { x: 0.5, y: 0.5, width: 1.5, height: 1.5 }

      // Act
      const clamped = clampRectToBounds(rect)

      // Assert
      expect(clamped.width).toBe(1)
      expect(clamped.height).toBe(1)
    })

    it("shifts x/y when rect would overflow instead of shrinking", () => {
      // Arrange
      const rect = { x: 0.8, y: 0.8, width: 0.3, height: 0.3 }

      // Act
      const clamped = clampRectToBounds(rect)

      // width and height should stay at 0.3 (not shrunk)
      // Assert
      expect(clamped.width).toBe(0.3)
      expect(clamped.height).toBe(0.3)
      // x and y should shift to fit within bounds (0.7 = 1 - 0.3)
      expect(clamped.x).toBe(0.7)
      expect(clamped.y).toBe(0.7)
    })

    it("clamps x/y to [0, 1-size] range", () => {
      // Arrange
      const rect = { x: -0.1, y: -0.1, width: 0.2, height: 0.2 }

      // Act
      const clamped = clampRectToBounds(rect)

      // Assert
      expect(clamped.x).toBe(0)
      expect(clamped.y).toBe(0)
    })

    it("returns normalized rect within unit square", () => {
      // Arrange
      const rect = { x: 0.25, y: 0.25, width: 0.5, height: 0.5 }

      // Act
      const clamped = clampRectToBounds(rect)

      // Assert
      expect(clamped).toEqual(rect)
    })
  })

  describe("moveRect", () => {
    it("translates rect by delta", () => {
      // Arrange
      const rect = { x: 0.2, y: 0.2, width: 0.3, height: 0.3 }

      // Act
      const moved = moveRect(rect, 0.1, 0.1)

      // Assert
      expect(moved.x).toBeCloseTo(0.3)
      expect(moved.y).toBeCloseTo(0.3)
      expect(moved.width).toBeCloseTo(0.3)
      expect(moved.height).toBeCloseTo(0.3)
    })

    it("clamps at left/top edge", () => {
      // Arrange
      const rect = { x: 0.1, y: 0.1, width: 0.3, height: 0.3 }

      // Act
      const moved = moveRect(rect, -0.2, -0.2)

      // Assert
      expect(moved.x).toBe(0)
      expect(moved.y).toBe(0)
    })

    it("clamps at right/bottom edge", () => {
      // Arrange
      const rect = { x: 0.6, y: 0.6, width: 0.3, height: 0.3 }

      // Act
      const moved = moveRect(rect, 0.2, 0.2)

      // Assert
      expect(moved.x).toBe(0.7)
      expect(moved.y).toBe(0.7)
      expect(moved.x + moved.width).toBe(1)
      expect(moved.y + moved.height).toBe(1)
    })

    it("preserves size while moving", () => {
      // Arrange
      const rect = { x: 0.2, y: 0.2, width: 0.5, height: 0.4 }

      // Act
      const moved = moveRect(rect, 0.1, -0.05)

      // Assert
      expect(moved.width).toBe(0.5)
      expect(moved.height).toBe(0.4)
    })
  })

  describe("resizeRectByHandle", () => {
    it("exposes 4 corner handles and 4 edge handles", () => {
      // Arrange / Act / Assert
      expect(CORNER_HANDLES).toEqual(
        expect.arrayContaining(["nw", "ne", "se", "sw"]),
      )
      expect(EDGE_HANDLES).toEqual(expect.arrayContaining(["n", "e", "s", "w"]))
    })

    it("se resizes both dimensions freely, anchored at top-left", () => {
      // Arrange
      const rect = { x: 0, y: 0, width: 0.2, height: 0.2 }

      // Act
      const resized = resizeRectByHandle(rect, "se", 0.7, 0.8, undefined)

      // Assert
      expect(resized.width).toBeCloseTo(0.7)
      expect(resized.height).toBeCloseTo(0.8)
      expect(resized.x).toBe(0)
      expect(resized.y).toBe(0)
    })

    it("nw resizes both dimensions, anchored at the opposite (bottom-right) corner", () => {
      // Arrange
      const rect = { x: 0.3, y: 0.3, width: 0.2, height: 0.2 }

      // Act
      const resized = resizeRectByHandle(rect, "nw", 0.1, 0.1, undefined)

      // bottom-right corner (0.5, 0.5) must stay fixed
      // Assert
      expect(resized.x + resized.width).toBeCloseTo(0.5)
      expect(resized.y + resized.height).toBeCloseTo(0.5)
      expect(resized.x).toBeCloseTo(0.1)
      expect(resized.y).toBeCloseTo(0.1)
    })

    it("e resizes width only, anchored at the left edge", () => {
      // Arrange
      const rect = { x: 0.2, y: 0.2, width: 0.2, height: 0.3 }

      // Act
      const resized = resizeRectByHandle(rect, "e", 0.7, 0.9, undefined)

      // Assert
      expect(resized.x).toBe(0.2)
      expect(resized.y).toBe(0.2)
      expect(resized.height).toBe(0.3)
      expect(resized.width).toBeCloseTo(0.5)
    })

    it("s resizes height only, anchored at the top edge", () => {
      // Arrange
      const rect = { x: 0.2, y: 0.2, width: 0.3, height: 0.2 }

      // Act
      const resized = resizeRectByHandle(rect, "s", 0.1, 0.6, undefined)

      // Assert
      expect(resized.x).toBe(0.2)
      expect(resized.y).toBe(0.2)
      expect(resized.width).toBe(0.3)
      expect(resized.height).toBeCloseTo(0.4)
    })

    it("derives size from the larger axis to preserve a locked ratio (se)", () => {
      // Arrange
      const rect = { x: 0, y: 0, width: 0.2, height: 0.2 }
      const ratio = { width: 2, height: 1 } // 2:1 ratio

      // Act
      const resized = resizeRectByHandle(rect, "se", 0.8, 0.6, ratio)

      // Vertical displacement (0.6, scaled by ratio to 1.2) dominates horizontal
      // (0.8) here, so it drives the size — clamped to the image's right edge.
      // Assert
      expect(resized.width).toBeCloseTo(1)
      expect(resized.height).toBeCloseTo(0.5)
      expect(resized.x).toBe(0)
      expect(resized.y).toBe(0)
    })

    it("scales both dimensions together when clamping to MIN_CROP_SIZE, preserving the ratio", () => {
      // Regression test: width/height used to be clamped to MIN_CROP_SIZE
      // independently, which could change the locked ratio for a very
      // elongated one near the image edge (little room left to grow into).
      // Arrange
      const rect = { x: 0.95, y: 0, width: 0.05, height: 0.05 }
      const ratio = { width: 10, height: 1 } // very wide 10:1 ratio

      // Act
      const resized = resizeRectByHandle(rect, "se", 1, 1, ratio)

      // Assert
      expect(resized.width / resized.height).toBeCloseTo(10)
    })

    it("resizes from vertical pointer movement alone, not just horizontal", () => {
      // Regression test: resizing used to derive size from horizontal
      // displacement only, so a drag that's mostly vertical did nothing.
      // Arrange
      const rect = { x: 0, y: 0, width: 0.2, height: 0.2 }
      const ratio = { width: 1, height: 2 } // 1:2 (tall) ratio

      // Pointer barely moves horizontally (0.21, just past the current edge)
      // but moves far vertically (0.8) — the resize must still grow to match.
      // Act
      const resized = resizeRectByHandle(rect, "se", 0.21, 0.8, ratio)

      // Assert
      expect(resized.height).toBeCloseTo(0.8)
      expect(resized.width).toBeCloseTo(0.4)
    })

    it("preserves a locked ratio for nw, anchored at the opposite corner", () => {
      // Arrange
      const rect = { x: 0.3, y: 0.3, width: 0.2, height: 0.2 }
      const ratio = { width: 2, height: 1 }

      // Act
      const resized = resizeRectByHandle(rect, "nw", 0.0, 0.0, ratio)

      // Assert
      expect(resized.width / resized.height).toBeCloseTo(2)
      expect(resized.x + resized.width).toBeCloseTo(0.5)
      expect(resized.y + resized.height).toBeCloseTo(0.5)
    })

    it("clamps the ratio-derived dimension when it would overflow the image bounds", () => {
      // Arrange
      const rect = { x: 0.1, y: 0.6, width: 0.2, height: 0.2 }
      const ratio = { width: 1, height: 1 } // square

      // Act
      const resized = resizeRectByHandle(rect, "se", 0.95, 0.95, ratio)

      // anchored at (0.1, 0.6); room to bottom is 1-0.6=0.4, so height caps at 0.4
      // Assert
      expect(resized.height).toBeLessThanOrEqual(0.4)
      expect(resized.width).toBeCloseTo(resized.height)
      expect(resized.x + resized.width).toBeLessThanOrEqual(1)
      expect(resized.y + resized.height).toBeLessThanOrEqual(1)
    })

    it("enforces MIN_CROP_SIZE", () => {
      // Arrange
      const rect = { x: 0.5, y: 0.5, width: 0.2, height: 0.2 }

      // Act
      const resized = resizeRectByHandle(rect, "se", 0.51, 0.51, undefined)

      // Assert
      expect(resized.width).toBeGreaterThanOrEqual(MIN_CROP_SIZE)
      expect(resized.height).toBeGreaterThanOrEqual(MIN_CROP_SIZE)
    })

    it("clamps pointer coordinates outside [0, 1]", () => {
      // Arrange
      const rect = { x: 0.3, y: 0.3, width: 0.2, height: 0.2 }

      // Act
      const resized = resizeRectByHandle(rect, "se", 2, 2, undefined)

      // Assert
      expect(resized.x + resized.width).toBeLessThanOrEqual(1)
      expect(resized.y + resized.height).toBeLessThanOrEqual(1)
    })

    it("compensates for a non-square source so the BAKED pixel ratio matches lockedRatio, not the normalized rect", () => {
      // 3:2 source locked to a 1:1 crop.
      // Arrange
      const rect = { x: 0, y: 0, width: 0.2, height: 0.2 }
      const ratio = { width: 1, height: 1 }
      const imageAspect = 3 / 2
      const resized = resizeRectByHandle(
        rect,
        "se",
        0.8,
        0.8,
        ratio,
        imageAspect,
      )

      // Act
      const bakedRatio = (resized.width / resized.height) * imageAspect

      // Assert
      expect(bakedRatio).toBeCloseTo(1)
      expect(resized.width / resized.height).toBeCloseTo(1 / imageAspect)
    })

    it("defaults imageAspect to 1 (prior square-only behavior unchanged)", () => {
      // Arrange
      const rect = { x: 0, y: 0, width: 0.2, height: 0.2 }
      const ratio = { width: 2, height: 1 }
      const withDefault = resizeRectByHandle(rect, "se", 0.8, 0.6, ratio)

      // Act
      const withExplicitOne = resizeRectByHandle(rect, "se", 0.8, 0.6, ratio, 1)

      // Assert
      expect(withDefault).toEqual(withExplicitOne)
    })
  })

  describe("defaultCropRect", () => {
    it("returns full image when no lockedRatio", () => {
      // Arrange / Act
      const rect = defaultCropRect(undefined)

      // Assert
      expect(rect).toEqual({ x: 0, y: 0, width: 1, height: 1 })
    })

    it("centers a wide ratio (2:1) filling width", () => {
      // Arrange
      const ratio = { width: 2, height: 1 }

      // Act
      const rect = defaultCropRect(ratio)

      // Assert
      expect(rect.width).toBe(1)
      expect(rect.height).toBeCloseTo(0.5)
      expect(rect.x).toBeCloseTo((1 - 1) / 2) // 0
      expect(rect.y).toBeCloseTo((1 - 0.5) / 2) // 0.25
    })

    it("centers a tall ratio (1:2) filling height", () => {
      // Arrange
      const ratio = { width: 1, height: 2 }

      // Act
      const rect = defaultCropRect(ratio)

      // Assert
      expect(rect.height).toBe(1)
      expect(rect.width).toBeCloseTo(0.5)
      expect(rect.y).toBeCloseTo((1 - 1) / 2) // 0
      expect(rect.x).toBeCloseTo((1 - 0.5) / 2) // 0.25
    })

    it("centers a square ratio", () => {
      // Arrange
      const ratio = { width: 1, height: 1 }

      // Act
      const rect = defaultCropRect(ratio)

      // Assert
      expect(rect.width).toBe(1)
      expect(rect.height).toBe(1)
      expect(rect.x).toBe(0)
      expect(rect.y).toBe(0)
    })

    it("centers a 16:9 ratio", () => {
      // Arrange
      const ratio = { width: 16, height: 9 }

      // Act
      const rect = defaultCropRect(ratio)

      // 16/9 = 1.778
      // Fills width=1, then height = 1 / 1.778 = 0.5625
      // Assert
      expect(rect.width).toBe(1)
      expect(rect.height).toBeCloseTo(9 / 16)
      expect(rect.x).toBeCloseTo(0)
      expect(rect.y).toBeCloseTo((1 - 9 / 16) / 2)
    })

    it("compensates for a non-square source so the BAKED pixel ratio matches lockedRatio", () => {
      // 3:2 source locked to a 1:1 crop.
      // Arrange
      const ratio = { width: 1, height: 1 }
      const imageAspect = 3 / 2
      const rect = defaultCropRect(ratio, imageAspect)

      // Act
      const bakedRatio = (rect.width / rect.height) * imageAspect

      // Assert
      expect(bakedRatio).toBeCloseTo(1)
      expect(rect.width / rect.height).toBeCloseTo(1 / imageAspect)
    })

    it("defaults imageAspect to 1 (prior square-only behavior unchanged)", () => {
      // Arrange
      const ratio = { width: 16, height: 9 }
      const withDefault = defaultCropRect(ratio)

      // Act
      const withExplicitOne = defaultCropRect(ratio, 1)

      // Assert
      expect(withDefault).toEqual(withExplicitOne)
    })
  })

  describe("clientDeltaToNormalized", () => {
    it("converts pixel delta to normalized delta", () => {
      // Arrange
      const boxRect = { width: 400, height: 300 }

      // Act
      const normalized = clientDeltaToNormalized(100, 150, boxRect)

      // Assert
      expect(normalized.dx).toBeCloseTo(0.25)
      expect(normalized.dy).toBeCloseTo(0.5)
    })

    it("guards against zero width", () => {
      // Arrange
      const boxRect = { width: 0, height: 300 }

      // Act
      const normalized = clientDeltaToNormalized(100, 150, boxRect)

      // Assert
      expect(normalized.dx).toBe(0)
      expect(normalized.dy).toBeCloseTo(0.5)
    })

    it("guards against zero height", () => {
      // Arrange
      const boxRect = { width: 400, height: 0 }

      // Act
      const normalized = clientDeltaToNormalized(100, 150, boxRect)

      // Assert
      expect(normalized.dx).toBeCloseTo(0.25)
      expect(normalized.dy).toBe(0)
    })

    it("handles negative deltas", () => {
      // Arrange
      const boxRect = { width: 400, height: 300 }

      // Act
      const normalized = clientDeltaToNormalized(-50, -75, boxRect)

      // Assert
      expect(normalized.dx).toBeCloseTo(-0.125)
      expect(normalized.dy).toBeCloseTo(-0.25)
    })

    it("handles zero delta", () => {
      // Arrange
      const boxRect = { width: 400, height: 300 }

      // Act
      const normalized = clientDeltaToNormalized(0, 0, boxRect)

      // Assert
      expect(normalized.dx).toBe(0)
      expect(normalized.dy).toBe(0)
    })
  })

  describe("getContainedImageBounds", () => {
    it("fills the box exactly when aspect ratios match", () => {
      // Arrange / Act
      const bounds = getContainedImageBounds({ width: 400, height: 300 }, 4 / 3)

      // Assert
      expect(bounds).toEqual({ x: 0, y: 0, width: 1, height: 1 })
    })

    it("pillarboxes (blank left/right) when the image is narrower than the box", () => {
      // 2:1 box, 1:2 image.
      // Arrange / Act
      const bounds = getContainedImageBounds({ width: 400, height: 200 }, 0.5)

      // Assert
      expect(bounds.y).toBe(0)
      expect(bounds.height).toBe(1)
      expect(bounds.width).toBeCloseTo(0.25)
      expect(bounds.x).toBeCloseTo(0.375)
    })

    it("letterboxes (blank top/bottom) when the image is wider than the box", () => {
      // Square box, 4:1 image.
      // Arrange / Act
      const bounds = getContainedImageBounds({ width: 300, height: 300 }, 4)

      // Assert
      expect(bounds.x).toBe(0)
      expect(bounds.width).toBe(1)
      expect(bounds.height).toBeCloseTo(0.25)
      expect(bounds.y).toBeCloseTo(0.375)
    })

    it("falls back to the full box when dimensions are unknown", () => {
      // Arrange / Act / Assert
      expect(getContainedImageBounds({ width: 0, height: 0 }, 1)).toEqual({
        x: 0,
        y: 0,
        width: 1,
        height: 1,
      })
    })
  })
})
