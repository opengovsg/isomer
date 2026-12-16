// What the publishing tests cover
//
// tests/seed.ts writes a site the way Studio would. Each layout (homepage,
// content, article, index) holds the blocks Studio's picker offers there,
// inserted as Studio inserts them (DEFAULT_BLOCKS, *_ALLOWED_BLOCKS,
// PAGE_BLOB). One page holds the blocks no picker offers, and one block holds
// every rich-text element.
//
// publishing.test.ts runs the publishing script on that site and checks:
// - every page file passes the validator Studio runs before saving
// - navbar, footer and site config pass their component schemas
// - the seed uses every block, rich-text element and layout the components
//   schema defines. A new component fails here until Studio has a
//   DEFAULT_BLOCKS entry for it or UNSEEDED_BLOCKS says why it can't be seeded.
//
// This file builds the template from that output and opens it in Chromium,
// with requests to other hosts blocked. It checks:
// - every page returns 200 and logs no client errors
// - every internal page link points at a built page
// - the navbar link reaches its folder page
// - a content page renders its heading and image
// - the homepage collection block and the index page's children pages block
//   show data from the sitemap
//
// Not covered:
// - the Studio editor. These tests start from database rows. Studio's
//   page/blocks block-matrix e2e tests cover editing and preview.
// - how Studio stores rows (versions, publishedVersionId, folder meta). This
//   package doesn't type-check yet, so a DB schema change won't fail here.
// - real content. Blocks render with Studio's placeholder text.
// - production-only steps: search index, S3 assets, CloudFront redirects and 404s
// - blocks and layouts that fetch live data (dynamiccomponentlist, database)
// - mobile layouts and accessibility

