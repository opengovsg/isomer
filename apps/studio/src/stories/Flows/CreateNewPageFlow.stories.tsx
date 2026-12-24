import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, userEvent, within } from "storybook/test"
import { meHandlers } from "tests/msw/handlers/me"
import { pageHandlers } from "tests/msw/handlers/page"
import { resourceHandlers } from "tests/msw/handlers/resource"
import { sitesHandlers } from "tests/msw/handlers/sites"
import SitePage from "~/pages/sites/[siteId]"
import { createPageFromDocumentGbParameters } from "~/stories/utils/growthbook"

const meta: Meta<typeof SitePage> = {
  title: "Flows/Create New Page",
  component: SitePage,
  parameters: {
    getLayout: SitePage.getLayout,
    growthbook: [createPageFromDocumentGbParameters(["1"])],
    msw: {
      handlers: [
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
      ],
    },
    nextjs: {
      router: {
        query: {
          siteId: "1",
        },
      },
    },
  },
  decorators: [],
}

export default meta
type Story = StoryObj<typeof meta>

export const ChooseHowToStart: Story = {
  play: async ({ canvasElement }) => {
    const rootScreen = within(canvasElement.ownerDocument.body)
    const screen = within(canvasElement)

    const button = await screen.findByRole("button", {
      name: "Create new...",
    })
    await userEvent.click(button)

    const menuItem = await rootScreen.findByRole("menuitem", {
      name: /page/i,
    })
    await userEvent.click(menuItem)
    await rootScreen.findByText("How do you want to start?")
  },
}

export const DocumentsTurnedOff: Story = {
  parameters: { growthbook: [createPageFromDocumentGbParameters(["2"])] },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement.ownerDocument.body)
    await userEvent.click(
      await screen.findByRole("button", { name: "Create new..." }),
    )
    await userEvent.click(
      await screen.findByRole("menuitem", { name: /page/i }),
    )

    await screen.findByText(/database layout/i)
    await expect(screen.queryByText("How do you want to start?")).toBeNull()
    await expect(screen.queryByRole("button", { name: "Back" })).toBeNull()
  },
}

export const SelectPageLayout: Story = {
  play: async (context) => {
    const screen = within(context.canvasElement.ownerDocument.body)
    await ChooseHowToStart.play?.(context)

    await userEvent.click(
      await screen.findByRole("button", { name: /start from scratch/i }),
    )
    await screen.findByText(/database layout/i)
  },
}

export const SelectArticleLayout: Story = {
  play: async (context) => {
    const { canvasElement } = context
    const screen = within(canvasElement.ownerDocument.body)
    await SelectPageLayout.play?.(context)

    const articleLayoutCard = await screen.findByText(/Article layout/i)
    await userEvent.click(articleLayoutCard)
  },
}

export const SelectDatabaseLayout: Story = {
  play: async (context) => {
    const { canvasElement } = context
    const screen = within(canvasElement.ownerDocument.body)
    await SelectPageLayout.play?.(context)

    const databaseLayoutCard = await screen.findByText(/Database layout/i)
    await userEvent.click(databaseLayoutCard)
  },
}

export const EnterPageDetails: Story = {
  play: async (context) => {
    const { canvasElement } = context
    const screen = within(canvasElement.ownerDocument.body)
    await SelectPageLayout.play?.(context)

    const button = await screen.findByRole("button", {
      name: /next: page title and url/i,
    })
    await userEvent.click(button)

    const input = await screen.findByLabelText(/page title/i)
    await userEvent.type(input, "My_new page WITH w@eird characters!")
  },
}
