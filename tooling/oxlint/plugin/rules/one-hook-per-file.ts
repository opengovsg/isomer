import type { ESTree } from "@oxlint/plugins"
import { defineRule } from "@oxlint/plugins"

// React custom-hook names, same shape as Rules of Hooks: `use` plus an
// uppercase letter or digit (`useFoo`, `use2FA`). `userId` and bare `use`
// stay ordinary identifiers.
const HOOK_NAME_PATTERN = /^use[A-Z0-9]/

function isCustomHookName(name: string | undefined | null): name is string {
  return typeof name === "string" && HOOK_NAME_PATTERN.test(name)
}

interface HookExport {
  name: string
  node: ESTree.Node
}

function moduleExportName(
  node: ESTree.ModuleExportName | null | undefined,
): string | null {
  if (!node) {
    return null
  }

  if (node.type === "Identifier") {
    return node.name
  }

  if (node.type === "Literal" && typeof node.value === "string") {
    return node.value
  }

  return null
}

// Rest elements sit beside binding patterns in object and array patterns.
// `BindingPattern` itself does not include them.
type WalkablePattern = ESTree.BindingPattern | ESTree.BindingRestElement

function collectHooksFromPattern(
  pattern: WalkablePattern | null | undefined,
  hooks: HookExport[],
): void {
  if (!pattern) {
    return
  }

  switch (pattern.type) {
    case "Identifier": {
      if (isCustomHookName(pattern.name)) {
        hooks.push({ name: pattern.name, node: pattern })
      }
      return
    }
    case "ObjectPattern": {
      for (const property of pattern.properties) {
        if (property.type === "RestElement") {
          collectHooksFromPattern(property.argument, hooks)
          continue
        }

        // Keys are not bindings (`{ useFoo: notAHook }`, computed keys).
        collectHooksFromPattern(property.value, hooks)
      }
      return
    }
    case "ArrayPattern": {
      for (const element of pattern.elements) {
        collectHooksFromPattern(element, hooks)
      }
      return
    }
    case "AssignmentPattern": {
      collectHooksFromPattern(pattern.left, hooks)
      return
    }
    case "RestElement": {
      collectHooksFromPattern(pattern.argument, hooks)
      return
    }
    default:
      return
  }
}

function hooksFromExportNamedDeclaration(
  node: ESTree.ExportNamedDeclaration,
): HookExport[] {
  if (node.exportKind === "type") {
    return []
  }

  const hooks: HookExport[] = []
  const { declaration } = node

  if (declaration?.type === "FunctionDeclaration" && declaration.id) {
    const { name } = declaration.id
    if (isCustomHookName(name)) {
      hooks.push({ name, node: declaration.id })
    }
  }

  if (declaration?.type === "VariableDeclaration") {
    for (const declarator of declaration.declarations) {
      collectHooksFromPattern(declarator.id, hooks)
    }
  }

  for (const specifier of node.specifiers) {
    if (specifier.exportKind === "type") {
      continue
    }

    const exportedName = moduleExportName(specifier.exported)
    if (exportedName === null) {
      continue
    }

    // `export { useFoo as default }` — Identifier or `"default"`.
    // The hook name is the local binding, not the exported name `default`.
    const name =
      exportedName === "default"
        ? moduleExportName(specifier.local)
        : exportedName

    if (isCustomHookName(name)) {
      hooks.push({ name, node: specifier })
    }
  }

  return hooks
}

function hooksFromExportDefaultDeclaration(
  node: ESTree.ExportDefaultDeclaration,
): HookExport[] {
  const { declaration } = node

  if (
    declaration.type === "FunctionDeclaration" &&
    declaration.id &&
    isCustomHookName(declaration.id.name)
  ) {
    return [{ name: declaration.id.name, node: declaration.id }]
  }

  if (declaration.type === "Identifier" && isCustomHookName(declaration.name)) {
    return [{ name: declaration.name, node: declaration }]
  }

  return []
}

export const oneHookPerFileRule = defineRule({
  meta: {
    type: "suggestion",
    docs: {
      description: "Require at most one exported custom React hook per file.",
    },
    schema: [],
    messages: {
      multipleHooks:
        "Export only one custom hook per file (found {{hookNames}}). Move `{{hookName}}` to its own file (for example `{{suggestedFile}}`).",
    },
  },
  // Per-file state: `createOnce` would share the hook map across the whole lint run.
  create(context) {
    const exportedHooks = new Map<string, HookExport>()
    let hasLocalHookExport = false

    return {
      ExportNamedDeclaration(node) {
        const hooks = hooksFromExportNamedDeclaration(node)
        if (hooks.length === 0) {
          return
        }

        if (node.source == null) {
          hasLocalHookExport = true
        }

        for (const hook of hooks) {
          exportedHooks.set(hook.name, hook)
        }
      },
      ExportDefaultDeclaration(node) {
        const hooks = hooksFromExportDefaultDeclaration(node)
        if (hooks.length === 0) {
          return
        }

        // A default-exported hook is local, so this file is not a barrel.
        hasLocalHookExport = true

        for (const hook of hooks) {
          exportedHooks.set(hook.name, hook)
        }
      },
      "Program:exit"() {
        if (exportedHooks.size <= 1) {
          return
        }

        // Barrel files may re-export multiple hooks via `export { … } from "…"`.
        if (!hasLocalHookExport) {
          return
        }

        const hookNames = [...exportedHooks.keys()].sort()
        const hookNamesText = hookNames.join(", ")

        for (const hookName of hookNames) {
          const hook = exportedHooks.get(hookName)
          if (!hook) {
            continue
          }

          context.report({
            node: hook.node,
            messageId: "multipleHooks",
            data: {
              hookName,
              hookNames: hookNamesText,
              suggestedFile: `${hookName}.ts`,
            },
          })
        }
      },
    }
  },
})
