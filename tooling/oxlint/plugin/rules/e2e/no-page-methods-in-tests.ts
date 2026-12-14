import type { ESTree } from "@oxlint/plugins"
import { defineRule } from "@oxlint/plugins"

import type { Fn } from "../../ast.ts"

/** `page.clock.install` must run in the test, before navigation. */
const ALLOWED_CALLS = new Set(["clock.install"])

const getMemberChainRoot = (node: ESTree.Node) => {
  let current = node
  while (current.type === "MemberExpression") {
    current = current.object
  }
  return current
}

const collectPageFixtureBindings = (
  param: Fn["params"][number],
  names: Set<string>,
) => {
  if (param.type !== "ObjectPattern") {
    return
  }

  for (const property of param.properties) {
    if (property.type !== "Property") {
      continue
    }

    const keyIsPage =
      (property.key.type === "Identifier" && property.key.name === "page") ||
      (property.key.type === "Literal" && property.key.value === "page")

    if (!keyIsPage || property.value.type !== "Identifier") {
      continue
    }

    names.add(property.value.name)
  }
}

/**
 * Disallow `page.<method>(...)` in E2E test files. Playwright page calls belong
 * in page objects — tests only pass `page` into documented infra helpers.
 */
export const noPageMethodsInTestsRule = defineRule({
  createOnce(context) {
    let pageFixtureScopeStack: Set<string>[] = []

    const isPageFixture = (name: string) =>
      pageFixtureScopeStack.some((scope) => scope.has(name))

    const enterFunction = (node: Fn) => {
      const names = new Set<string>()
      for (const param of node.params) {
        collectPageFixtureBindings(param, names)
      }
      pageFixtureScopeStack.push(names)
    }

    const exitFunction = () => {
      pageFixtureScopeStack.pop()
    }

    return {
      before() {
        pageFixtureScopeStack = [new Set(["page"])]
      },
      FunctionDeclaration: enterFunction,
      "FunctionDeclaration:exit": exitFunction,
      FunctionExpression: enterFunction,
      "FunctionExpression:exit": exitFunction,
      ArrowFunctionExpression: enterFunction,
      "ArrowFunctionExpression:exit": exitFunction,
      CallExpression(node) {
        const root = getMemberChainRoot(node.callee)
        if (root.type !== "Identifier" || !isPageFixture(root.name)) {
          return
        }

        const method =
          node.callee.type === "MemberExpression"
            ? context.sourceCode.getText(node.callee)
            : root.name

        if (
          method.startsWith(`${root.name}.`) &&
          ALLOWED_CALLS.has(method.slice(root.name.length + 1))
        ) {
          return
        }

        context.report({ data: { method }, messageId: "noPageMethods", node })
      },
    }
  },
  meta: {
    docs: {
      description:
        "Disallow Playwright page method calls in E2E test files (use POs/helpers instead)",
    },
    messages: {
      noPageMethods:
        "Do not call `{{method}}()` in E2E test files. Move this to the page object for that screen, then call it from the test.",
    },
    type: "problem",
  },
})
