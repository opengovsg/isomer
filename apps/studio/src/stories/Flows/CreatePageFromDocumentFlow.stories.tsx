import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { http, HttpResponse } from "msw"
import { expect, fn, userEvent, waitFor, within } from "storybook/test"
import { aiHandlers } from "tests/msw/handlers/ai"
import { assetHandler } from "tests/msw/handlers/asset"
import { meHandlers } from "tests/msw/handlers/me"
import { pageHandlers } from "tests/msw/handlers/page"
import { resourceHandlers } from "tests/msw/handlers/resource"
import { sitesHandlers } from "tests/msw/handlers/sites"
import SitePage from "~/pages/sites/[siteId]"
import { createPageFromDocumentGbParameters } from "~/stories/utils/growthbook"

const wordDocumentUrl = new URL(
  "../../features/document-import/__tests__/fixtures/garden-grant.docx",
  import.meta.url,
).href
const scannedPdfUrl = new URL(
  "../../features/document-import/__tests__/fixtures/no-text.pdf",
  import.meta.url,
).href

const COMMON_HANDLERS = [
  meHandlers.me(),
  pageHandlers.getRootPage.default(),
  pageHandlers.listWithoutRoot.default(),
  sitesHandlers.getConfig.default(),
  sitesHandlers.getTheme.default(),
  sitesHandlers.getFooter.default(),
  sitesHandlers.getNavbar.default(),
  sitesHandlers.getSiteName.default(),
  sitesHandlers.getLocalisedSitemap.default(),
  resourceHandlers.getChildrenOf.default(),
  resourceHandlers.getRolesFor.admin(),
  assetHandler.getPresignedPutUrl.default(),
  http.put("/storybook/upload", () => new HttpResponse(null, { status: 200 })),
]
const onGenerate = fn()

const meta: Meta<typeof SitePage> = {
  title: "Flows/Create Page From Document",
  component: SitePage,
  parameters: {
    getLayout: SitePage.getLayout,
    growthbook: [createPageFromDocumentGbParameters(["1"])],
    msw: {
      handlers: [
        ...COMMON_HANDLERS,
        aiHandlers.generatePageFromDocument.loading(),
      ],
    },
    nextjs: { router: { query: { siteId: "1" } } },
  },
}

export default meta
type Story = StoryObj<typeof meta>

const screenOf = ({ canvasElement }: { canvasElement: HTMLElement }) =>
  within(canvasElement.ownerDocument.body)

const uploadFile = async (
  { canvasElement }: { canvasElement: HTMLElement },
  file: File,
) => {
  const input =
    canvasElement.ownerDocument.querySelector<HTMLInputElement>(
      "input[type=file]",
    )
  if (!input) throw new Error("No upload field")
  await userEvent.upload(input, file, { applyAccept: false })
}

const load = async (url: string, name: string) =>
  new File([await (await fetch(url)).blob()], name)

export const ChooseLayout: Story = {
  play: async (context) => {
    const screen = screenOf(context)
    await userEvent.click(
      await screen.findByRole("button", { name: "Create new..." }),
    )
    await userEvent.click(
      await screen.findByRole("menuitem", { name: /page/i }),
    )
    await userEvent.click(
      await screen.findByRole("button", { name: /start from a document/i }),
    )

    await screen.findByText("Article layout")
    await expect(screen.queryByText("Database layout")).toBeNull()
  },
}

export const EnterDetails: Story = {
  play: async (context) => {
    const screen = screenOf(context)
    await ChooseLayout.play?.(context)
    await userEvent.click(await screen.findByRole("button", { name: /^next/i }))
    await userEvent.type(
      await screen.findByLabelText(/page title/i),
      "Community gardens",
    )
  },
}

export const DocumentMissing: Story = {
  play: async (context) => {
    const screen = screenOf(context)
    await EnterDetails.play?.(context)
    await userEvent.click(screen.getByRole("button", { name: "Create page" }))

    await screen.findByText("Upload a document to continue.")
  },
}

export const WrongFileType: Story = {
  play: async (context) => {
    const screen = screenOf(context)
    await EnterDetails.play?.(context)
    await uploadFile(context, new File(["x"], "old.doc"))

    await screen.findByText(/save it as .docx and try again/i)
  },
}

export const ScannedDocument: Story = {
  play: async (context) => {
    const screen = screenOf(context)
    await EnterDetails.play?.(context)
    await uploadFile(context, await load(scannedPdfUrl, "scan.pdf"))

    await screen.findByText(/couldn't find any selectable text/i)
  },
}

export const DocumentRead: Story = {
  play: async (context) => {
    const screen = screenOf(context)
    await EnterDetails.play?.(context)
    await uploadFile(context, await load(wordDocumentUrl, "garden-grant.docx"))

    await screen.findByText(/here's what we found/i)
    await expect(screen.getByLabelText(/page title/i)).toHaveValue(
      "Community gardens",
    )
  },
}

export const Building: Story = {
  parameters: { argos: { disabled: true } },
  play: async (context) => {
    const screen = screenOf(context)
    await DocumentRead.play?.(context)
    await userEvent.click(screen.getByRole("button", { name: "Create page" }))

    await screen.findByText("Building your page")
  },
}

export const CancelKeepsTheForm: Story = {
  play: async (context) => {
    const screen = screenOf(context)
    await Building.play?.(context)
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }))

    await expect(await screen.findByLabelText(/page title/i)).toHaveValue(
      "Community gardens",
    )
    await screen.findByText("garden-grant.docx")
  },
}

export const RateLimited: Story = {
  parameters: {
    msw: {
      handlers: [
        ...COMMON_HANDLERS,
        aiHandlers.generatePageFromDocument.rateLimited(),
      ],
    },
  },
  play: async (context) => {
    const screen = screenOf(context)
    await DocumentRead.play?.(context)
    await userEvent.click(screen.getByRole("button", { name: "Create page" }))

    await screen.findByText(/please try again in 300s/i)
    await screen.findByText("garden-grant.docx")
  },
}

export const Created: Story = {
  parameters: {
    argos: { disabled: true },
    msw: {
      handlers: [
        ...COMMON_HANDLERS,
        aiHandlers.generatePageFromDocument.default(),
        pageHandlers.createPage.default(),
      ],
    },
  },
  play: async (context) => {
    const screen = screenOf(context)
    await DocumentRead.play?.(context)
    await userEvent.click(screen.getByRole("button", { name: "Create page" }))

    await screen.findByRole("status", undefined, { timeout: 5_000 })
    await waitFor(
      () => expect(screen.getByRole("status")).toHaveTextContent(/ta-da/i),
      { timeout: 25_000 },
    )
    await expect(
      window.localStorage.getItem("document-page-review-1"),
    ).toContain("aiSummary")
  },
}

export const TakenUrlKeepsTheGeneratedPage: Story = {
  parameters: {
    msw: {
      handlers: [
        ...COMMON_HANDLERS,
        aiHandlers.generatePageFromDocument.default({ onCall: onGenerate }),
        pageHandlers.createPage.conflict(),
      ],
    },
  },
  play: async (context) => {
    onGenerate.mockClear()
    const screen = screenOf(context)
    await DocumentRead.play?.(context)

    for (let attempt = 0; attempt < 2; attempt++) {
      await userEvent.click(screen.getByRole("button", { name: "Create page" }))
      await screen.findByText("Building your page")
      await screen.findByText(/same permalink already exists/i, undefined, {
        timeout: 25_000,
      })
      await userEvent.type(screen.getByLabelText(/page url/i), "-2")
    }
    await expect(onGenerate).toHaveBeenCalledTimes(1)
  },
}
