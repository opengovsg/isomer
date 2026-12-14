import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, waitFor, within } from "storybook/test"
import { sitesHandlers } from "tests/msw/handlers/sites"
import DashboardPage from "~/pages/index"

import { createBannerGbParameters } from "../utils/growthbook"

const meta: Meta<typeof DashboardPage> = {
  title: "Pages/Dashboard",
  component: DashboardPage,
}

export default meta
type Story = StoryObj<typeof DashboardPage>

// Three sites: below the search threshold, so there's no search bar
export const Dashboard: Story = {
  parameters: {
    msw: {
      handlers: [sitesHandlers.list.default()],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findAllByText("MTI")

    await expect(
      canvas.queryByRole("textbox", { name: "Search sites by name" }),
    ).not.toBeInTheDocument()
  },
}

// Storybook's `userEvent.type` / `keyboard` wrap each keystroke in React's
// `act()`, and on this Suspense-wrapped page the resulting re-render never
// commits, so the list stays unfiltered. Setting the value and firing a
// native input event outside `act()` updates the search the same way typing
// does in the browser.
const searchFor = (input: HTMLElement, value: string) => {
  if (!(input instanceof HTMLInputElement)) {
    throw new Error("Expected the site search to be an input")
  }
  Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value",
  )?.set?.call(input, value)
  input.dispatchEvent(new Event("input", { bubbles: true }))
}

const longNamesParameters = () => ({
  msw: {
    handlers: [sitesHandlers.list.longNames()],
  },
})

// Ten sites: at or above the search threshold, so the search bar shows
export const ManyLongNames: Story = {
  parameters: longNamesParameters(),
}

export const Searching: Story = {
  parameters: longNamesParameters(),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    // Wait for the sites to load before typing, so the search runs against
    // the settled list rather than the first render
    await canvas.findByText("Agency for Integrated Care")
    const searchInput = canvas.getByRole("textbox", {
      name: "Search sites by name",
    })

    searchFor(searchInput, "ministry")

    await waitFor(() =>
      expect(
        canvas.queryByText("Singapore Food Agency"),
      ).not.toBeInTheDocument(),
    )
    await expect(canvas.getByText("Ministry of Health")).toBeInTheDocument()
    await expect(
      canvas.getByText("Ministry of Trade and Industry"),
    ).toBeInTheDocument()
  },
}

export const NoSearchResults: Story = {
  parameters: longNamesParameters(),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    // Wait for the sites to load before typing, so the search runs against
    // the settled list rather than the first render
    await canvas.findByText("Agency for Integrated Care")
    const searchInput = canvas.getByRole("textbox", {
      name: "Search sites by name",
    })

    searchFor(searchInput, "zzz")

    await expect(await canvas.findByText("No sites found")).toBeInTheDocument()
  },
}

export const Loading: Story = {
  parameters: {
    msw: {
      handlers: [sitesHandlers.list.loading()],
    },
  },
}

export const EmptyState: Story = {
  parameters: {
    msw: {
      handlers: [sitesHandlers.list.empty()],
    },
  },
}

export const WithBanner: Story = {
  parameters: {
    ...Dashboard.parameters,
    growthbook: [
      createBannerGbParameters({
        variant: "error",
        message: "This is a test banner",
      }),
    ],
  },
}
