import { renderHook } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { usePostHogOptionalStep } from "../usePostHogOptionalStep"

const capture = vi.hoisted(() => vi.fn())
vi.mock("posthog-js", () => ({ default: { capture } }))

beforeEach(() => {
  capture.mockClear()
})

describe("usePostHogOptionalStep", () => {
  it("captures with skipped:true when the step is bypassed", () => {
    // Arrange / Act / Assert
    renderHook(() =>
      usePostHogOptionalStep({
        event: "my_step",
        isBypassed: true,
        properties: { site_id: 1 },
      }),
    )
    expect(capture).toHaveBeenCalledWith("my_step", {
      site_id: 1,
      skipped: true,
    })
  })

  it("captures without skipped when the step is taken", () => {
    // Arrange / Act / Assert
    renderHook(() =>
      usePostHogOptionalStep({
        event: "my_step",
        isBypassed: false,
        properties: { site_id: 1 },
      }),
    )
    expect(capture).toHaveBeenCalledWith("my_step", { site_id: 1 })
  })

  it("pins the site group when siteId is given", () => {
    // Arrange / Act / Assert
    renderHook(() =>
      usePostHogOptionalStep({
        event: "my_step",
        siteId: 1,
        isBypassed: true,
        properties: { redirect_count: 0 },
      }),
    )
    expect(capture).toHaveBeenCalledWith("my_step", {
      site_id: "1",
      $groups: { site: "1" },
      redirect_count: 0,
      skipped: true,
    })
  })

  it("waits until isReady before capturing", () => {
    // Arrange / Act / Assert
    const { rerender } = renderHook(
      ({ ready }) =>
        usePostHogOptionalStep({
          event: "my_step",
          isReady: ready,
          isBypassed: false,
        }),
      { initialProps: { ready: false } },
    )
    expect(capture).not.toHaveBeenCalled()

    rerender({ ready: true })
    expect(capture).toHaveBeenCalledTimes(1)
  })
})
