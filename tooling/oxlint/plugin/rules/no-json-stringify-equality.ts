import type { ESTree } from "@oxlint/plugins"
import { defineRule } from "@oxlint/plugins"

const EQUALITY_OPERATORS = new Set(["===", "==", "!==", "!="])

function isJsonStringifyCall(
  node: ESTree.Expression | ESTree.PrivateIdentifier,
): node is ESTree.CallExpression {
  if (node.type !== "CallExpression") {
    return false
  }

  const { callee } = node
  if (callee.type !== "MemberExpression") {
    return false
  }

  if (callee.computed) {
    return false
  }

  const { object, property } = callee
  return (
    object.type === "Identifier" &&
    object.name === "JSON" &&
    property.type === "Identifier" &&
    property.name === "stringify"
  )
}

export const noJsonStringifyEqualityRule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallow equality comparisons where both operands are `JSON.stringify()` calls.",
    },
    schema: [],
    messages: {
      noJsonStringifyEquality:
        "Do not compare values with `JSON.stringify()` on both sides; key order can make equal objects compare unequal. Use a deep-equal helper such as `isEqual` instead.",
    },
  },
  create(context) {
    return {
      BinaryExpression(node: ESTree.BinaryExpression) {
        if (!EQUALITY_OPERATORS.has(node.operator)) {
          return
        }

        if (isJsonStringifyCall(node.left) && isJsonStringifyCall(node.right)) {
          context.report({
            node,
            messageId: "noJsonStringifyEquality",
          })
        }
      },
    }
  },
})
