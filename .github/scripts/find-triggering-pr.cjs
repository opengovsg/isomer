// Finds the PR that triggered a `workflow_run`, for workflows that write to it.
//
// GitHub doesn't say which PR that was: PRs can share a head, and
// workflow_run.pull_requests lists open PRs matching the head, not the
// triggering one. So the triggering run passes its PR number in an artifact.
//
// `claimedNumber` is untrusted, since a PR can modify the workflow that wrote
// it. It is only accepted if it is an open PR with the run's exact fork, branch
// and commit, which GitHub supplies, so it can't point at an unrelated PR.
//
// Returns the PR number, or "" to skip.
module.exports = async ({ github, context, core, claimedNumber }) => {
  const { head_sha, head_branch, head_repository } =
    context.payload.workflow_run
  if (!head_sha || !head_branch || !head_repository?.owner?.login) {
    core.warning("Missing workflow_run head metadata; skipping.")
    return ""
  }

  const head = `${head_repository.owner.login}:${head_branch}`
  const { data: pulls } = await github.rest.pulls.list({
    ...context.repo,
    state: "open",
    head,
  })
  const pull = pulls.find(
    ({ number, head }) =>
      String(number) === claimedNumber?.trim() && head.sha === head_sha,
  )
  if (!pull) {
    core.warning(
      `The triggering PR is not an open PR for ${head}@${head_sha}; skipping.`,
    )
    return ""
  }

  return String(pull.number)
}
