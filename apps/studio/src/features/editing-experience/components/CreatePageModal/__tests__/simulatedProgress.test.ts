import { getSimulatedProgress } from "../simulatedProgress"

describe("getSimulatedProgress", () => {
  it("starts at 0, never goes backwards and never reaches 100", () => {
    const samples = Array.from({ length: 3_000 }, (_, i) =>
      getSimulatedProgress(i * 100),
    )

    expect(samples[0]).toBe(0)
    expect(samples).toEqual(samples.toSorted((a, b) => a - b))
    expect(Math.max(...samples)).toBeLessThanOrEqual(95)
  })
})
