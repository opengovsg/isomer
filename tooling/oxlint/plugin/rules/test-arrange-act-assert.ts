import type { ESTree } from "@oxlint/plugins"
import { defineRule } from "@oxlint/plugins"

type AaaPhase = "arrange" | "act" | "assert"

const PHASE_RANK: Record<AaaPhase, number> = {
  arrange: 0,
  act: 1,
  assert: 2,
}

const PHASE_LABEL: Record<AaaPhase, string> = {
  arrange: "Arrange",
  act: "Act",
  assert: "Assert",
}

const TEST_CALLEE_MODIFIERS = new Set([
  "only",
  "skip",
  "todo",
  "fails",
  "fail",
  "fixme",
  "concurrent",
])

type TestFunction = ESTree.ArrowFunctionExpression | ESTree.Function

function isItOrTestIdentifier(node: ESTree.Expression | ESTree.Super): boolean {
  return (
    node.type === "Identifier" && (node.name === "it" || node.name === "test")
  )
}

function resolvesToItOrTest(callee: ESTree.Expression | ESTree.Super): boolean {
  let current: ESTree.Expression | ESTree.Super = callee

  while (current.type === "MemberExpression" && !current.computed) {
    if (current.property.type !== "Identifier") {
      return false
    }

    const name = current.property.name
    if (name === "each" || TEST_CALLEE_MODIFIERS.has(name)) {
      current = current.object
      continue
    }

    return false
  }

  return isItOrTestIdentifier(current)
}

function isTestEachMember(
  expression: ESTree.Expression | ESTree.Super,
): boolean {
  if (expression.type !== "MemberExpression" || expression.computed) {
    return false
  }

  if (
    expression.property.type !== "Identifier" ||
    expression.property.name !== "each"
  ) {
    return false
  }

  return resolvesToItOrTest(expression.object)
}

function isTestInvokeCallee(callee: ESTree.Expression | ESTree.Super): boolean {
  if (callee.type === "TaggedTemplateExpression") {
    return isTestEachMember(callee.tag)
  }

  return resolvesToItOrTest(callee)
}

function isParameterizedTestFactoryCall(
  callee: ESTree.Expression | ESTree.Super,
): boolean {
  if (callee.type !== "CallExpression") {
    return false
  }

  return isTestEachMember(callee.callee)
}

function getCallbackFromArguments(
  args: ESTree.CallExpression["arguments"],
): TestFunction | null {
  for (let index = args.length - 1; index >= 0; index -= 1) {
    const arg = args[index]
    if (arg?.type === "SpreadElement") {
      continue
    }
    if (
      arg?.type === "FunctionExpression" ||
      arg?.type === "ArrowFunctionExpression"
    ) {
      return arg
    }
  }

  return null
}

function getTestCallback(node: ESTree.CallExpression): TestFunction | null {
  const { callee } = node

  if (isTestInvokeCallee(callee)) {
    return getCallbackFromArguments(node.arguments)
  }

  if (isParameterizedTestFactoryCall(callee)) {
    return getCallbackFromArguments(node.arguments)
  }

  return null
}

function commentText(raw: string): string {
  const lines = raw.split("\n").map((line) => {
    let current = line.trim()
    if (current.startsWith("*")) {
      current = current.slice(1).trimStart()
    }
    return current.replace(/^\s*\/\/\s?/, "").trim()
  })

  return lines.filter((line) => line.length > 0).join(" ")
}

function phaseFromSegment(segment: string): AaaPhase | null {
  const trimmed = segment.trim()
  if (/^Arrange\b/.test(trimmed)) {
    return "arrange"
  }
  if (/^Assert\b/.test(trimmed)) {
    return "assert"
  }
  if (/^Act\b/.test(trimmed)) {
    return "act"
  }
  return null
}

function phasesFromComment(rawValue: string): AaaPhase[] {
  const content = commentText(rawValue)
  if (content.length === 0) {
    return []
  }

  const phases: AaaPhase[] = []
  for (const segment of content.split(/\s*[/+&]\s*/)) {
    const phase = phaseFromSegment(segment)
    if (phase) {
      phases.push(phase)
    }
  }
  return phases
}

function markersInOrder(phases: AaaPhase[]): boolean {
  let lastRank = -1
  for (const phase of phases) {
    const rank = PHASE_RANK[phase]
    if (rank < lastRank) {
      return false
    }
    lastRank = rank
  }
  return true
}

export const testArrangeActAssertRule = defineRule({
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Require Arrange / Act / Assert comment markers in vitest and playwright test callbacks.",
    },
    schema: [],
    messages: {
      missingMarkers:
        "Add Arrange / Act / Assert comments to this test body (for example `// Arrange / Act` and `// Assert`).",
      markerOrder:
        "AAA markers must appear in Arrange → Act → Assert order (found {{phases}}).",
    },
  },
  create(context) {
    const { sourceCode } = context

    function collectMarkerPhases(callback: TestFunction): AaaPhase[] {
      const phases: AaaPhase[] = []
      const body = callback.body

      if (body?.type === "BlockStatement") {
        for (const statement of body.body) {
          for (const comment of sourceCode.getCommentsBefore(statement)) {
            phases.push(...phasesFromComment(comment.value))
          }
        }
        return phases
      }

      if (body) {
        for (const comment of sourceCode.getCommentsBefore(body)) {
          phases.push(...phasesFromComment(comment.value))
        }
      }

      return phases
    }

    return {
      CallExpression(node) {
        const callback = getTestCallback(node)
        if (!callback) {
          return
        }

        const phases = collectMarkerPhases(callback)

        if (phases.length === 0) {
          context.report({
            node: callback,
            messageId: "missingMarkers",
          })
          return
        }

        if (!markersInOrder(phases)) {
          context.report({
            node: callback,
            messageId: "markerOrder",
            data: {
              phases: phases.map((phase) => PHASE_LABEL[phase]).join(" → "),
            },
          })
        }
      },
    }
  },
})
