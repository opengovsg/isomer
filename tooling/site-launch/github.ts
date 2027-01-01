import { Octokit } from "@octokit/rest"

import { env } from "./env"

const octokit = new Octokit({
  auth: env.GITHUB_TOKEN,
})

const owner = "isomerpages"

export const commitAndCreatePR = async (domain: string, rawContent: string) => {
  const repo = "isomer-indirection"
  const filename = domain.replace(/^www\./, "")
  const filePath = `dns/${filename}.ts`
  const commitMessage = `[AUTOMATED]: Site launch for ${domain}`
  const prTitle = `[AUTOMATED]: Site launch for ${domain}`
  const content = Buffer.from(rawContent).toString("base64")

  try {
    // Step 1: Create or update file content
    await octokit.rest.repos.createOrUpdateFileContents({
      owner,
      repo,
      path: filePath,
      message: commitMessage,
      content,
      branch: "staging",
    })

    // Step 2: Create pull request
    const { data: pullRequest } = await octokit.rest.pulls.create({
      owner,
      repo,
      title: prTitle,
      head: "staging",
      base: "main",
    })

    console.log(
      `Pull request created: ${pullRequest.html_url}, ask another @isoengineer to approve it`,
    )
    return pullRequest
  } catch (error) {
    console.error("Error:", error)
  }
}
