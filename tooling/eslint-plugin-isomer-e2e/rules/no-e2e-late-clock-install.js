import { getName, isFunction } from "./ast.js"

const NAVIGATION_METHODS = new Set([
  "goBack",
  "goForward",
  "goto",
  "reload",
  "setContent",
])

/** @param {import('estree').CallExpression} call */
const calleeNamesInnermostFirst = (call) => {
  const names = []
  let callee = call.callee

  while (callee.type === "MemberExpression") {
    names.push(getName(callee) ?? "")
    callee = callee.object
  }

  if (callee.type === "Identifier") {
    names.push(callee.name)
  }

  return names
}

const getCallbackCall = (fn) => {
  const { parent } = fn

  return parent.type === "CallExpression" && parent.arguments.includes(fn)
    ? parent
    : null
}

const isDescribeCallback = (fn) => {
  const call = getCallbackCall(fn)

  return call !== null && calleeNamesInnermostFirst(call).includes("describe")
}

/** @returns {"beforeAll" | "beforeEach" | null} */
const getHookKind = (call) => {
  const [name] = calleeNamesInnermostFirst(call)

  return name === "beforeAll" || name === "beforeEach" ? name : null
}

const isClockInstall = ({ callee }) =>
  callee.type === "MemberExpression" &&
  getName(callee) === "install" &&
  callee.object.type === "MemberExpression" &&
  getName(callee.object) === "clock"

const getNavigationMethod = ({ callee }) => {
  const method = callee.type === "MemberExpression" ? getName(callee) : null

  return method !== null && NAVIGATION_METHODS.has(method) ? method : null
}

const getStatements = (block) => {
  if (block.type === "Program") {
    return block.body
  }

  return block.body?.type === "BlockStatement" ? block.body.body : []
}

const getHookCalls = (block) => {
  const hooks = []

  for (const statement of getStatements(block)) {
    if (
      statement.type === "ExpressionStatement" &&
      statement.expression.type === "CallExpression"
    ) {
      const call = statement.expression
      const fn = call.arguments.at(-1)
      const kind = getHookKind(call)

      if (kind !== null && fn !== undefined && isFunction(fn)) {
        hooks.push({ call, fn, kind })
      }
    }
  }

  return hooks
}

const runsBefore = (hook, own, ownKind, sameBlock) => {
  const declaredEarlier = !sameBlock || hook.call.start < own.start

  if (ownKind === null) {
    return true
  }

  if (ownKind === "beforeAll") {
    return hook.kind === "beforeAll" && declaredEarlier
  }

  return hook.kind === "beforeAll" || declaredEarlier
}

const getAncestors = (node) => {
  const ancestors = []

  for (let current = node.parent; current; current = current.parent) {
    ancestors.push(current)
  }

  return ancestors
}

const runsInline = (navigation, scope) => {
  for (const ancestor of getAncestors(navigation.node)) {
    if (ancestor === scope) {
      return true
    }

    if (isFunction(ancestor) && getCallbackCall(ancestor) === null) {
      return false
    }
  }

  return false
}

const getOutermostNonDescribeFunction = (node) => {
  let scope = null

  for (const ancestor of getAncestors(node)) {
    if (isFunction(ancestor)) {
      if (isDescribeCallback(ancestor)) {
        break
      }

      scope = ancestor
    }
  }

  return scope
}

const getPrecedingHooks = (scope, own) => {
  const ownKind = getHookKind(own)
  const hooks = []
  let sameBlock = true

  for (const ancestor of getAncestors(scope)) {
    if (
      ancestor.type === "Program" ||
      (isFunction(ancestor) && isDescribeCallback(ancestor))
    ) {
      for (const hook of getHookCalls(ancestor)) {
        if (hook.fn !== scope && runsBefore(hook, own, ownKind, sameBlock)) {
          hooks.push(hook)
        }
      }

      sameBlock = false
    }
  }

  return hooks
}

/**
 * Require `clock.install()` before the first navigation. Ported from
 * opengovsg/starter-kit's `acme/no-e2e-late-clock-install`.
 *
 * @type {import('eslint').Rule.RuleModule}
 */
export const noE2eLateClockInstall = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Require `clock.install()` before the first navigation in e2e tests.",
    },
    messages: {
      afterHookNavigation:
        "A `{{hook}}` hook already navigates with `{{method}}()`, so this `clock.install()` is too late. Install the clock in that hook, before the navigation.",
      afterNavigation:
        "`clock.install()` runs after `{{method}}()`, so the loaded page keeps the real clock. Install the clock before the first navigation.",
    },
    schema: [],
  },
  create(context) {
    const navigations = []
    const installs = []

    const findNavigation = (scope, before = Number.POSITIVE_INFINITY) =>
      navigations.find(
        (navigation) =>
          navigation.node.start < before && runsInline(navigation, scope),
      )

    const check = (install) => {
      const scope = getOutermostNonDescribeFunction(install)

      if (scope === null) {
        return
      }

      const navigation = findNavigation(scope, install.start)

      if (navigation !== undefined) {
        context.report({
          node: install,
          messageId: "afterNavigation",
          data: { method: navigation.method },
        })

        return
      }

      const own = getCallbackCall(scope)

      if (own === null) {
        return
      }

      for (const hook of getPrecedingHooks(scope, own)) {
        const hookNavigation = findNavigation(hook.fn)

        if (hookNavigation !== undefined) {
          context.report({
            node: install,
            messageId: "afterHookNavigation",
            data: { hook: hook.kind, method: hookNavigation.method },
          })

          return
        }
      }
    }

    return {
      CallExpression(node) {
        const method = getNavigationMethod(node)

        if (method !== null) {
          navigations.push({ method, node })
        } else if (isClockInstall(node)) {
          installs.push(node)
        }
      },
      "Program:exit"() {
        for (const install of installs) {
          check(install)
        }
      },
    }
  },
}
