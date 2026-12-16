import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { sitesHandlers } from "tests/msw/handlers/sites"
import DashboardPage from "~/pages/index"

import { createBannerGbParameters } from "../utils/growthbook"

const meta: Meta<typeof DashboardPage> = {
  title: "Pages/Dashboard",
  component: DashboardPage,
}

export default meta
type Story = StoryObj<typeof DashboardPage>

export const Dashboard: Story = {
  parameters: {
    msw: {
      handlers: [sitesHandlers.list.default()],
    },
  },
}

// Ten agency names, some very long, in id order: shows the A–Z sort and
// that long names show in full
export const ManyLongNames: Story = {
  parameters: {
    msw: {
      handlers: [sitesHandlers.list.longNames()],
    },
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
