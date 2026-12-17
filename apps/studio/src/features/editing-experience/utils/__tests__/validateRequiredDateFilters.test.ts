import { TAG_CATEGORY_TYPE } from "@opengovsg/isomer-components"

import type { CollectionTags } from "../../hooks/useCollectionTags/types"
import { validateRequiredDateFilters } from "../validateRequiredDateFilters"

const REQUIRED_DATE_FILTER_ID = "f47ac10b-58cc-4372-a567-0e02b2c3d479"
const OPTIONAL_DATE_FILTER_ID = "a58bd21c-69dd-5483-b678-1f13c3d4e580"
const OTHER_REQUIRED_DATE_FILTER_ID = "b69ce32d-7aee-6594-c789-2g24d4e5f691"

const requiredDateFilter: CollectionTags[number] = {
  id: REQUIRED_DATE_FILTER_ID,
  label: "Event Date",
  type: TAG_CATEGORY_TYPE.Date,
  isRequired: true,
  statusLabels: {
    ENDED: "Event ended",
    ONGOING: "Ongoing",
    UPCOMING: "Upcoming",
  },
}

const optionalDateFilter: CollectionTags[number] = {
  ...requiredDateFilter,
  id: OPTIONAL_DATE_FILTER_ID,
  label: "Registration Deadline",
  isRequired: false,
}

const otherRequiredDateFilter: CollectionTags[number] = {
  ...requiredDateFilter,
  id: OTHER_REQUIRED_DATE_FILTER_ID,
  label: "Booth Setup",
}

const requiredTextCategory: CollectionTags[number] = {
  id: "c70df43e-8bff-76a5-d89a-3h35e5f6g702",
  label: "Topic",
  isRequired: true,
  options: [{ id: "some-option-id", label: "Technology" }],
}

describe("validateRequiredDateFilters", () => {
  it("returns valid when there are no date filters", () => {
    // Arrange / Act
    const result = validateRequiredDateFilters([], undefined)

    // Assert
    expect(result.isValid).toBe(true)
    expect(result.unfilledRequiredDateFilters).toEqual([])
  })

  it("returns valid when no date filters are required", () => {
    // Arrange / Act
    const result = validateRequiredDateFilters([optionalDateFilter], undefined)

    // Assert
    expect(result.isValid).toBe(true)
    expect(result.unfilledRequiredDateFilters).toEqual([])
  })

  it("returns valid when a required date filter has a value", () => {
    // Arrange / Act
    const result = validateRequiredDateFilters(
      [requiredDateFilter],
      [{ id: REQUIRED_DATE_FILTER_ID, date: "2026-06-15" }],
    )

    // Assert
    expect(result.isValid).toBe(true)
    expect(result.unfilledRequiredDateFilters).toEqual([])
  })

  it("returns invalid when a required date filter has no value at all", () => {
    // Arrange / Act
    const result = validateRequiredDateFilters([requiredDateFilter], undefined)

    // Assert
    expect(result.isValid).toBe(false)
    expect(result.unfilledRequiredDateFilters).toEqual([requiredDateFilter])
  })

  it("returns invalid when the value exists but has no date filled in", () => {
    // Arrange / Act
    const result = validateRequiredDateFilters(
      [requiredDateFilter],
      [{ id: REQUIRED_DATE_FILTER_ID, date: "" }],
    )

    // Assert
    expect(result.isValid).toBe(false)
    expect(result.unfilledRequiredDateFilters).toEqual([requiredDateFilter])
  })

  it("ignores text-type tag categories entirely", () => {
    // Arrange / Act
    const result = validateRequiredDateFilters(
      [requiredTextCategory],
      undefined,
    )

    // Assert
    expect(result.isValid).toBe(true)
    expect(result.unfilledRequiredDateFilters).toEqual([])
  })

  it("returns only unfilled required date filters when multiple are configured", () => {
    // Arrange / Act
    const result = validateRequiredDateFilters(
      [requiredDateFilter, otherRequiredDateFilter, optionalDateFilter],
      [{ id: REQUIRED_DATE_FILTER_ID, date: "2026-06-15" }],
    )

    // Assert
    expect(result.isValid).toBe(false)
    expect(result.unfilledRequiredDateFilters).toEqual([
      otherRequiredDateFilter,
    ])
  })
})
