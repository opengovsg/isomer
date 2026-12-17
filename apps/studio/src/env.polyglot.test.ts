import { afterEach, beforeEach, expect, it, vi } from "vitest"

beforeEach(() => {
  vi.resetModules()
  vi.stubEnv("SKIP_ENV_VALIDATION", undefined)
  vi.stubEnv("NEXT_PUBLIC_APP_ENV", "uat")
})
afterEach(() => vi.unstubAllEnvs())

it.each([
  { input: undefined, expected: undefined },
  { input: "", expected: undefined },
  { input: "https://polyglot.example", expected: "https://polyglot.example" },
])("parses the optional Polyglot URL ($input)", async ({ input, expected }) => {
  // Arrange / Act / Assert
  vi.stubEnv("POLYGLOT_STUDIO_URL", input)
  expect((await import("./env.mjs")).env.POLYGLOT_STUDIO_URL).toBe(expected)
})

it("rejects an insecure Polyglot URL", async () => {
  // Arrange / Act / Assert
  vi.stubEnv("POLYGLOT_STUDIO_URL", "http://polyglot.example")
  await expect(import("./env.mjs")).rejects.toThrow(
    "Invalid environment variables",
  )
})
