import { FormatRegistry } from "@sinclair/typebox"
import { Value } from "@sinclair/typebox/value"
import { describe, expect, it } from "vitest"

// "hidden" (and friends) are UI-only annotations consumed by Studio's form
// renderer, not data formats — accept any value, as Studio's validator does.
FormatRegistry.Set("hidden", () => true)
import { SimpleIntegrationsSettingsSchema } from "~/types/site"

import { EgazetteAlgoliaSearchSchema } from "../EgazetteAlgoliaSearchInputBox"

// The category taxonomy is hard-coded in the renderer, not configured here,
// so the config is just the Algolia connection details.
const VALID_CONFIG = {
  type: "egazette-algolia",
  appId: "1V7DZGZJKK",
  searchApiKey: "bbc5751b3f9b7fdfc08c99712adfa397",
  indexName: "staging_ogp_egazettes_index",
}

describe("EgazetteAlgoliaSearchSchema", () => {
  it("accepts a valid config", () => {
    // Arrange / Act / Assert
    expect(Value.Check(EgazetteAlgoliaSearchSchema, VALID_CONFIG)).toBe(true)
  })

  it.each(["appId", "searchApiKey", "indexName"] as const)(
    "rejects a config missing %s",
    (key) => {
      // Arrange / Act
      const { [key]: _omitted, ...rest } = VALID_CONFIG

      // Assert
      expect(Value.Check(EgazetteAlgoliaSearchSchema, rest)).toBe(false)
    },
  )

  it("rejects a config with the wrong type discriminator", () => {
    // Arrange / Act
    const config = { ...VALID_CONFIG, type: "searchSG" }

    // Assert
    expect(Value.Check(EgazetteAlgoliaSearchSchema, config)).toBe(false)
  })
})

describe("site.search union", () => {
  it("accepts the egazette-algolia variant", () => {
    // Arrange / Act / Assert
    expect(
      Value.Check(SimpleIntegrationsSettingsSchema, { search: VALID_CONFIG }),
    ).toBe(true)
  })

  it("still accepts the searchSG variant", () => {
    // Arrange / Act / Assert
    expect(
      Value.Check(SimpleIntegrationsSettingsSchema, {
        search: { type: "searchSG", clientId: "some-client-id" },
      }),
    ).toBe(true)
  })

  it("still accepts the localSearch variant", () => {
    // Arrange / Act / Assert
    expect(
      Value.Check(SimpleIntegrationsSettingsSchema, {
        search: { type: "localSearch", searchUrl: "/search" },
      }),
    ).toBe(true)
  })
})
