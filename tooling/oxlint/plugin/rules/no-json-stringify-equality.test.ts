import { RuleTester } from "oxlint/plugins-dev"

import { noJsonStringifyEqualityRule } from "./no-json-stringify-equality.ts"

const tester = new RuleTester({
  languageOptions: { parserOptions: { lang: "ts" } },
})

tester.run("isomer/no-json-stringify-equality", noJsonStringifyEqualityRule, {
  valid: [
    "JSON.stringify(a) === b",
    "a === JSON.stringify(b)",
    "x === y",
    "JSON.stringify(a) > JSON.stringify(b)",
    "isEqual(a, b)",
    "JSON.parse(JSON.stringify(a)) === JSON.stringify(b)",
    "globalThis.JSON.stringify(a) === JSON.stringify(b)",
  ],
  invalid: [
    {
      code: "JSON.stringify(a) === JSON.stringify(b)",
      errors: [{ messageId: "noJsonStringifyEquality" }],
    },
    {
      code: "JSON.stringify(draft) !== JSON.stringify(value)",
      errors: [{ messageId: "noJsonStringifyEquality" }],
    },
    {
      code: "JSON.stringify(next) == JSON.stringify(prev)",
      errors: [{ messageId: "noJsonStringifyEquality" }],
    },
    {
      code: "JSON.stringify(a) != JSON.stringify(b)",
      errors: [{ messageId: "noJsonStringifyEquality" }],
    },
    {
      code: `
        const unchanged =
          JSON.stringify(next) === JSON.stringify(prev) ? prev : next
      `,
      errors: [{ messageId: "noJsonStringifyEquality" }],
    },
    {
      code: "JSON.stringify(a, null, 2) === JSON.stringify(b, null, 2)",
      errors: [{ messageId: "noJsonStringifyEquality" }],
    },
    {
      code: "JSON.stringify(a, replacer) !== JSON.stringify(b)",
      errors: [{ messageId: "noJsonStringifyEquality" }],
    },
  ],
})
