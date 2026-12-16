import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, userEvent, within } from "storybook/test"
import { pageHandlers } from "tests/msw/handlers/page"
import { resourceHandlers } from "tests/msw/handlers/resource"
import { sitesHandlers } from "tests/msw/handlers/sites"
import TableOfContentsSettingsPage from "~/pages/sites/[siteId]/settings/table-of-contents"
import { ADMIN_HANDLERS } from "~/stories/handlers"

const PAGE_HANDLERS = [
  pageHandlers.getRootPage.default(),
  pageHandlers.readPageAndBlob.content(),
  sitesHandlers.getTheme.default(),
  sitesHandlers.getLocalisedSitemap.default(),
  sitesHandlers.getConfig.default(),
  sitesHandlers.getFooter.default(),
  sitesHandlers.getNavbar.default(),
  sitesHandlers.setTableOfContents.default(),
]

const meta: Meta<typeof TableOfContentsSettingsPage> = {
  title: "Pages/Site Management/Agency Settings Page/Table of contents",
  component: TableOfContentsSettingsPage,
  parameters: {
    getLayout: TableOfContentsSettingsPage.getLayout,
    msw: {
      handlers: [
        ...ADMIN_HANDLERS,
        sitesHandlers.getTableOfContents.default(),
        ...PAGE_HANDLERS,
      ],
    },
    nextjs: {
      router: {
        asPath: "/sites/1/settings/table-of-contents",
        query: {
          siteId: "1",
        },
      },
    },
  },
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const BarChosen: Story = {
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement.ownerDocument.body)
    await userEvent.click(await screen.findByRole("radio", { name: /bar/i }))
  },
}

export const LongestPage: Story = {
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement.ownerDocument.body)
    await userEvent.click(await screen.findByRole("radio", { name: /bar/i }))
    await userEvent.click(
      await screen.findByRole("tab", { name: /longest page/i }),
    )
  },
}

export const ConfirmPublish: Story = {
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement.ownerDocument.body)
    await userEvent.click(await screen.findByRole("radio", { name: /bar/i }))
    await userEvent.click(
      await screen.findByRole("button", { name: /publish/i }),
    )
  },
}

export const NoPagesYet: Story = {
  parameters: {
    msw: {
      handlers: [
        ...ADMIN_HANDLERS,
        sitesHandlers.getTableOfContents.noPages(),
        ...PAGE_HANDLERS,
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement.ownerDocument.body)
    await expect(
      await screen.findByText(/this is a sample page/i),
    ).toBeVisible()
    await expect(screen.queryByRole("tab")).not.toBeInTheDocument()
  },
}

// With one page to preview, both tabs would show the same page.
export const OnePage: Story = {
  parameters: {
    msw: {
      handlers: [
        ...ADMIN_HANDLERS,
        sitesHandlers.getTableOfContents.onePage(),
        ...PAGE_HANDLERS,
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement.ownerDocument.body)
    await screen.findByText(/preview in different screen sizes/i)
    await expect(screen.queryByRole("tab")).not.toBeInTheDocument()
    await expect(
      screen.queryByText(/this is a sample page/i),
    ).not.toBeInTheDocument()
  },
}

// Non-admins can open the page but get no Publish button.
export const Editor: Story = {
  parameters: {
    msw: {
      handlers: [
        resourceHandlers.getRolesFor.editor(),
        ...ADMIN_HANDLERS,
        sitesHandlers.getTableOfContents.bar(),
        ...PAGE_HANDLERS,
      ],
    },
  },
}