import type { AddressInfo } from "node:net"
import type { Browser } from "playwright"
import { spawnSync } from "node:child_process"
import {
  cpSync,
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
} from "node:fs"
import { createServer, type Server } from "node:http"
import { tmpdir } from "node:os"
import { dirname, extname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { chromium } from "playwright"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { db, seedPublishingSite, TEST_DATABASE_URL } from "../seed"

const __dirname = dirname(fileURLToPath(import.meta.url))
const PACKAGE_DIR = join(__dirname, "..", "..")
const TSX_BIN = join(PACKAGE_DIR, "node_modules", ".bin", "tsx")

// publisher.sh moves the script output into the template before building, so
// the template's committed placeholder fixtures are swapped for the real
// output here and restored afterwards
const TEMPLATE_DIR = join(
  PACKAGE_DIR,
  "..",
  "..",
  "..",
  "..",
  "apps",
  "template",
)
const NEXT_BIN = join(TEMPLATE_DIR, "node_modules", ".bin", "next")
const OUT_DIR = join(TEMPLATE_DIR, "out")
const SWAPPED_PATHS = ["schema", "data", "sitemap.json"]

// Every published page in the seed, as the URL a visitor requests
const PAGE_URLS = [
  "/",
  "/about/",
  "/about/our-team/",
  "/dangling/",
  "/dangling/lonely-page/",
  "/news/",
  "/news/zebra-article/",
  "/search/",
  "/blocks/",
  "/more-blocks/",
]

// Logged by design when a request fails: missing seed images 404, and the
// dynamic data banner catches its blocked fetch and shows its fallback
const EXPECTED_CONSOLE_ERRORS = [
  "Failed to load resource",
  "Error fetching data:",
]

// Content types the browser enforces: CSS is ignored without text/css
const CONTENT_TYPES: Record<string, string> = {
  ".html": "text/html",
  ".css": "text/css",
  ".js": "text/javascript",
  ".json": "application/json",
  ".svg": "image/svg+xml",
}

let outputDir: string
let backupDir: string | undefined
let restored = false
let server: Server | undefined
let browser: Browser | undefined
let baseUrl: string

// Resolves a request path the way the static host does: directories serve
// their index.html (the template builds with trailingSlash)
const resolveBuiltFile = (urlPath: string) => {
  const candidate = join(OUT_DIR, decodeURIComponent(urlPath))
  const file =
    existsSync(candidate) && statSync(candidate).isDirectory()
      ? join(candidate, "index.html")
      : candidate
  return existsSync(file) ? file : undefined
}

const openPage = async (url: string) => {
  const page = await browser!.newPage()
  // Third-party embeds (maps, video, FormSG) must not decide the result
  await page.route(
    (url) => !url.href.startsWith(baseUrl),
    (route) => route.abort(),
  )
  const clientErrors: string[] = []
  page.on("pageerror", (error) => clientErrors.push(error.message))
  page.on("console", (message) => {
    const text = message.text()
    if (
      message.type() === "error" &&
      !EXPECTED_CONSOLE_ERRORS.some((prefix) => text.startsWith(prefix))
    ) {
      clientErrors.push(text)
    }
  })
  const response = await page.goto(`${baseUrl}${url}`, {
    waitUntil: "networkidle",
  })
  return { page, response, clientErrors }
}

// Idempotent so it can run both on beforeAll failure and in afterAll.
// If the process is killed mid-build, `git checkout apps/template` restores
// the fixtures manually.
const restoreTemplate = () => {
  if (restored || !backupDir) return
  for (const swappedPath of SWAPPED_PATHS) {
    rmSync(join(TEMPLATE_DIR, swappedPath), { recursive: true, force: true })
    cpSync(join(backupDir, swappedPath), join(TEMPLATE_DIR, swappedPath), {
      recursive: true,
    })
  }
  rmSync(join(TEMPLATE_DIR, "public", "sitemap.json"), { force: true })
  rmSync(OUT_DIR, { recursive: true, force: true })
  restored = true
}

beforeAll(async () => {
  // Arrange: the same rich site the publishing suite asserts on
  const { siteId } = await seedPublishingSite()

  outputDir = mkdtempSync(join(tmpdir(), "publishing-full-build-"))
  const publishResult = spawnSync(TSX_BIN, ["index.ts"], {
    cwd: PACKAGE_DIR,
    encoding: "utf-8",
    timeout: 120_000,
    env: {
      ...process.env,
      // dd-trace (loaded via NODE_OPTIONS in CI) breaks spawned subprocesses
      NODE_OPTIONS: "",
      SITE_ID: String(siteId),
      DATABASE_URL: TEST_DATABASE_URL,
      OUTPUT_DIR: outputDir,
    },
  })
  if (publishResult.error || publishResult.status !== 0) {
    throw new Error(
      `publishing script exited with ${publishResult.status} (${publishResult.error}):\n${publishResult.stdout}\n${publishResult.stderr}`,
    )
  }

  try {
    // Act: replay publisher.sh's pre-build steps, then build the template
    //
    // Phase 1: complete all backups before touching the template. backupDir is
    // only assigned once all copies succeed so restoreTemplate is never called
    // with a partial backup (which would crash on a missing path).
    const tmpBackupDir = mkdtempSync(join(tmpdir(), "template-fixtures-"))
    for (const swappedPath of SWAPPED_PATHS) {
      cpSync(join(TEMPLATE_DIR, swappedPath), join(tmpBackupDir, swappedPath), {
        recursive: true,
      })
    }
    backupDir = tmpBackupDir
    // Phase 2: replace template fixtures with publishing script output
    for (const swappedPath of SWAPPED_PATHS) {
      rmSync(join(TEMPLATE_DIR, swappedPath), { recursive: true, force: true })
      cpSync(join(outputDir, swappedPath), join(TEMPLATE_DIR, swappedPath), {
        recursive: true,
      })
    }
    cpSync(
      join(outputDir, "sitemap.json"),
      join(TEMPLATE_DIR, "public", "sitemap.json"),
    )
    const indexJsonPath = join(TEMPLATE_DIR, "schema", "_index.json")
    if (!existsSync(indexJsonPath)) {
      throw new Error(
        "Publishing script did not produce schema/_index.json; check the root page seed",
      )
    }
    cpSync(indexJsonPath, join(TEMPLATE_DIR, "schema", "not-found.json"))
    rmSync(OUT_DIR, { recursive: true, force: true })

    const buildResult = spawnSync(NEXT_BIN, ["build", "--webpack"], {
      cwd: TEMPLATE_DIR,
      encoding: "utf-8",
      timeout: 600_000,
      env: {
        ...process.env,
        NODE_OPTIONS: "",
      },
    })
    if (buildResult.error || buildResult.status !== 0) {
      throw new Error(
        `template build exited with ${buildResult.status} (${buildResult.error}):\n${buildResult.stdout}\n${buildResult.stderr}`,
      )
    }
  } catch (error) {
    restoreTemplate()
    throw error
  }
})

// Serve the export the way the static host does, then open it in a browser
beforeAll(async () => {
  server = createServer((request, response) => {
    const { pathname } = new URL(request.url ?? "/", "http://localhost")
    const file = resolveBuiltFile(pathname)
    response.writeHead(file ? 200 : 404, {
      "Content-Type": CONTENT_TYPES[extname(file ?? ".html")] ?? "",
    })
    response.end(readFileSync(file ?? join(OUT_DIR, "404.html")))
  })
  await new Promise<void>((resolve) => server!.listen(0, resolve))
  baseUrl = `http://localhost:${(server.address() as AddressInfo).port}`
  browser = await chromium.launch()
})

afterAll(async () => {
  await browser?.close()
  server?.close()
  restoreTemplate()
  await db.destroy()
  if (outputDir) {
    rmSync(outputDir, { recursive: true, force: true })
  }
  if (backupDir) {
    rmSync(backupDir, { recursive: true, force: true })
  }
})

describe("full template build", () => {
  it("renders every published page to static HTML", () => {
    // Arrange / Act / Assert
    for (const url of PAGE_URLS) {
      expect(existsSync(join(OUT_DIR, url, "index.html")), url).toBe(true)
    }
  })

  it("does not render pages for collection links or drafts", () => {
    // Arrange / Act / Assert
    expect(existsSync(join(OUT_DIR, "news", "alpha-link"))).toBe(false)
    expect(existsSync(join(OUT_DIR, "news", "alpha-link.html"))).toBe(false)
    expect(existsSync(join(OUT_DIR, "draft-page"))).toBe(false)
  })

  it("renders the seeded site name into the homepage", () => {
    // Arrange / Act
    const homepage = readFileSync(join(OUT_DIR, "index.html"), "utf-8")

    // Assert
    expect(homepage).toContain("E2E Test Site")
  })

  it("emits the 404 page and crawler files", () => {
    // Arrange / Act / Assert
    expect(existsSync(join(OUT_DIR, "404.html"))).toBe(true)
    expect(existsSync(join(OUT_DIR, "sitemap.xml"))).toBe(true)
    expect(existsSync(join(OUT_DIR, "robots.txt"))).toBe(true)
  })

  // Assets (favicon, images) come from the site's S3 bucket, not the build,
  // so only extensionless page links are checked
  it("links only to pages that exist in the build", () => {
    // Arrange
    // Root-relative href attributes, minus any query or fragment
    const PAGE_HREF = /href="(\/[^"#?]*)/g
    const htmlFiles = readdirSync(OUT_DIR, {
      recursive: true,
      encoding: "utf-8",
    }).filter((file) => file.endsWith(".html"))

    // Act
    const brokenLinks = htmlFiles.flatMap((file) =>
      [...readFileSync(join(OUT_DIR, file), "utf-8").matchAll(PAGE_HREF)]
        .map(([, href]) => href!)
        .filter((href) => !extname(href) && !resolveBuiltFile(href))
        .map((href) => `${file} -> ${href}`),
    )

    // Assert
    expect(brokenLinks).toEqual([])
  })
})

describe("generated public site in a browser", () => {
  // One test per page so a failure names the page
  for (const url of PAGE_URLS) {
    it(`loads ${url} without client-side errors`, async () => {
      // Arrange / Act
      const { response, clientErrors } = await openPage(url)

      // Assert
      expect(response?.status()).toBe(200)
      expect(clientErrors).toEqual([])
    })
  }

  it("takes a visitor from the homepage navbar to the folder page", async () => {
    // Arrange
    const { page } = await openPage("/")

    // Act
    await page
      .getByRole("banner")
      .getByRole("link", { name: "Who we are" })
      .click()
    await page.waitForURL(`${baseUrl}/about/`)

    // Assert
    expect(
      await page.getByRole("heading", { level: 1, name: "Who we are" }).count(),
    ).toBe(1)
  })

  it("renders the seeded blocks on a content page", async () => {
    // Arrange / Act
    const { page } = await openPage("/about/our-team/")

    // Assert
    expect(
      await page.getByRole("heading", { level: 1, name: "Our team" }).count(),
    ).toBe(1)
    expect(await page.getByRole("img", { name: "The team" }).count()).toBe(1)
  })

  it("lists the referenced collection's articles in the homepage collection block", async () => {
    // Arrange / Act
    const { page } = await openPage("/")

    // Assert
    expect(
      await page.getByRole("link", { name: /Zebra article/ }).count(),
    ).toBeGreaterThan(0)
  })

  it("shows each child page's summary in a folder index page's children pages block", async () => {
    // Arrange / Act
    const { page } = await openPage("/about/")

    // Assert: the siderail also links the child, but only this block shows
    // its summary (from the sitemap, where array summaries are joined)
    expect(await page.getByText("Meet the team").count()).toBeGreaterThan(0)
  })
})
