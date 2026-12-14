import type { IsomerSchema } from "@opengovsg/isomer-components"
import {
  getComponentSchema,
  renderComponentPreviewText,
} from "@opengovsg/isomer-components"
import { PROSE_COMPONENT_NAME } from "~/constants/formBuilder"

export const getBlockListLabel = (
  block: IsomerSchema["content"][number],
): string => {
  const blockComponentName =
    block.type === "prose"
      ? PROSE_COMPONENT_NAME
      : (getComponentSchema({ component: block.type }).title ?? "Unknown")
  const previewText = renderComponentPreviewText({ component: block })

  return previewText === ""
    ? `Empty ${blockComponentName.toLowerCase()}`
    : previewText
}
