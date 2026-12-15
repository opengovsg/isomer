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

function localNameFromBindingPattern(
  value: ESTree.BindingPattern,
): string | null {
  if (value.type === "Identifier") {
    return value.name
  }

  if (value.type === "AssignmentPattern" && value.left.type === "Identifier") {
    return value.left.name
  }

  return null
}

function forEachBareDisclosureProperty(
  pattern: ESTree.ObjectPattern,
  onMatch: (property: ESTree.BindingProperty, keyName: string) => void,
): void {
  for (const property of pattern.properties) {
    if (property.type !== "Property") {
      continue
    }

    const keyName = propertyKeyName(property.key, property.computed)
    if (keyName === null || !DISCLOSURE_RETURN_KEYS.has(keyName)) {
      continue
    }

    const localName = localNameFromBindingPattern(property.value)
    if (localName === null || localName !== keyName) {
      continue
    }

    onMatch(property, keyName)
  }
}

function isUseDisclosureCallee(
  callee: ESTree.Expression | ESTree.Super,
  useDisclosureLocalNames: ReadonlySet<string>,
): boolean {
  if (callee.type === "Identifier") {
    return useDisclosureLocalNames.has(callee.name)
  }

  if (callee.type === "MemberExpression" && !callee.computed) {
    const { property } = callee
    return property.type === "Identifier" && property.name === "useDisclosure"
  }

  return false
}

function isUseDisclosureCall(
  node: ESTree.Expression | null | undefined,
  useDisclosureLocalNames: ReadonlySet<string>,
): node is ESTree.CallExpression {
  return (
    node?.type === "CallExpression" &&
    isUseDisclosureCallee(node.callee, useDisclosureLocalNames)
  )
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
    const useDisclosureLocalNames = new Set<string>(["useDisclosure"])
    type ScopeType = ReturnType<typeof context.sourceCode.getScope>
    type VariableType = ReturnType<
      typeof context.sourceCode.getDeclaredVariables
    >[number]
    const disclosureVariables = new Set<VariableType>()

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

    function reportBareProperties(pattern: ESTree.ObjectPattern): void {
      forEachBareDisclosureProperty(pattern, (property, keyName) => {
        context.report({
          node: property,
          messageId: "renameOnDestructure",
          data: { name: keyName },
        })
      })
    }

    function inspectVariableDeclarator(node: ESTree.VariableDeclarator): void {
      const { init, id } = node

      if (!init) {
        return
      }

      if (
        isUseDisclosureCall(init, useDisclosureLocalNames) &&
        id.type === "Identifier"
      ) {
        for (const variable of context.sourceCode.getDeclaredVariables(node)) {
          disclosureVariables.add(variable)
        }
        return
      }

      if (id.type !== "ObjectPattern") {
        return
      }

      if (isUseDisclosureCall(init, useDisclosureLocalNames)) {
        reportBareProperties(id)
        return
      }

      if (init.type === "Identifier") {
        const resolved = resolveVariable(
          context.sourceCode.getScope(init),
          init.name,
        )
        if (resolved && disclosureVariables.has(resolved)) {
          reportBareProperties(id)
        }
      }
    }

    return {
      ImportDeclaration(node) {
        for (const specifier of node.specifiers) {
          if (specifier.type !== "ImportSpecifier") {
            continue
          }

          const importedName = importedBindingName(specifier.imported)
          if (importedName === "useDisclosure") {
            useDisclosureLocalNames.add(specifier.local.name)
          }
        }
      },

      VariableDeclarator: inspectVariableDeclarator,
    }
  },
})
