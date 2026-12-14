import { expect, type Locator } from "@playwright/test"

/** Assert at least one match is visible, for text a page renders more than once. */
export const expectAnyVisible = (
  locator: Locator,
  options?: { timeout?: number },
) => expect(locator.filter({ visible: true })).not.toHaveCount(0, options)

/**
 * Move the mouse over `locator`'s position. Reaches a tooltip wrapper around a
 * disabled control, which `hover()` rejects because the control drops pointer
 * events.
 */
export const hoverPosition = async (locator: Locator) => {
  const box = await locator.boundingBox()
  if (!box) throw new Error("Cannot hover an element that is not rendered")
  await locator.page().mouse.move(box.x + box.width / 2, box.y + box.height / 2)
}
