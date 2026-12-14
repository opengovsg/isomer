import playwright from "eslint-plugin-playwright"

import { pluginRuleNamesAtError } from "@isomer/oxlint-config/plugin-rules.ts"

export const playwrightJsPlugins = [
  { name: "playwright", specifier: "eslint-plugin-playwright" },
]

// Need a project-specific list to do anything.
const playwrightEmptyRestrictMaps = [
  "playwright/no-restricted-locators",
  "playwright/no-restricted-matchers",
  "playwright/no-restricted-roles",
] as const

// Fight the fixture-based `test` from ~e2e/test and our test layout.
const playwrightFightsFixtures = [
  "playwright/no-hooks",
  "playwright/no-template-literal-title",
  "playwright/prefer-ending-with-an-expect",
  "playwright/prefer-lowercase-title",
  "playwright/require-annotation-reason",
  "playwright/require-hook",
  "playwright/require-soft-assertions",
  "playwright/require-tags",
  "playwright/require-to-throw-message",
  "playwright/require-top-level-describe",
] as const

// Matcher style preferences, not correctness.
const playwrightMatcherStyle = [
  "playwright/max-expects",
  "playwright/prefer-comparison-matcher",
  "playwright/prefer-equality-matcher",
  "playwright/prefer-strict-equal",
  "playwright/prefer-to-be",
  "playwright/prefer-to-contain",
] as const

// roleTag() returns `@role:${role}`; the rule only accepts literal tags.
const playwrightDynamicTags = ["playwright/valid-test-tags"] as const

const playwrightSkip = new Set<string>([
  ...playwrightEmptyRestrictMaps,
  ...playwrightFightsFixtures,
  ...playwrightMatcherStyle,
  ...playwrightDynamicTags,
])

const playwrightRuleNames = Object.keys(playwright.rules)

/** Every eslint-plugin-playwright rule at "error", minus the skip set above. */
export const playwrightE2eRules = pluginRuleNamesAtError(
  "playwright/",
  playwrightRuleNames,
  playwrightSkip,
)

/** Every eslint-plugin-playwright rule "off", for files under an e2e glob that aren't Playwright tests. */
export const playwrightRulesOff: Record<string, "off"> = Object.fromEntries(
  playwrightRuleNames.map((name) => [`playwright/${name}`, "off"]),
)

if (Object.keys(playwrightE2eRules).length === 0) {
  throw new Error(
    "eslint-plugin-playwright produced no playwright/* rules after skip",
  )
}
