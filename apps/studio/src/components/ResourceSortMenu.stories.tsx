import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import type { ResourceOrderByOption } from "~/schemas/resource"
import { useState } from "react"
import { expect, userEvent, within } from "storybook/test"

import { ResourceSortMenu } from "./ResourceSortMenu"

const ControlledResourceSortMenu = () => {
  const [value, setValue] = useState<ResourceOrderByOption>("updated-desc")
  return <ResourceSortMenu value={value} onChange={setValue} />
}

const meta: Meta<typeof ResourceSortMenu> = {
  title: "Components/ResourceSortMenu",
  component: ResourceSortMenu,
  render: () => <ControlledResourceSortMenu />,
}

export default meta
type Story = StoryObj<typeof ResourceSortMenu>

export const Default: Story = {}

export const Open: Story = {
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement.ownerDocument.body)

    await userEvent.click(
      await screen.findByRole("button", { name: /recently edited/i }),
    )

    await expect(
      await screen.findByRole("menuitem", { name: /alphabetical/i }),
    ).toBeVisible()
    await expect(
      await screen.findByRole("menuitem", { name: /^url$/i }),
    ).toBeVisible()
  },
}

export const SelectAlphabetical: Story = {
  play: async (context) => {
    const screen = within(context.canvasElement.ownerDocument.body)
    await Open.play?.(context)

    await userEvent.click(
      await screen.findByRole("menuitem", { name: /alphabetical/i }),
    )

    await screen.findByRole("button", { name: /alphabetical/i })
  },
}
