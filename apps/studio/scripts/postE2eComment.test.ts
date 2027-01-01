import { readFileSync } from "fs"
import { describe, expect, it, vi } from "vitest"

const WORKFLOW = "../../.github/workflows/post-pr-comment.yml"
const SCRIPT_KEY = "          script: |\n"
const RUN_ID = 5
const HEAD_SHA = "abc"
const MAIN_PR = { number: 1, base: { ref: "main" }, head: { sha: HEAD_SHA } }
const STAGING_PR = {
  number: 2,
  base: { ref: "staging" },
  head: { sha: HEAD_SHA },
}

// The script is inline in the workflow, so run it the way
// actions/github-script does: as an async function body.
const script = readFileSync(WORKFLOW, "utf8").split(SCRIPT_KEY)[1] ?? ""
const AsyncFunction = (async () => {
  await Promise.resolve()
}).constructor as new (
  ...args: string[]
) => (...args: unknown[]) => Promise<void>

async function commentedOn(openPulls: object[], artifactNames: string[]) {
  const listWorkflowRunArtifacts = vi.fn()
  const createComment = vi.fn()
  const github = {
    paginate: (endpoint: unknown) =>
      Promise.resolve(
        endpoint === listWorkflowRunArtifacts
          ? artifactNames.map((name, id) => ({ id, name }))
          : [],
      ),
    rest: {
      actions: { listWorkflowRunArtifacts },
      pulls: { list: () => Promise.resolve({ data: openPulls }) },
      issues: { createComment },
    },
  }
  const context = {
    repo: { owner: "opengovsg", repo: "isomer" },
    payload: {
      workflow_run: {
        id: RUN_ID,
        html_url: "https://github.com/run",
        head_sha: HEAD_SHA,
        head_branch: "feature",
        head_repository: { owner: { login: "opengovsg" } },
      },
    },
  }
  const core = { info: vi.fn(), warning: vi.fn() }
  await new AsyncFunction("github", "context", "core", script)(
    github,
    context,
    core,
  )
  return createComment.mock.calls.map(
    ([args]) => (args as { issue_number: number }).issue_number,
  )
}

const artifact = (prNumber: number) =>
  `e2e-test-results-${RUN_ID}-${prNumber}-site`

describe("post-e2e-comment", () => {
  it("comments on the PR that triggered the run when two PRs share a head", async () => {
    expect(await commentedOn([MAIN_PR, STAGING_PR], [artifact(1)])).toEqual([1])
  })

  it("does not fall back to the other PR when the triggering one has closed", async () => {
    expect(await commentedOn([STAGING_PR], [artifact(1)])).toEqual([])
  })

  it("ignores a PR number that does not share the run's head", async () => {
    expect(await commentedOn([MAIN_PR], [artifact(99)])).toEqual([])
  })

  it("skips when the artifacts claim more than one PR", async () => {
    expect(
      await commentedOn([MAIN_PR, STAGING_PR], [artifact(1), artifact(2)]),
    ).toEqual([])
  })

  it("does nothing when no videos were kept", async () => {
    expect(await commentedOn([MAIN_PR], [])).toEqual([])
  })
})
