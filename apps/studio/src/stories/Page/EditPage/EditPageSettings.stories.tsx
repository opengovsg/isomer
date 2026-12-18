import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { TRPCError } from "@trpc/server"
import mockdate from "mockdate"
import { delay, http, HttpResponse } from "msw"
import { expect, userEvent, waitFor, within } from "storybook/test"
import { assetHandler } from "tests/msw/handlers/asset"
import { meHandlers } from "tests/msw/handlers/me"
import { pageHandlers } from "tests/msw/handlers/page"
import { resourceHandlers } from "tests/msw/handlers/resource"
import PageSettings from "~/pages/sites/[siteId]/pages/[pageId]/settings"
import { createBannerGbParameters } from "~/stories/utils/growthbook"
import { ASSETS_BASE_URL } from "~/utils/generateAssetUrl"

const uploadHandler = {
  default: () =>
    http.put("/storybook/upload", async () => {
      await delay()
      return HttpResponse.json()
    }),
}

const imageHandler = {
  default: (delayMs?: number | "infinite") =>
    http.get(`${ASSETS_BASE_URL}/MOCK_STORYBOOK_ASSET`, async () => {
      await delay(delayMs)
      return fetch(
        "https://i.natgeofe.com/n/548467d8-c5f1-4551-9f58-6817a8d2c45e/NationalGeographic_2572187_3x2.jpg",
      )
    }),
  // no external fetch, so the upload's CDN poll resolves on its first try
  blank: () =>
    http.get(
      `${ASSETS_BASE_URL}/MOCK_STORYBOOK_ASSET`,
      () =>
        new HttpResponse(new Blob(), {
          headers: { "Content-Type": "image/png" },
        }),
    ),
}

const COMMON_HANDLERS = [
  meHandlers.me(),
  resourceHandlers.getMetadataById.content(),
  resourceHandlers.getRolesFor.admin(),
  pageHandlers.readPageAndBlob.content(),
  pageHandlers.readPage.content(),
  pageHandlers.getFullPermalink.content(),
  assetHandler.getPresignedPutUrl.default(),
  uploadHandler.default(),
  imageHandler.default(),
]

const meta: Meta<typeof PageSettings> = {
  title: "Pages/Edit Page/Settings",
  component: PageSettings,
  parameters: {
    getLayout: PageSettings.getLayout,
    msw: {
      handlers: COMMON_HANDLERS,
    },
    nextjs: {
      router: {
        query: {
          siteId: "1",
          pageId: "1",
        },
        pathname: "/sites/[siteId]/pages/[pageId]/settings",
      },
    },
  },
}

export default meta
type Story = StoryObj<typeof PageSettings>

export const Root: Story = {
  parameters: {
    msw: {
      handlers: [
        pageHandlers.getPermalinkTree.root(),
        pageHandlers.readPageAndBlob.homepage(),
        pageHandlers.readPage.homepage(),
        resourceHandlers.getMetadataById.homepage(),
        ...COMMON_HANDLERS,
      ],
    },
  },
}

export const WithParent: Story = {
  parameters: {
    msw: {
      handlers: [
        pageHandlers.getPermalinkTree.withParent(),
        ...COMMON_HANDLERS,
      ],
    },
  },
}

export const WithGrandparent: Story = {
  parameters: {
    msw: {
      handlers: [
        pageHandlers.getPermalinkTree.withGrandParent(),
        ...COMMON_HANDLERS,
      ],
    },
  },
}

export const WithBanner: Story = {
  parameters: {
    ...Root.parameters,
    growthbook: [
      createBannerGbParameters({
        variant: "warn",
        message: "This is a warning test banner",
      }),
    ],
  },
}

export const FilePicker: Story = {
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    const button = await screen.findByRole("button", { name: /Choose file/i })

    await userEvent.click(button)
  },
}

export const ImageLoading: Story = {
  parameters: {
    msw: {
      handlers: [imageHandler.default("infinite"), ...COMMON_HANDLERS],
    },
  },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    const fileInput = await screen.findByTestId("file-upload")

    await userEvent.upload(
      fileInput,
      new File([], "file.jpg", { type: "image/jpeg" }),
    )
  },
}

export const ImageLoaded: Story = {
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    const fileInput = await screen.findByTestId("file-upload")

    await userEvent.upload(
      fileInput,
      new File([], "file.jpg", { type: "image/jpeg" }),
    )
  },
}

