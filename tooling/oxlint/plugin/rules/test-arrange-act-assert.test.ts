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
      const rows = [1, 2] as const
      it.skip.each(rows)("skipped each %s", (value) => {
        // Arrange / Act / Assert
        expect(value).toBeGreaterThan(0)
      })
    `,
    `
      it.each\`
        a | b
        1 | 2
      \`("tagged template each", (a, b) => {
        // Arrange / Act
        const sum = a + b

        // Assert
        expect(sum).toBe(3)
      })
    `,
    `
      it("ignores nested function comments", () => {
        // Arrange
        const helper = () => {
          // Assert
          return 1
        }

        // Act / Assert
        expect(helper()).toBe(1)
      })
    `,
    `
      it("block comment markers", () => {
        /* Arrange / Act */
        const x = 1

        // Assert
        expect(x).toBe(1)
      })
    `,
    `
      it("comment-only empty block", () => {
        /* Arrange / Act / Assert */
      })
    `,
    `
      test.fixme("fixme modifier", () => {
        // Arrange / Act / Assert
        expect(1).toBe(1)
      })
    `,
    `
      test.fail("fail modifier", () => {
        // Arrange / Act / Assert
        expect(1).toBe(1)
      })
    `,
    `
      const rows = [1] as const
      test.only.each(rows)("only each %s", (value) => {
        // Arrange / Act / Assert
        expect(value).toBe(1)
      })
    `,
    `
      test.runIf(true)("conditional run", () => {
        // Arrange / Act / Assert
        expect(1).toBe(1)
      })
    `,
    `
      test.skip(({ browserName }) => browserName !== "webkit", "Safari only")
    `,
    `
      test.skip(() => process.env.CI === "true")
    `,
    `
      it("expression body with leading marker", () =>
        // Arrange / Act / Assert
        expect(1).toBe(1))
    `,
    `
      it("allows Act Assert Act Assert", () => {
        // Act
        const first = fn()

        // Assert
        expect(first).toBe(1)

        // Act
        const second = fn()

        // Assert
        expect(second).toBe(2)
      })
    `,
    `
      it("allows a new Arrange cycle after Assert", () => {
        // Arrange
        const input = setup()

        // Act
        const first = fn(input)

        // Assert
        expect(first).toBe(1)

        // Arrange
        const next = setup()

        // Act
        const second = fn(next)

        // Assert
        expect(second).toBe(2)
      })
    `,
    `
      it("multiline block markers may start a new cycle", () => {
        /*
         * Arrange
         * Assert
         * Act
         */
        fn()
      })
    `,
    `
      it("blank line between markers", () => {
        // Arrange: nothing to set up

        // Act (run it)
        const result = fn()

        // Assert — the value
        // Assert the code, not the wording
        expect(result).toBe(1)
      })
    `,
    `
      it("a note stays attached to the next marker", () => {
        // Arrange
        const a = 1

        // the call
        // Act — run it
        fn(a)
      })
    `,
    `
      it("a block note stays attached to the next marker", () => {
        // Arrange
        const a = 1

        /*
         explanation
        */
        // Act
        fn(a)
      })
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
        it("Arrange after a restarted Act", () => {
          // Assert
          expect(fn()).toBe(1)

          // Act
          fn()

          // Arrange
          setup()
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
    {
      code: `
        it("multiline block markers out of order", () => {
          /*
           * Act
           * Arrange
           * Assert
           */
          fn()
        })
      `,
      errors: [{ messageId: "markerOrder" }],
    },
    {
      code: `
        test.fail("fail without markers", () => {
          expect(1).toBe(1)
        })
      `,
      errors: [{ messageId: "missingMarkers" }],
    },
    {
      code: `
        it.skip.each([1])("each without markers", (n) => {
          expect(n).toBe(1)
        })
      `,
      errors: [{ messageId: "missingMarkers" }],
    },
    {
      code: `
        /* Arrange */
        it("marker only before callback", () => {
          expect(1).toBe(1)
        })
      `,
      errors: [{ messageId: "missingMarkers" }],
    },
    {
      code: `
        it("nested helper markers do not count", () => {
          const helper = () => {
            // Arrange / Act / Assert
            return 1
          }
          expect(helper()).toBe(1)
        })
      `,
      errors: [{ messageId: "missingMarkers" }],
    },
    {
      code: `
        it("blank line after marker", () => {
          // Act

          const result = fn()

          // Assert
          expect(result).toBe(1)
        })
      `,
      errors: [{ messageId: "markerBlankLine" }],
    },
    {
      code: `
        it("blank line after every marker", () => {
          // Act

          const result = fn()

          // Assert

          expect(result).toBe(1)
        })
      `,
      errors: [
        { messageId: "markerBlankLine" },
        { messageId: "markerBlankLine" },
      ],
    },
    {
      code: `
        it("blank line in an empty block", () => {
          // Arrange / Act / Assert

        })
      `,
      errors: [{ messageId: "markerBlankLine" }],
    },
    {
      code: `
        it("no blank line above later markers", () => {
          // Arrange
          const x = 1
          // Act
          const result = fn(x)
          // Assert
          expect(result).toBe(1)
        })
      `,
      errors: [
        { messageId: "markerLeadingBlank" },
        { messageId: "markerLeadingBlank" },
      ],
    },
    {
      code: `
        it("an earlier blank line does not count", () => {
          // Arrange
          const a = 1

          const b = 2
          // Act
          fn(a, b)
        })
      `,
      errors: [{ messageId: "markerLeadingBlank" }],
    },
  ],
})
