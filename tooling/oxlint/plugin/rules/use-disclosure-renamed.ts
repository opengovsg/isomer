import type { ESTree } from "@oxlint/plugins"
import { defineRule } from "@oxlint/plugins"

/** Keys that must be aliased when destructuring `useDisclosure()` (Chakra / design-system). */
const DISCLOSURE_RETURN_KEYS = new Set([
  "isOpen",
  "onOpen",
  "onClose",
  "onToggle",
  "isControlled",
  "getButtonProps",
  "getDisclosureProps",
])

interface PatternLike {
  properties: readonly { type: string }[]
}

interface PropertyLike {
  type: "Property"
  key: ESTree.BindingProperty["key"]
  computed: boolean
  value: ESTree.Node
}

function isPropertyLike(property: { type: string }): property is PropertyLike {
  return (
    property.type === "Property" && "key" in property && "value" in property
  )
}

function propertyKeyName(
  key: ESTree.BindingProperty["key"],
  computed: boolean,
): string | null {
  if (computed) {
    return null
  }

  if (key.type === "Identifier") {
    return key.name
  }

  if (key.type === "Literal" && typeof key.value === "string") {
    return key.value
  }

  return null
}

function localNameFromValue(value: ESTree.Node): string | null {
  if (value.type === "Identifier") {
    return value.name
  }

  if (value.type === "AssignmentPattern" && value.left.type === "Identifier") {
    return value.left.name
  }

  return null
}

function bareDisclosureKeys(pattern: PatternLike): string[] {
  const bare: string[] = []

  for (const property of pattern.properties) {
    if (!isPropertyLike(property)) {
      continue
    }

    const keyName = propertyKeyName(property.key, property.computed)
    if (keyName === null || !DISCLOSURE_RETURN_KEYS.has(keyName)) {
      continue
    }

    if (localNameFromValue(property.value) === keyName) {
      bare.push(keyName)
    }
  }

  return bare
}

function importedBindingName(imported: ESTree.ModuleExportName): string | null {
  if (imported.type === "Identifier") {
    return imported.name
  }
  if (imported.type === "Literal" && typeof imported.value === "string") {
    return imported.value
  }
  return null
}

function unwrapTypeWrappers(node: ESTree.Expression): ESTree.Expression {
  let current = node
  while (
    current.type === "TSAsExpression" ||
    current.type === "TSNonNullExpression" ||
    current.type === "TSSatisfiesExpression" ||
    current.type === "TSTypeAssertion"
  ) {
    current = current.expression
  }
  return current
}

export const useDisclosureRenamedRule = defineRule({
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Require descriptive aliases when destructuring keys returned by useDisclosure().",
    },
    schema: [],
    messages: {
      renameOnDestructure:
        "Rename `{{name}}` when destructuring `useDisclosure()` (for example `{{name}}: isExampleModalOpen`).",
    },
  },
  create(context) {
    const { sourceCode } = context
    type ScopeType = ReturnType<typeof sourceCode.getScope>
    type VariableType = ReturnType<
      typeof sourceCode.getDeclaredVariables
    >[number]

    const importedUseDisclosureNames = new Set<string>(["useDisclosure"])
    const disclosureVariables = new Set<VariableType>()
    const deferredIdentifierSources: {
      pattern: PatternLike
      reportNode: ESTree.Node
      name: string
      scope: ScopeType
    }[] = []

    function resolveVariable(
      scope: ScopeType,
      name: string,
    ): VariableType | null {
      let current: ScopeType | null = scope
      while (current) {
        const variable = current.set.get(name)
        if (variable) {
          return variable
        }
        current = current.upper
      }
      return null
    }

    function isUseDisclosureCallee(
      callee: ESTree.Expression | ESTree.Super,
    ): boolean {
      if (callee.type === "Identifier") {
        const variable = resolveVariable(
          sourceCode.getScope(callee),
          callee.name,
        )
        const shadowedByLocal =
          variable !== null &&
          variable.defs.some(
            (definition) => definition.type !== "ImportBinding",
          )
        if (shadowedByLocal) {
          return false
        }
        return importedUseDisclosureNames.has(callee.name)
      }

      if (callee.type === "MemberExpression" && !callee.computed) {
        const { property } = callee
        return (
          property.type === "Identifier" && property.name === "useDisclosure"
        )
      }

      return false
    }

    function isUseDisclosureCall(node: ESTree.Expression): boolean {
      const expression = unwrapTypeWrappers(node)
      return (
        expression.type === "CallExpression" &&
        isUseDisclosureCallee(expression.callee)
      )
    }

    function reportBareProperties(
      pattern: PatternLike,
      reportNode: ESTree.Node,
    ): void {
      for (const keyName of bareDisclosureKeys(pattern)) {
        context.report({
          node: reportNode,
          messageId: "renameOnDestructure",
          data: { name: keyName },
        })
      }
    }

    function deferIdentifierSource(
      pattern: PatternLike,
      reportNode: ESTree.Node,
      source: ESTree.Expression,
    ): void {
      const expression = unwrapTypeWrappers(source)
      if (expression.type !== "Identifier") {
        return
      }
      deferredIdentifierSources.push({
        pattern,
        reportNode,
        name: expression.name,
        scope: sourceCode.getScope(expression),
      })
    }

    return {
      Program(node) {
        for (const statement of node.body) {
          if (statement.type !== "ImportDeclaration") {
            continue
          }
          for (const specifier of statement.specifiers) {
            if (specifier.type !== "ImportSpecifier") {
              continue
            }
            if (importedBindingName(specifier.imported) === "useDisclosure") {
              importedUseDisclosureNames.add(specifier.local.name)
            }
          }
        }
      },

      VariableDeclarator(node) {
        const { init, id } = node
        if (!init) {
          return
        }

        if (id.type === "Identifier") {
          if (isUseDisclosureCall(init)) {
            for (const variable of sourceCode.getDeclaredVariables(node)) {
              disclosureVariables.add(variable)
            }
          }
          return
        }

        if (id.type !== "ObjectPattern") {
          return
        }

        if (isUseDisclosureCall(init)) {
          reportBareProperties(id, node)
          return
        }

        deferIdentifierSource(id, node, init)
      },

      AssignmentExpression(node) {
        if (node.operator !== "=") {
          return
        }

        if (node.left.type === "Identifier") {
          if (isUseDisclosureCall(node.right)) {
            const variable = resolveVariable(
              sourceCode.getScope(node.left),
              node.left.name,
            )
            if (variable) {
              disclosureVariables.add(variable)
            }
          }
          return
        }

        if (node.left.type !== "ObjectPattern") {
          return
        }

        if (isUseDisclosureCall(node.right)) {
          reportBareProperties(node.left, node)
          return
        }

        deferIdentifierSource(node.left, node, node.right)
      },

      "Program:exit"() {
        for (const source of deferredIdentifierSources) {
          const variable = resolveVariable(source.scope, source.name)
          if (variable && disclosureVariables.has(variable)) {
            reportBareProperties(source.pattern, source.reportNode)
          }
        }
      },
    }
  },
})
