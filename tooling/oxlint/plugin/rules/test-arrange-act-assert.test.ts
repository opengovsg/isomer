import { RuleTester } from "oxlint/plugins-dev"

import { testArrangeActAssertRule } from "./test-arrange-act-assert.ts"

const tester = new RuleTester({
  languageOptions: { parserOptions: { lang: "ts" } },
})

tester.run("isomer/test-arrange-act-assert", testArrangeActAssertRule, {
  valid: [
    `
      it("single expect still needs a marker", () => {
        // Arrange / Act / Assert
        expect(1).toBe(1)
      })
    `,
    `
      it("two statements with markers", () => {
        // Arrange / Act
        const x = 1

        // Assert
        expect(x).toBe(1)
      })
    `,
    `
      it("allows combined markers", () => {
        // Arrange / Act
        const result = fn()

        // Assert
        expect(result).toBe(1)
        expect(result).toBeTruthy()
      })
    `,
    `
      it("allows Act and Assert only", () => {
        // Act
        const result = fn()

        // Assert
        expect(result).toBe(1)
        expect(result).toBeTruthy()
      })
    `,
    `
      it("allows single-expression combined AAA", () => {
        // Arrange / Act / Assert
        expect(fn()).toBe(1)
        expect(true).toBe(true)
      })
    `,
    `
      it("allows Arrange + Act combined marker", () => {
        // Arrange + Act
        const result = fn()

        // Assert
        expect(result).toBe(1)
      })
    `,
    `
      test.skip("honours skip modifier", () => {
        // Arrange
        const a = 1
        const b = 2

        // Act / Assert
        expect(a + b).toBe(3)
      })
    `,
    `
      const cases = [1, 2] as const
      it.each(cases)("parametrised %s", (value) => {
        // Arrange / Act
        const result = value * 2

        // Assert
        expect(result).toBeGreaterThan(0)
        expect(result).toBe(value * 2)
      })
    `,
    `
      export default {
        play: async () => {
          expect(true).toBe(true)
        },
      }
    `,
    `
      it("expression body with leading marker", () =>
        // Arrange / Act / Assert
        expect(1).toBe(1))
    `,
  ],
  invalid: [
    {
      code: `
        it("missing markers", () => {
          const x = setup()
          const result = fn(x)
          expect(result).toBe(1)
        })
      `,
      errors: [{ messageId: "missingMarkers" }],
    },
    {
      code: `
        it("one statement still needs markers", () => {
          expect(1).toBe(1)
        })
      `,
      errors: [{ messageId: "missingMarkers" }],
    },
    {
      code: `
        it("two statements without markers", () => {
          const x = fn()
          expect(x).toBe(1)
        })
      `,
      errors: [{ messageId: "missingMarkers" }],
    },
    {
      code: `
        it("wrong marker order", () => {
          // Assert
          expect(fn()).toBe(1)

          // Act
          fn()

          const unused = 1
        })
      `,
      errors: [{ messageId: "markerOrder" }],
    },
    {
      code: `
        it("Act before Arrange", () => {
          // Act
          fn()

          // Arrange
          setup()

          expect(1).toBe(1)
        })
      `,
      errors: [{ messageId: "markerOrder" }],
    },
    {
      code: `
        it.each([1, 2])("each row %s", (n) => {
          const result = n + 1
          expect(result).toBeGreaterThan(n)
          expect(result).toBe(n + 1)
        })
      `,
      errors: [{ messageId: "missingMarkers" }],
    },
    {
      code: `
        it("empty body still needs markers", () => {})
      `,
      errors: [{ messageId: "missingMarkers" }],
    },
  ],
})