let savedMeta: string | undefined

export const SaveImageAfterUpload: Story = {
  parameters: {
    disableMockDate: true,
    msw: {
      handlers: [
        pageHandlers.updateMeta.default((meta) => {
          savedMeta = meta
        }),
        imageHandler.blank(),
        ...COMMON_HANDLERS,
      ],
    },
  },
  // JsonForms debounces onChange with lodash, which never fires under a frozen Date
  beforeEach: () => {
    mockdate.reset()
    savedMeta = undefined
  },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    const saveButton = await screen.findByRole("button", {
      name: "Save changes",
    })
    await expect(saveButton).toBeDisabled()

    await userEvent.upload(
      await screen.findByTestId("file-upload"),
      new File(["x"], "file.jpg", { type: "image/jpeg" }),
    )
    // nothing saves until the button is pressed
    await waitFor(() => expect(saveButton).toBeEnabled(), { timeout: 10000 })
    await expect(savedMeta).toBeUndefined()

    await userEvent.click(saveButton)
    await within(document.body).findByText("Saved page metadata")
    await expect(JSON.parse(savedMeta ?? "{}")).toMatchObject({
      image: "/MOCK_STORYBOOK_ASSET",
    })
    await waitFor(() => expect(saveButton).toBeDisabled())
  },
}

let resolveSave: (() => void) | undefined
let lockedSaveMeta: string | undefined

export const LocksFieldsWhileSaving: Story = {
  parameters: {
    disableMockDate: true,
    msw: {
      handlers: [
        pageHandlers.updateMeta.default((meta) => {
          lockedSaveMeta = meta
          return new Promise<void>((resolve) => (resolveSave = resolve))
        }),
        ...COMMON_HANDLERS,
      ],
    },
  },
  beforeEach: () => {
    mockdate.reset()
    resolveSave = undefined
    lockedSaveMeta = undefined
  },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    const description = await screen.findByRole("textbox", {
      name: /Meta description/i,
    })
    const saveButton = screen.getByRole("button", { name: "Save changes" })

    await userEvent.click(description)
    await userEvent.paste("first")
    await waitFor(() => expect(saveButton).toBeEnabled())
    await userEvent.click(saveButton)

    await waitFor(() => expect(description).toBeDisabled())
    await waitFor(() => expect(resolveSave).toBeDefined())
    resolveSave?.()
    await within(document.body).findByText("Saved page metadata")
    await waitFor(() => expect(description).toBeEnabled())
    await expect(description).toHaveValue("first")
    await expect(JSON.parse(lockedSaveMeta ?? "{}")).toMatchObject({
      description: "first",
    })
    await waitFor(() => expect(saveButton).toBeDisabled())
  },
}

export const SaveDisabledWhileImageUploads: Story = {
  parameters: {
    disableMockDate: true,
    msw: {
      handlers: [imageHandler.default("infinite"), ...COMMON_HANDLERS],
    },
  },
  beforeEach: () => {
    mockdate.reset()
  },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    const description = await screen.findByRole("textbox", {
      name: /Meta description/i,
    })
    const saveButton = screen.getByRole("button", { name: "Save changes" })

    await userEvent.click(description)
    await userEvent.paste("edited")
    await waitFor(() => expect(saveButton).toBeEnabled())

    // the CDN poll never resolves, so the upload stays in flight
    await userEvent.upload(
      await screen.findByTestId("file-upload"),
      new File(["x"], "file.jpg", { type: "image/jpeg" }),
    )
    await waitFor(() => expect(saveButton).toBeDisabled())
  },
}

export const FailedSaveKeepsEdits: Story = {
  parameters: {
    disableMockDate: true,
    msw: {
      handlers: [
        pageHandlers.updateMeta.default(() => {
          throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" })
        }),
        ...COMMON_HANDLERS,
      ],
    },
  },
  beforeEach: () => {
    mockdate.reset()
  },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    const description = await screen.findByRole("textbox", {
      name: /Meta description/i,
    })
    const saveButton = screen.getByRole("button", { name: "Save changes" })

    await userEvent.click(description)
    await userEvent.paste("not lost")
    await waitFor(() => expect(saveButton).toBeEnabled())
    await userEvent.click(saveButton)

    await within(document.body).findByText("Failed to save page metadata")
    await expect(description).toHaveValue("not lost")
    await waitFor(() => expect(saveButton).toBeEnabled())
  },
}
