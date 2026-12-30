import fs from "fs"

import { withDbClient } from "../../utils/db"
import { csvLine, getArg } from "./shared"

// Usage: GITHUB_TOKEN=$(gh auth token) pnpm exec tsx \
//          isomer-admin/apps/schema-tightening/map-repos.ts \
//          --streamline <site details export.csv> [--sites sites.json]
//          [--out site-repos.csv]
// Maps each Studio site to its Isomer Classic repo under isomerpages, so the
// image migration can look for old images in its history. Review the output
// before using it, especially rows not from Streamline.

const ORG = "isomerpages"
const GITHUB_API = "https://api.github.com"
const PER_PAGE = 100

interface StudioSite {
  id: number
  name: string
  url: string | null
}

interface Repo {
  name: string
  homepage: string | null
}

type Method = "streamline" | "homepage" | "config" | "name" | "none"

const getHost = (url: string | null | undefined) => {
  if (!url) {
    return undefined
  }
  try {
    return new URL(url.includes("://") ? url : `https://${url}`).hostname
      .toLowerCase()
      .replace(/^www\./, "")
  } catch {
    return undefined
  }
}

const github = async <T>(path: string): Promise<T | undefined> => {
  const response = await fetch(`${GITHUB_API}${path}`, {
    headers: {
      Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
      Accept: "application/vnd.github+json",
    },
  })
  if (response.status === 404) {
    return undefined
  }
  if (!response.ok) {
    throw new Error(`GitHub ${path} answered ${response.status}`)
  }
  return (await response.json()) as T
}

const listRepos = async () => {
  const repos: Repo[] = []
  for (let page = 1; ; page++) {
    const batch =
      (await github<Repo[]>(
        `/orgs/${ORG}/repos?per_page=${PER_PAGE}&page=${page}`,
      )) ?? []
    repos.push(...batch)
    if (batch.length < PER_PAGE) {
      return repos
    }
  }
}

// Classic sites name their domain as `url:` in _config.yml.
const getConfigHost = async (repo: string) => {
  const file = await github<{ content: string }>(
    `/repos/${ORG}/${repo}/contents/_config.yml`,
  )
  if (!file) {
    return undefined
  }
  const config = Buffer.from(file.content, "base64").toString("utf8")
  return getHost(/^url:\s*["']?([^"'\s]+)/m.exec(config)?.[1])
}

// A domain claimed by several repos is left for a person to choose.
const pickOne = (candidates: string[]): [string | undefined, string] =>
  candidates.length === 1
    ? [candidates[0], ""]
    : [undefined, `choose one of: ${candidates.join(" ")}`]

const loadStudioSites = async (file?: string): Promise<StudioSite[]> => {
  if (file) {
    return JSON.parse(fs.readFileSync(file, "utf8")) as StudioSite[]
  }
  return withDbClient(async (client) => {
    const { rows } = await client.query<StudioSite>(
      `SELECT id, name, config->>'url' AS url FROM "Site" ORDER BY id`,
    )
    return rows
  })
}

// Streamline's export: siteID is Studio's site id.
const loadStreamline = (file: string) => {
  const [header = "", ...lines] = fs
    .readFileSync(file, "utf8")
    .replace(/^﻿/, "")
    .split(/\r?\n/)
    .filter(Boolean)
  const columns = header.split(",")
  const rows = new Map<number, Record<string, string>>()
  for (const line of lines) {
    // No field holds a comma; a few are quoted.
    const values = line.split(",").map((v) => v.replace(/^"|"$/g, "").trim())
    const row = Object.fromEntries(columns.map((c, i) => [c, values[i] ?? ""]))
    rows.set(Number(row.siteID), row)
  }
  return rows
}

const main = async () => {
  if (!process.env.GITHUB_TOKEN) {
    throw new Error("Set GITHUB_TOKEN, e.g. GITHUB_TOKEN=$(gh auth token)")
  }
  const streamlinePath = getArg("streamline")
  if (!streamlinePath) {
    throw new Error("Pass --streamline <site details export.csv>")
  }

  const sites = await loadStudioSites(getArg("sites"))
  const streamline = loadStreamline(streamlinePath)
  const repos = await listRepos()
  const repoNames = new Set(repos.map((repo) => repo.name))
  // Several repos can claim a domain (tooling repos list isomer.gov.sg), so
  // keep every candidate.
  const reposByHomepage = new Map<string, string[]>()
  for (const repo of repos) {
    const host = getHost(repo.homepage)
    if (host) {
      reposByHomepage.set(host, [
        ...(reposByHomepage.get(host) ?? []),
        repo.name,
      ])
    }
  }

  // Only for sites left unmatched: a _config.yml read per repo is slow.
  let reposByConfig: Map<string, string[]> | undefined
  const getReposByConfig = async () => {
    if (!reposByConfig) {
      reposByConfig = new Map()
      for (const repo of repos.filter((r) => !getHost(r.homepage))) {
        const host = await getConfigHost(repo.name)
        if (host) {
          reposByConfig.set(host, [
            ...(reposByConfig.get(host) ?? []),
            repo.name,
          ])
        }
      }
    }
    return reposByConfig
  }

  const outPath = getArg("out") ?? "site-repos.csv"
  const out = fs.createWriteStream(outPath)
  out.write(
    `${csvLine(["siteId", "siteName", "studioDomain", "repo", "oldDomain", "method", "note"])}\n`,
  )
  const counts: Record<string, number> = {}

  for (const site of sites) {
    const host = getHost(site.url)
    let repo: string | undefined
    let method: Method = "none"
    let oldDomain = host ?? ""
    let note = ""

    const row = streamline.get(site.id)
    if (row?.repoName) {
      repo = row.repoName
      method = "streamline"
      oldDomain = getHost(row.isomerDomain) ?? oldDomain
      if (row.isValid !== "true") {
        note = `Streamline isValid=${row.isValid || "blank"}`
      }
    } else if (host && reposByHomepage.has(host)) {
      ;[repo, note] = pickOne(reposByHomepage.get(host)!)
      method = "homepage"
    } else if (host && (await getReposByConfig()).has(host)) {
      ;[repo, note] = pickOne((await getReposByConfig()).get(host)!)
      method = "config"
    } else if (repoNames.has(site.name)) {
      repo = site.name
      method = "name"
      note = "guessed from the site name"
    }

    if (repo && !repoNames.has(repo)) {
      note = [note, "repo not found in isomerpages"].filter(Boolean).join("; ")
    }

    counts[method] = (counts[method] ?? 0) + 1
    out.write(
      `${csvLine([site.id, site.name, host ?? "", repo ?? "", oldDomain, method, note])}\n`,
    )
  }

  out.end()
  console.table(counts)
  console.log(`Mapping written to ${outPath}`)
}

void main()
