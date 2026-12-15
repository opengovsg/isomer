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
  "concurrent",
])

type TestFunction = ESTree.ArrowFunctionExpression | ESTree.Function

interface RuleOptions {
  minStatements: number
}

const DEFAULT_OPTIONS: RuleOptions = {
  minStatements: 2,
}

function resolveOptions(options: readonly unknown[] | undefined): RuleOptions {
  const [raw] = options ?? []
  if (raw == null || typeof raw !== "object") {
    return DEFAULT_OPTIONS
  }

  const minStatements = (raw as { minStatements?: unknown }).minStatements
  if (
    typeof minStatements === "number" &&
    Number.isInteger(minStatements) &&
    minStatements >= 1
  ) {
    return { minStatements }
  }

  return DEFAULT_OPTIONS
}

function isItOrTestIdentifier(node: ESTree.Expression | ESTree.Super): boolean {
  return (
    node.type === "Identifier" && (node.name === "it" || node.name === "test")
  )
}

function isDirectTestCallee(callee: ESTree.Expression | ESTree.Super): boolean {
  if (isItOrTestIdentifier(callee)) {
    return true
  }

  if (callee.type !== "MemberExpression" || callee.computed) {
    return false
  }

  if (callee.property.type !== "Identifier") {
    return false
  }

  return (
    TEST_CALLEE_MODIFIERS.has(callee.property.name) &&
    isItOrTestIdentifier(callee.object)
  )
}

function isTestEachCallee(callee: ESTree.Expression | ESTree.Super): boolean {
  if (callee.type !== "MemberExpression" || callee.computed) {
    return false
  }

  if (
    callee.property.type !== "Identifier" ||
    callee.property.name !== "each"
  ) {
    return false
  }

  return isItOrTestIdentifier(callee.object)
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

  if (isDirectTestCallee(callee)) {
    return getCallbackFromArguments(node.arguments)
  }

  if (callee.type === "CallExpression" && isTestEachCallee(callee.callee)) {
    return getCallbackFromArguments(node.arguments)
  }

  return null
}

function countStatements(callback: TestFunction): number {
  const { body } = callback

  if (body == null) {
    return 0
  }

  if (body.type === "BlockStatement") {
    return body.body.length
  }

  return 1
}

function commentText(raw: string): string {
  const withoutBlock = raw.replace(/^\*/, "").replace(/\*$/, "")
  return withoutBlock.replace(/^\s*\/\/\s?/, "").trim()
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
  for (const segment of content.split("/")) {
    const phase = phaseFromSegment(segment)
    if (phase) {
      phases.push(phase)
    }
  }
  return phases
}

function collectMarkerPhases(comments: { value: string }[]): AaaPhase[] {
  const phases: AaaPhase[] = []
  for (const comment of comments) {
    phases.push(...phasesFromComment(comment.value))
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
        "Require Arrange / Act / Assert comment markers in non-trivial test bodies.",
    },
    schema: [
      {
        type: "object",
        properties: {
          minStatements: {
            type: "integer",
            minimum: 1,
          },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      missingMarkers:
        "Add Arrange / Act / Assert comments to this test body (see tests-arrange-act-assert convention).",
      markerOrder:
        "AAA markers must appear in Arrange → Act → Assert order (found {{phases}}).",
    },
  },
  create(context) {
    const options = resolveOptions(context.options)

    return {
      CallExpression(node) {
        const callback = getTestCallback(node)
        if (!callback) {
          return
        }

        if (countStatements(callback) <= options.minStatements) {
          return
        }

        const sourceCode = context.getSourceCode()
        const comments = sourceCode.getCommentsInside(callback)
        const phases = collectMarkerPhases(comments)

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
