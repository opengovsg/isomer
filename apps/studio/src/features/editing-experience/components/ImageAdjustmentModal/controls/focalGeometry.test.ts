import { describe, it, expect } from "vitest"

import {
  focalToWholeImagePoint,
  pointToCropRelativeFocal,
  pointToFocal,
} from "./focalGeometry"

describe("pointToFocal", () => {
  it("maps center of rect to {0.5, 0.5}", () => {
    // Arrange
    const rect = { left: 100, top: 100, width: 200, height: 200 }

    // Act
    const focal = pointToFocal(200, 200, rect)

    // Assert
    expect(focal).toEqual({ x: 0.5, y: 0.5 })
  })

  it("maps top-left corner to {0, 0}", () => {
    // Arrange
    const rect = { left: 100, top: 100, width: 200, height: 200 }

    // Act
    const focal = pointToFocal(100, 100, rect)

    // Assert
    expect(focal).toEqual({ x: 0, y: 0 })
  })

  it("maps bottom-right corner to {1, 1}", () => {
    // Arrange
    const rect = { left: 100, top: 100, width: 200, height: 200 }

    // Act
    const focal = pointToFocal(300, 300, rect)

    // Assert
    expect(focal).toEqual({ x: 1, y: 1 })
  })

  it("clamps coordinates beyond edges to [0, 1]", () => {
    // Arrange
    const rect = { left: 100, top: 100, width: 200, height: 200 }

    // Act
    const focal = pointToFocal(400, 400, rect)

    // Assert
    expect(focal).toEqual({ x: 1, y: 1 })
  })

  it("clamps negative coordinates to [0, 1]", () => {
    // Arrange
    const rect = { left: 100, top: 100, width: 200, height: 200 }

    // Act
    const focal = pointToFocal(-50, -50, rect)

    // Assert
    expect(focal).toEqual({ x: 0, y: 0 })
  })

  it("returns {0.5, 0.5} when width is 0", () => {
    // Arrange
    const rect = { left: 100, top: 100, width: 0, height: 200 }

    // Act
    const focal = pointToFocal(100, 200, rect)

    // Assert
    expect(focal).toEqual({ x: 0.5, y: 0.5 })
  })

  it("returns {0.5, 0.5} when height is 0", () => {
    // Arrange
    const rect = { left: 100, top: 100, width: 200, height: 0 }

    // Act
    const focal = pointToFocal(200, 100, rect)

    // Assert
    expect(focal).toEqual({ x: 0.5, y: 0.5 })
  })
})

describe("pointToCropRelativeFocal", () => {
  const crop = { x: 0.25, y: 0.1, width: 0.5, height: 0.4 }

  it("maps the crop's center to {0.5, 0.5}", () => {
    // Arrange / Act
    const result = pointToCropRelativeFocal({ x: 0.5, y: 0.3 }, crop)

    // Assert
    expect(result.x).toBeCloseTo(0.5)
    expect(result.y).toBeCloseTo(0.5)
  })

  it("maps the crop's top-left to {0, 0}", () => {
    // Arrange / Act / Assert
    expect(pointToCropRelativeFocal({ x: 0.25, y: 0.1 }, crop)).toEqual({
      x: 0,
      y: 0,
    })
  })

  it("maps the crop's bottom-right to {1, 1}", () => {
    // Arrange / Act / Assert
    expect(pointToCropRelativeFocal({ x: 0.75, y: 0.5 }, crop)).toEqual({
      x: 1,
      y: 1,
    })
  })

  it("clamps a whole-image point outside the crop to [0, 1]", () => {
    // Arrange / Act / Assert
    expect(pointToCropRelativeFocal({ x: 0, y: 0 }, crop)).toEqual({
      x: 0,
      y: 0,
    })
    expect(pointToCropRelativeFocal({ x: 1, y: 1 }, crop)).toEqual({
      x: 1,
      y: 1,
    })
  })

  it("returns {0.5, 0.5} for a zero-size crop", () => {
    // Arrange / Act
    const zeroCrop = { x: 0.5, y: 0.5, width: 0, height: 0 }

    // Assert
    expect(pointToCropRelativeFocal({ x: 0.5, y: 0.5 }, zeroCrop)).toEqual({
      x: 0.5,
      y: 0.5,
    })
  })
})

describe("focalToWholeImagePoint", () => {
  const crop = { x: 0.25, y: 0.1, width: 0.5, height: 0.4 }

  it("is the inverse of pointToCropRelativeFocal for a point inside the crop", () => {
    // Arrange
    const wholeImagePoint = { x: 0.6, y: 0.2 }

    // Act
    const focal = pointToCropRelativeFocal(wholeImagePoint, crop)

    // Assert
    expect(focalToWholeImagePoint(focal, crop)).toEqual(wholeImagePoint)
  })

  it("maps crop-relative {0.5, 0.5} back to the crop's center", () => {
    // Arrange / Act
    const result = focalToWholeImagePoint({ x: 0.5, y: 0.5 }, crop)

    // Assert
    expect(result.x).toBeCloseTo(0.5)
    expect(result.y).toBeCloseTo(0.3)
  })
})
