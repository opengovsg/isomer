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
  "runIf",
  "skipIf",
])

const PLAYWRIGHT_ANNOTATION_MODIFIERS = new Set(["skip", "fixme", "fail"])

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

function terminalModifierName(
  callee: ESTree.Expression | ESTree.Super,
): string | null {
  if (callee.type === "MemberExpression" && !callee.computed) {
    if (callee.property.type === "Identifier") {
      return callee.property.name
    }
  }
  return null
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

function isConditionalTestFactoryMember(
  expression: ESTree.Expression | ESTree.Super,
): boolean {
  if (expression.type !== "MemberExpression" || expression.computed) {
    return false
  }

  if (expression.property.type !== "Identifier") {
    return false
  }

  const name = expression.property.name
  if (name !== "runIf" && name !== "skipIf") {
    return false
  }

  return isItOrTestIdentifier(expression.object)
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

  return (
    isTestEachMember(callee.callee) ||
    isConditionalTestFactoryMember(callee.callee)
  )
}

function isPlaywrightConditionAnnotation(node: ESTree.CallExpression): boolean {
  const modifier = terminalModifierName(node.callee)
  if (modifier === null || !PLAYWRIGHT_ANNOTATION_MODIFIERS.has(modifier)) {
    return false
  }

  if (!resolvesToItOrTest(node.callee)) {
    return false
  }

  const [first] = node.arguments
  return (
    first?.type === "FunctionExpression" ||
    first?.type === "ArrowFunctionExpression"
  )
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
  if (isPlaywrightConditionAnnotation(node)) {
    return null
  }

  const { callee } = node

  if (isTestInvokeCallee(callee)) {
    return getCallbackFromArguments(node.arguments)
  }

  if (isParameterizedTestFactoryCall(callee)) {
    return getCallbackFromArguments(node.arguments)
  }

  return null
}

function normalizeCommentLine(line: string): string {
  let current = line.trim()
  if (current.startsWith("*")) {
    current = current.slice(1).trimStart()
  }
  return current.replace(/^\s*\/\/\s?/, "").trim()
}

function commentLines(raw: string): string[] {
  return raw
    .split("\n")
    .map(normalizeCommentLine)
    .filter((line) => line.length > 0)
}

function phaseFromSegment(segment: string): AaaPhase | null {
  const match = /^(Arrange|Act|Assert)\b(.*)$/.exec(segment.trim())
  if (!match) {
    return null
  }

  const rest = (match[2] ?? "").trim()
  // "Assert the code" and "Assert-style" are not markers.
  // "Assert:", "Assert —", "Assert (...)", and "Act - note" are.
  if (rest !== "" && !/^(?:[:—–(]|-\s)/.test(rest)) {
    return null
  }

  switch (match[1]) {
    case "Arrange":
      return "arrange"
    case "Assert":
      return "assert"
    default:
      return "act"
  }
}

function phasesFromComment(rawValue: string): AaaPhase[] {
  const phases: AaaPhase[] = []

  for (const line of commentLines(rawValue)) {
    for (const segment of line.split(/\s*[/+&]\s*/)) {
      const phase = phaseFromSegment(segment)
      if (phase) {
        phases.push(phase)
      }
    }
  }

  return phases
}

function hasBlankLineBetween(
  source: string,
  from: number,
  to: number,
): boolean {
  return /\n[ \t]*\n/.test(source.slice(from, to))
}

function hasBlankLineImmediatelyAbove(
  source: string,
  position: number,
): boolean {
  const lineStart = source.lastIndexOf("\n", position - 1) + 1
  if (lineStart === 0) {
    return false
  }

  const prevNewline = lineStart - 1
  const prevLineStart = source.lastIndexOf("\n", prevNewline - 1) + 1
  return source.slice(prevLineStart, prevNewline).trim() === ""
}

// A later marker needs a blank line above it, or above the note comments
// attached to it. Notes are the parsed comments directly above the marker,
// including a block comment whose interior lines have no leading star.
function attachedNoteStart(
  source: string,
  comments: ESTree.Comment[],
  index: number,
): number {
  const marker = comments[index]
  let start = marker?.start ?? 0

  for (let cursor = index - 1; cursor >= 0; cursor -= 1) {
    const note = comments[cursor]
    const next = comments[cursor + 1]
    if (!note || !next || phasesFromComment(note.value).length > 0) {
      break
    }
    if (hasBlankLineBetween(source, note.end, next.start)) {
      break
    }
    start = note.start
  }

  return start
}

function markersInOrder(phases: AaaPhase[]): boolean {
  let lastRank = -1
  for (const phase of phases) {
    const rank = PHASE_RANK[phase]
    // A finished Assert may start another cycle at Arrange or Act
    // (Act → Assert → Act → Assert). Within a cycle, rank only stays or rises.
    if (rank < lastRank && lastRank !== PHASE_RANK.assert) {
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
        "AAA markers must stay in Arrange → Act → Assert order within a cycle (found {{phases}}). After Assert, another cycle may start with Arrange or Act.",
      markerBlankLine:
        "Remove the blank line after this Arrange / Act / Assert comment so it sits on the line directly above the code it marks.",
      markerLeadingBlank:
        "Add a blank line above this Arrange / Act / Assert comment.",
    },
  },
  create(context) {
    const { sourceCode } = context

    function commentGroups(callback: TestFunction): {
      comments: ESTree.Comment[]
      followingStart: number
    }[] {
      const body = callback.body

      if (body?.type === "BlockStatement") {
        if (body.body.length === 0) {
          return [
            {
              comments: sourceCode.getCommentsInside(body),
              followingStart: body.end,
            },
          ]
        }

        return body.body.map((statement) => ({
          comments: sourceCode.getCommentsBefore(statement),
          followingStart: statement.start,
        }))
      }

      if (body) {
        return [
          {
            comments: sourceCode.getCommentsBefore(body),
            followingStart: body.start,
          },
        ]
      }

      return []
    }

    return {
      CallExpression(node) {
        const callback = getTestCallback(node)
        if (!callback) {
          return
        }

        const source = sourceCode.getText()
        const phases: AaaPhase[] = []
        for (const group of commentGroups(callback)) {
          const { comments } = group
          for (let index = 0; index < comments.length; index += 1) {
            const comment = comments[index]
            const phasesInComment = comment
              ? phasesFromComment(comment.value)
              : []
            if (!comment || phasesInComment.length === 0) {
              continue
            }

            if (
              phases.length > 0 &&
              !hasBlankLineImmediatelyAbove(
                source,
                attachedNoteStart(source, comments, index),
              )
            ) {
              context.report({
                loc: comment.loc,
                messageId: "markerLeadingBlank",
              })
            }

            phases.push(...phasesInComment)

            const nextComment = comments[index + 1]
            const nextIsMarker =
              nextComment !== undefined &&
              phasesFromComment(nextComment.value).length > 0
            const nextStart = nextComment?.start ?? group.followingStart
            // A blank line is required before a later marker. It is only an
            // error when it separates this marker from the code it marks.
            if (
              !nextIsMarker &&
              hasBlankLineBetween(source, comment.end, nextStart)
            ) {
              context.report({
                loc: comment.loc,
                messageId: "markerBlankLine",
              })
            }
          }
        }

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
