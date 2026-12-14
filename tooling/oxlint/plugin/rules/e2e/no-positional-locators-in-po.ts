import type { ESTree } from "@oxlint/plugins"
import { defineRule } from "@oxlint/plugins"

const POSITIONAL_METHODS = new Set(["first", "last", "nth"])

const LOCATOR_METHODS = new Set([
  "getByRole",
  "getByLabel",
  "getByText",
  "getByPlaceholder",
  "locator",
])

const getPositionalMethod = (member: ESTree.MemberExpression) => {
  if (member.computed || member.property.type !== "Identifier") {
    return null
  }
  return POSITIONAL_METHODS.has(member.property.name)
    ? member.property.name
    : null
}

/** Name of a non-computed `x.<name>(...)` call, or null. */
const getCalledMethod = (node: ESTree.Node) =>
  node.type === "CallExpression" &&
  node.callee.type === "MemberExpression" &&
  node.callee.property.type === "Identifier"
    ? node.callee.property.name
    : null

/**
 * Walk the member/call chain upward from `start` and return the nearest call
 * whose method name satisfies `match`.
 */
const findCallInChain = (
  start: ESTree.Node,
  match: (method: string) => boolean,
): ESTree.CallExpression | null => {
  let current: ESTree.Node = start

  for (;;) {
    const method = getCalledMethod(current)
    if (method !== null && match(method)) {
      return current as ESTree.CallExpression
    }

    if (current.type === "MemberExpression") {
      current = current.object
      continue
    }

    if (
      current.type === "CallExpression" &&
      current.callee.type === "MemberExpression"
    ) {
      current = current.callee.object
      continue
    }

    return null
  }
}

const filterUsesChildLocator = (filterCall: ESTree.CallExpression) => {
  const arg = filterCall.arguments[0]
  if (arg?.type !== "ObjectExpression") {
    return false
  }

  return arg.properties.some(
    (property) =>
      property.type === "Property" &&
      property.key.type === "Identifier" &&
      (property.key.name === "has" || property.key.name === "hasNot"),
  )
}

const isGenericLocatorTextFilter = (filterCall: ESTree.CallExpression) => {
  if (filterCall.callee.type !== "MemberExpression") {
    return false
  }

  const factory = findCallInChain(filterCall.callee.object, (method) =>
    LOCATOR_METHODS.has(method),
  )

  return factory !== null && getCalledMethod(factory) === "locator"
}

const allowsPositionalAfterFilter = (receiver: ESTree.Node) => {
  const filterCall = findCallInChain(receiver, (method) => method === "filter")
  if (!filterCall) {
    return false
  }

  return (
    filterUsesChildLocator(filterCall) || isGenericLocatorTextFilter(filterCall)
  )
}

const isNthWithVariableIndex = (node: ESTree.CallExpression, method: string) =>
  method === "nth" &&
  node.arguments[0]?.type === "Identifier" &&
  node.arguments.length === 1

/**
 * Disallow `.first()`, `.last()`, and literal `.nth(n)` on Playwright locators
 * in page objects. Prefer `getByRole(role, { name })` / `getByLabel(...)` over
 * positional disambiguation.
 */
export const noPositionalLocatorsInPoRule = defineRule({
  createOnce(context) {
    return {
      CallExpression(node) {
        if (node.callee.type !== "MemberExpression") {
          return
        }

        const method = getPositionalMethod(node.callee)
        if (!method || isNthWithVariableIndex(node, method)) {
          return
        }

        const receiver = node.callee.object
        if (allowsPositionalAfterFilter(receiver)) {
          return
        }

        if (!findCallInChain(receiver, (m) => LOCATOR_METHODS.has(m))) {
          return
        }

        context.report({
          data: { method },
          messageId: "noPositionalLocator",
          node,
        })
      },
    }
  },
  meta: {
    docs: {
      description:
        "Disallow positional Playwright locators (.first/.last/.nth) in PO files",
    },
    messages: {
      noPositionalLocator:
        "Avoid `{{method}}()` on Playwright locators in page objects. Match controls by accessible name (`getByRole(role, { name })`, `getByLabel`) instead of position. See the locator section of `.claude/skills/isomer-conventions/conventions/e2e-tests.md`.",
    },
    type: "suggestion",
  },
})
