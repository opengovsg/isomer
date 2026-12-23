import { createRequire } from "module"
import { describe, expect, it, vi } from "vitest"

const findTriggeringPr = createRequire(import.meta.url)(
  "../../../.github/scripts/find-triggering-pr.cjs",
) as (args: object) => Promise<string>

const HEAD_SHA = "abc"
const MAIN_PR = { number: 1, head: { sha: HEAD_SHA } }
const STAGING_PR = { number: 2, head: { sha: HEAD_SHA } }

const resolve = (openPulls: object[], claimedNumber?: string) =>
  findTriggeringPr({
    github: {
      rest: { pulls: { list: () => Promise.resolve({ data: openPulls }) } },
    },
    context: {
      repo: { owner: "opengovsg", repo: "isomer" },
      payload: {
        workflow_run: {
          head_sha: HEAD_SHA,
          head_branch: "feature",
          head_repository: { owner: { login: "opengovsg" } },
        },
      },
    },
    core: { warning: vi.fn() },
    claimedNumber,
  })

describe("find-triggering-pr", () => {
  it("picks the triggering PR when two PRs share a head", async () => {
    expect(await resolve([MAIN_PR, STAGING_PR], "1\n")).toBe("1")
  })

  it("does not fall back to the other PR when the triggering one has closed", async () => {
    expect(await resolve([STAGING_PR], "1")).toBe("")
  })

  it("ignores a PR number that does not share the run's branch", async () => {
    expect(await resolve([MAIN_PR], "99")).toBe("")
  })

  it("skips when the PR has moved on to another commit", async () => {
    expect(await resolve([{ number: 1, head: { sha: "new" } }], "1")).toBe("")
  })

  it("skips when the run supplied no PR number", async () => {
    expect(await resolve([MAIN_PR], undefined)).toBe("")
  })
})
