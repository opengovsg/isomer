import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { subDays, subHours } from "date-fns"
import { expect, userEvent, waitFor, within } from "storybook/test"
import { meHandlers } from "tests/msw/handlers/me"
import { pageHandlers } from "tests/msw/handlers/page"
import { resourceHandlers } from "tests/msw/handlers/resource"
import { sitesHandlers } from "tests/msw/handlers/sites"
import { userHandlers } from "tests/msw/handlers/user"
import SitePage from "~/pages/sites/[siteId]"
import { createSiteContactsEnabledGbParameters } from "~/stories/utils/growthbook"

const NUDGE_TITLE = "Choose a main point of contact for this site"
const DISMISSED_AT_KEY = "main-poc-nudge-dismissed-at-1"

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
  // The dismissal persists in the browser, which outlives a single story
  beforeEach: () => {
    window.localStorage.removeItem(DISMISSED_AT_KEY)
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

export const RemindMeTomorrow: Story = {
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement.ownerDocument.body)
    await screen.findByText(NUDGE_TITLE)

    await userEvent.click(
      screen.getByRole("button", { name: "Remind me tomorrow" }),
    )

    await waitFor(() => expect(screen.queryByText(NUDGE_TITLE)).toBeNull())
    await expect(window.localStorage.getItem(DISMISSED_AT_KEY)).not.toBeNull()
  },
}

// Dismissed earlier today, so a fresh visit stays quiet
export const DismissedToday: Story = {
  beforeEach: () => {
    window.localStorage.setItem(
      DISMISSED_AT_KEY,
      String(subHours(new Date(), 1).getTime()),
    )
  },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement.ownerDocument.body)
    await expect(
      screen.findByText(NUDGE_TITLE, undefined, { timeout: 1000 }),
    ).rejects.toThrow()
  },
}

// A day after dismissing, the nudge returns
export const DismissedYesterday: Story = {
  beforeEach: () => {
    window.localStorage.setItem(
      DISMISSED_AT_KEY,
      String(subDays(new Date(), 1).getTime()),
    )
  },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement.ownerDocument.body)
    await screen.findByText(NUDGE_TITLE)
  },
}
