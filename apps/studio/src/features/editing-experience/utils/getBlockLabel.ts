import type { IsomerSchema } from "@opengovsg/isomer-components"
import { getComponentSchema } from "@opengovsg/isomer-components"
import { PROSE_COMPONENT_NAME } from "~/constants/formBuilder"

export const getBlockLabel = (
  block: IsomerSchema["content"][number],
): string => {
  // NOTE: Because we use `Type.Ref` for prose,
  // this gets a `$Ref` only and not the concrete values
  return block.type === "prose"
    ? PROSE_COMPONENT_NAME
    : (getComponentSchema({ component: block.type }).title ?? "Unknown")
}
