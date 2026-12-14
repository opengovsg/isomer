import { defineRule } from "@oxlint/plugins"

import { getName } from "../../ast.ts"

const STORAGE_STATE_METHODS = new Set([
  "extend",
  "newContext",
  "newPage",
  "use",
])

/**
 * Forbid setting `storageState` in e2e tests; sign in via `roleTag`. Ported
 * from opengovsg/starter-kit's `acme/no-e2e-storage-state`.
 */
export const noE2eStorageStateRule = defineRule({
  createOnce(context) {
    return {
      CallExpression(node) {
        const { callee } = node

        if (
          callee.type !== "MemberExpression" ||
          !STORAGE_STATE_METHODS.has(getName(callee) ?? "")
        ) {
          return
        }

        for (const arg of node.arguments) {
          if (arg.type !== "ObjectExpression") {
            continue
          }

          for (const property of arg.properties) {
            if (
              property.type === "Property" &&
              getName(property) === "storageState"
            ) {
              context.report({ messageId: "storageState", node: property })
            }
          }
        }
      },
    }
  },
  meta: {
    docs: {
      description:
        "Forbid setting `storageState` in e2e tests; sign in via `roleTag`.",
    },
    messages: {
      storageState:
        "Don't set `storageState` in a test. Tag the `test.describe` with `{ tag: roleTag('admin') }` to run signed in.",
    },
    type: "problem",
  },
})
