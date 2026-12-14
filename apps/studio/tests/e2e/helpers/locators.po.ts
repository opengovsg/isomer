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

/**
 * Set a Chakra/ODS checkbox, switch, or radio. Its native input is visually
 * hidden and the wrapping <label> intercepts pointer events, so `check()`
 * never lands; toggle it with Space, as a keyboard user would.
 */
const TOGGLE_ATTEMPT_TIMEOUT_MS = 1000
const TOGGLE_TIMEOUT_MS = 10_000

export const setCheckedByKeyboard = async (
  control: Locator,
  checked = true,
) => {
  // Retry: a press can land while the control re-renders (e.g. a switch that
  // appears when a sibling toggle expands its section) and be dropped.
  await expect(async () => {
    if ((await control.isChecked()) !== checked) await control.press("Space")
    await expect(control).toBeChecked({
      checked,
      timeout: TOGGLE_ATTEMPT_TIMEOUT_MS,
    })
  }).toPass({ timeout: TOGGLE_TIMEOUT_MS })
}
