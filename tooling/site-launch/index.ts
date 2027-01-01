import { confirm, input } from "@inquirer/prompts"

import { createSearchSgClientForStudio } from "./create-searchsg-client"
import { env } from "./env"
import { createIndirection } from "./indirection"
import { requestAcmViaClient } from "./request-acm"
import { createSearchPageForSite, updateCodebuildId } from "./site"

const profile = env.AWS_PROFILE

const launch = async () => {
  await confirm({
    message: `Please ensure that this is your $AWS_PROFILE: \`${profile}\` and you have executed \`aws sso login\``,
  })

  if (!profile) throw new Error("No AWS_PROFILE found in environment variables")

  const domain = await input({
    message: "Enter the domain (FQDN) of the site (eg: www.isomer.gov.sg):",
  })
  const needsAcm = await confirm({
    message: `Do you need to generate the first window record for this domain?`,
  })

  if (needsAcm) await requestAcmViaClient(domain)

  const long = await input({
    message: "Enter the long name of the site (eg: Open Government Products):",
  })
  const codebuildId = await input({
    message: "Enter the code-build name of the site (eg: ogp-corp)",
  })

  const rawSiteId = await input({
    message: "Enter the `siteId` of the site:",
  })

  const siteId = Number(rawSiteId)
  await createSearchSgClientForStudio({ siteId, domain, name: long })
  await updateCodebuildId(siteId, codebuildId)
  await createSearchPageForSite(siteId)

  const hasInfra = await confirm({
    message: `Have you spun up the cloudfront site?`,
  })

  if (hasInfra) {
    await createIndirection(domain, codebuildId)
  } else {
    // tell the user to re-up and pause here?
  }
  // TODO: await startCodeBuild(codebuildId)
  // TODO: add admins
  // await addUsersToSite({ siteId, users })
}

await launch()
