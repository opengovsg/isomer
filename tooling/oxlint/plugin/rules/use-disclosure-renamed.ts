import type { ESTree } from "@oxlint/plugins"
import { defineRule } from "@oxlint/plugins"

const DISCLOSURE_FIELDS = new Set(["isOpen", "onOpen", "onClose"])

function isUseDisclosureCall(
  node: ESTree.Expression | null | undefined,
): node is ESTree.CallExpression {
  if (node?.type !== "CallExpression") {
    return false
  }

  const { callee } = node
  return callee.type === "Identifier" && callee.name === "useDisclosure"
}

type ObjectProperty = Extract<
  ESTree.ObjectPattern["properties"][number],
  { type: "Property" }
>

function bareDisclosureBindings(
  pattern: ESTree.ObjectPattern,
): ObjectProperty[] {
  const bare: ObjectProperty[] = []

  for (const property of pattern.properties) {
    if (property.type !== "Property") {
      continue
    }

    if (property.computed) {
      continue
    }

    const keyName =
      property.key.type === "Identifier"
        ? property.key.name
        : property.key.type === "Literal" &&
            typeof property.key.value === "string"
          ? property.key.value
          : null

    if (keyName === null || !DISCLOSURE_FIELDS.has(keyName)) {
      continue
    }

    if (
      property.shorthand &&
      property.value.type === "Identifier" &&
      property.value.name === keyName
    ) {
      bare.push(property)
    }
  }

  return bare
}

export const useDisclosureRenamedRule = defineRule({
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Require aliasing isOpen, onOpen, and onClose when destructuring useDisclosure().",
    },
    schema: [],
    messages: {
      renameOnDestructure:
        "Rename `{{name}}` when destructuring `useDisclosure()` (for example `{{name}}: isExampleModalOpen`).",
    },
  },
  create(context) {
    return {
      VariableDeclarator(node) {
        if (
          node.id.type !== "ObjectPattern" ||
          !isUseDisclosureCall(node.init)
        ) {
          return
        }

        for (const property of bareDisclosureBindings(node.id)) {
          if (property.key.type !== "Identifier") {
            continue
          }
          const { name } = property.key

          context.report({
            node: property,
            messageId: "renameOnDestructure",
            data: {
              name,
            },
          })
        }
      },
    }
  },
})
