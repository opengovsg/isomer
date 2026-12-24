import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, userEvent, waitFor, within } from "storybook/test"
import { meHandlers } from "tests/msw/handlers/me"
import { pageHandlers } from "tests/msw/handlers/page"
import { resourceHandlers } from "tests/msw/handlers/resource"
import { sitesHandlers } from "tests/msw/handlers/sites"
import { userHandlers } from "tests/msw/handlers/user"
import SitePage from "~/pages/sites/[siteId]"
import { createSiteContactsEnabledGbParameters } from "~/stories/utils/growthbook"

const NUDGE_TITLE = "Choose a main point of contact for this site"

const meta: Meta<typeof SitePage> = {
  title: "Pages/Site Management/Main POC Nudge",
  component: SitePage,
  parameters: {
    getLayout: SitePage.getLayout,
    growthbook: [createSiteContactsEnabledGbParameters(true)],
    msw: {
      handlers: {
        me: meHandlers.withContactDetails(),
        roles: resourceHandlers.getRolesFor.admin(),
        siteName: sitesHandlers.getSiteName.default(),
        rootPage: pageHandlers.getRootPage.default(),
        isIsomerAdmin: userHandlers.isIsomerAdmin.default(),
        hasMainPoc: userHandlers.hasMainPoc.none(),
      },
    },
    nextjs: {
      router: {
        query: {
          siteId: "1",
        },
      },
    },
  },
  // "Later" persists for the browser session, which outlives a single story
  beforeEach: () => {
    window.sessionStorage.removeItem("main-poc-nudge-dismissed-1")
  },
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement.ownerDocument.body)
    const title = await screen.findByText(NUDGE_TITLE)
    await waitFor(() => expect(title).toBeVisible())
  },
}

export const Later: Story = {
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement.ownerDocument.body)
    await screen.findByText(NUDGE_TITLE)

    await userEvent.click(screen.getByRole("button", { name: "Later" }))

    await waitFor(() => expect(screen.queryByText(NUDGE_TITLE)).toBeNull())
  },
}
