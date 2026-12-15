import type { ESTree } from "@oxlint/plugins"
import { defineRule } from "@oxlint/plugins"

const ALIAS_FEATURE_IMPORT = /^~\/features\/([^/]+)(?:\/(.*))?$/

interface RuleOptions {
  allowIndexImports?: boolean
}

function normalizedPath(filePath: string): string {
  return filePath.replaceAll("\\", "/")
}

function ownerFeatureFromPath(physicalFilename: string): string | null {
  const normalized = normalizedPath(physicalFilename)
  const featuresIdx = normalized.indexOf("/src/features/")
  if (featuresIdx === -1) {
    return null
  }

  const afterFeatures = normalized.slice(featuresIdx + "/src/features/".length)
  const slashIdx = afterFeatures.indexOf("/")
  if (slashIdx === -1) {
    return null
  }

  return afterFeatures.slice(0, slashIdx)
}

function parseAliasFeatureImport(
  source: string,
): { feature: string; subpath: string } | null {
  const match = ALIAS_FEATURE_IMPORT.exec(source)
  if (!match) {
    return null
  }

  return {
    feature: match[1] ?? "",
    subpath: match[2] ?? "",
  }
}

function isFeatureIndexSubpath(subpath: string): boolean {
  if (subpath === "") {
    return true
  }

  if (subpath === "index") {
    return true
  }

  return /^index\.(?:[mc]?[jt]s|[mc]?tsx)$/.test(subpath)
}

function dirnamePosix(filePath: string): string {
  const normalized = normalizedPath(filePath)
  const lastSlash = normalized.lastIndexOf("/")
  return lastSlash === -1 ? normalized : normalized.slice(0, lastSlash)
}

function resolvePosix(baseDir: string, source: string): string {
  const segments = normalizedPath(`${baseDir}/${source}`).split("/")
  const resolved: string[] = []

  for (const segment of segments) {
    if (segment === "" || segment === ".") {
      continue
    }
    if (segment === "..") {
      resolved.pop()
      continue
    }
    resolved.push(segment)
  }

  return `/${resolved.join("/")}`
}

function targetFeatureFromRelativeImport(
  source: string,
  physicalFilename: string,
): string | null {
  if (!source.startsWith(".")) {
    return null
  }

  const resolved = resolvePosix(dirnamePosix(physicalFilename), source)
  const featuresIdx = resolved.indexOf("/src/features/")
  if (featuresIdx === -1) {
    return null
  }

  const afterFeatures = resolved.slice(featuresIdx + "/src/features/".length)
  const slashIdx = afterFeatures.indexOf("/")
  if (slashIdx === -1) {
    return afterFeatures.length > 0 ? afterFeatures : null
  }

  return afterFeatures.slice(0, slashIdx)
}

type ModuleImportNode =
  | ESTree.ImportDeclaration
  | ESTree.ExportNamedDeclaration
  | ESTree.ExportAllDeclaration
  | ESTree.ImportExpression

function importSourceLiteral(node: ModuleImportNode): string | null {
  if (node.type === "ImportExpression") {
    if (
      node.source.type === "Literal" &&
      typeof node.source.value === "string"
    ) {
      return node.source.value
    }
    return null
  }

  if (node.source == null || node.source.type !== "Literal") {
    return null
  }

  return typeof node.source.value === "string" ? node.source.value : null
}

function shouldSkipAsIndexImport(
  allowIndexImports: boolean,
  aliasSubpath: string | null,
): boolean {
  if (!allowIndexImports || aliasSubpath === null) {
    return false
  }

  return isFeatureIndexSubpath(aliasSubpath)
}

export const noCrossFeatureImportsRule = defineRule({
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Disallow imports from another feature folder under apps/studio/src/features.",
    },
    schema: [
      {
        type: "object",
        properties: {
          allowIndexImports: {
            type: "boolean",
          },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      crossFeatureImport:
        "Feature `{{ownerFeature}}` must not import from feature `{{targetFeature}}` via `{{importPath}}`. Lift shared code to `~/hooks`, `~/components`, `~/lib`, or `~/utils` (see `features/AGENTS.md`).",
    },
  },
  create(context) {
    const physicalFilename = context.physicalFilename
    const ownerFeature = ownerFeatureFromPath(physicalFilename)

    if (ownerFeature === null) {
      return {}
    }

    const options = (context.options[0] ?? {}) as RuleOptions
    const allowIndexImports = options.allowIndexImports === true

    function checkImportSource(node: ESTree.Node, source: string): void {
      const aliasTarget = parseAliasFeatureImport(source)
      if (aliasTarget) {
        if (aliasTarget.feature === ownerFeature) {
          return
        }

        if (shouldSkipAsIndexImport(allowIndexImports, aliasTarget.subpath)) {
          return
        }

        context.report({
          node,
          messageId: "crossFeatureImport",
          data: {
            ownerFeature,
            targetFeature: aliasTarget.feature,
            importPath: source,
          },
        })
        return
      }

      const relativeTarget = targetFeatureFromRelativeImport(
        source,
        physicalFilename,
      )
      if (relativeTarget === null || relativeTarget === ownerFeature) {
        return
      }

      context.report({
        node,
        messageId: "crossFeatureImport",
        data: {
          ownerFeature,
          targetFeature: relativeTarget,
          importPath: source,
        },
      })
    }

    function visitModuleSpecifier(node: ESTree.Node): void {
      const source = importSourceLiteral(
        node as
          | ESTree.ImportDeclaration
          | ESTree.ExportNamedDeclaration
          | ESTree.ExportAllDeclaration
          | ESTree.ImportExpression,
      )
      if (source === null) {
        return
      }

      checkImportSource(node, source)
    }

    return {
      ImportDeclaration: visitModuleSpecifier,
      ExportNamedDeclaration(node) {
        if (node.source == null) {
          return
        }
        visitModuleSpecifier(node)
      },
      ExportAllDeclaration: visitModuleSpecifier,
      ImportExpression: visitModuleSpecifier,
    }
  },
})
