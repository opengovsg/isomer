import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, within } from "storybook/test"

import { Checkbox, CheckboxGroup } from "./Checkbox"

const meta: Meta<typeof Checkbox> = {
  title: "Next/Internal Components/Checkbox",
  component: Checkbox,
  decorators: [
    (Story) => (
      <div className="max-w-screen-xs">
        <Story />
      </div>
    ),
  ],
  args: {
    children: "Checkbox",
    isDisabled: false,
  },
}

export default meta

type Story = StoryObj<typeof Checkbox>

export const Default: Story = {
  args: {},
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const checkbox = canvas.getByRole("checkbox")
    const label = checkbox.closest("label")

    // Verify that data-selected attribute is not present when checkbox is not selected
    await expect(label).not.toHaveAttribute("data-selected")
  },
}

export const Checked: Story = {
  args: {
    children:
      "This is a long label that may wrap into a new line; This is a long label that may wrap into a new line;",
    isSelected: true,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const checkbox = canvas.getByRole("checkbox")
    const label = checkbox.closest("label")

    // Verify that data-selected attribute is present when checkbox is selected
    await expect(label).toHaveAttribute("data-selected", "true")
  },
}

export const Indeterminate: Story = {
  args: {
    isIndeterminate: true,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const checkbox = canvas.getByRole("checkbox")
    await expect(checkbox).not.toBeChecked()
  },
}

export const GroupWithLabel: Story = {
  render: () => (
    <CheckboxGroup
      label="Filter options"
      description="Select one or more"
      defaultValue={["a"]}
    >
      <Checkbox value="a">Option A</Checkbox>
      <Checkbox value="b">Option B</Checkbox>
    </CheckboxGroup>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      canvas.getByRole("group", { name: "Filter options" }),
    ).toBeInTheDocument()
    const checkboxes = canvas.getAllByRole("checkbox")
    await expect(checkboxes[0]).toBeChecked()
    await expect(checkboxes[1]).not.toBeChecked()
  },
}

export const GroupIndeterminateItem: Story = {
  render: () => (
    <CheckboxGroup label="Permissions" defaultValue={[]}>
      <Checkbox value="read" isIndeterminate>
        Read (partial)
      </Checkbox>
      <Checkbox value="write">Write</Checkbox>
    </CheckboxGroup>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const checkboxes = canvas.getAllByRole("checkbox")
    await expect(checkboxes[0]).not.toBeChecked()
  },
}

export const Disabled: Story = {
  args: {
    isDisabled: true,
  },
}
