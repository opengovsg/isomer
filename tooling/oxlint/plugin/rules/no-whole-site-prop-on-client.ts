import type { ESTree } from "@oxlint/plugins"
import { defineRule } from "@oxlint/plugins"

const SITE_PROP = "site"

type NodeWithParent = ESTree.Node & { parent?: ESTree.Node | null }
type ObjectPatternProperty = Extract<
  ESTree.ObjectPattern["properties"][number],
  { type: "Property" }
>

type TypeNode = ESTree.TSPropertySignature["typeAnnotation"] extends
  | (infer Annotation)
  | undefined
  ? Annotation extends { typeAnnotation: infer Inner }
    ? Inner
    : ESTree.Node
  : ESTree.Node

type LintContext = {
  report: (descriptor: {
    node: ESTree.Node
    messageId: "wholeSiteProp"
  }) => void
}

type AnyFunction =
  | ESTree.ArrowFunctionExpression
  | (ESTree.Node & { params: ESTree.Node[] })

function isUseClientDirective(stmt: ESTree.Statement): boolean {
  return (
    stmt.type === "ExpressionStatement" &&
    stmt.expression.type === "Literal" &&
    stmt.expression.value === "use client"
  )
}

function programHasUseClient(body: ESTree.Statement[]): boolean {
  return body.some(isUseClientDirective)
}

function propertyKeyName(key: ESTree.Node | null | undefined): string | null {
  if (!key) {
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

function typeReferenceParams(
  typeNode: ESTree.TSTypeReference,
): TypeNode[] | undefined {
  const withParams = typeNode as ESTree.TSTypeReference & {
    typeParameters?: { params: TypeNode[] }
    typeArguments?: { params: TypeNode[] }
  }
  return withParams.typeParameters?.params ?? withParams.typeArguments?.params
}

function typeNodeIncludesSiteKey(typeNode: TypeNode): boolean {
  switch (typeNode.type) {
    case "TSLiteralType": {
      return (
        typeNode.literal.type === "Literal" &&
        typeNode.literal.value === SITE_PROP
      )
    }
    case "TSUnionType": {
      return typeNode.types.some(typeNodeIncludesSiteKey)
    }
    case "TSTypeReference": {
      const name =
        typeNode.typeName.type === "Identifier" ? typeNode.typeName.name : null
      if (name === "Omit") {
        return false
      }
      if (name === "Pick") {
        const params = typeReferenceParams(typeNode)
        if (!params || params.length < 2) {
          return false
        }
        const keys = params[1]
        return keys ? typeNodeIncludesSiteKey(keys) : false
      }
      if (name === "IsomerSiteProps") {
        return true
      }
      return false
    }
    case "TSTypeLiteral":
      return false
    default:
      return false
  }
}

function paramTypeIncludesWholeSite(param: ESTree.Node): boolean {
  if (param.type !== "Identifier" && param.type !== "ObjectPattern") {
    return false
  }
  const annotation = (param as { typeAnnotation?: ESTree.TSTypeAnnotation })
    .typeAnnotation
  if (!annotation) {
    return false
  }
  return typeNodeIncludesSiteKey(annotation.typeAnnotation as TypeNode)
}

function isWholeSitePropSignature(node: ESTree.TSPropertySignature): boolean {
  if (propertyKeyName(node.key) !== SITE_PROP) {
    return false
  }
  if (!node.typeAnnotation) {
    return true
  }
  return typeNodeIncludesSiteKey(node.typeAnnotation.typeAnnotation)
}

function isPickedFieldsDestructuring(value: ESTree.Node): boolean {
  if (value.type === "AssignmentPattern") {
    return isPickedFieldsDestructuring(value.left)
  }
  return value.type === "ObjectPattern"
}

function reportSiteDestructuring(
  context: LintContext,
  pattern: ESTree.ObjectPattern,
): void {
  for (const prop of pattern.properties) {
    if (prop.type !== "Property" || prop.kind !== "init") {
      continue
    }
    const objectProp = prop as ObjectPatternProperty
    if (propertyKeyName(objectProp.key) !== SITE_PROP) {
      continue
    }
    if (isPickedFieldsDestructuring(objectProp.value)) {
      continue
    }
    context.report({ node: objectProp.key, messageId: "wholeSiteProp" })
  }
}

function checkComponentParams(
  context: LintContext,
  params: ESTree.Node[],
): void {
  for (const param of params) {
    if (param.type === "ObjectPattern") {
      reportSiteDestructuring(context, param as ESTree.ObjectPattern)
    }
    if (paramTypeIncludesWholeSite(param)) {
      context.report({ node: param, messageId: "wholeSiteProp" })
    }
  }
}

function checkInterfaceBody(
  context: LintContext,
  body: ESTree.TSInterfaceBody,
): void {
  for (const member of body.body) {
    if (member.type !== "TSPropertySignature") {
      continue
    }
    if (!isWholeSitePropSignature(member)) {
      continue
    }
    context.report({ node: member.key, messageId: "wholeSiteProp" })
  }
}

function functionFromNode(
  node: ESTree.Node | null | undefined,
): AnyFunction | null {
  if (!node) {
    return null
  }
  if (
    node.type === "FunctionDeclaration" ||
    node.type === "FunctionExpression" ||
    node.type === "ArrowFunctionExpression"
  ) {
    return node as AnyFunction
  }
  return null
}

export const noWholeSitePropOnClientRule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        'Disallow whole `site` props on "use client" modules in packages/components (serialises the sitemap). Prefer specific fields or Omit<..., "site">.',
    },
    schema: [],
    messages: {
      wholeSiteProp:
        'Client components must not accept the whole `site` prop. Pass specific fields (for example `assetsBaseUrl`) or exclude `site` with `Omit<…, "site">`.',
    },
  },
  create(context) {
    let isClientModule = false

    return {
      Program(node) {
        isClientModule = programHasUseClient(node.body)
      },
      TSInterfaceDeclaration(node) {
        if (!isClientModule) {
          return
        }
        checkInterfaceBody(context, node.body)
      },
      ExportNamedDeclaration(node) {
        if (!isClientModule) {
          return
        }

        const { declaration } = node
        if (!declaration) {
          return
        }

        if (declaration.type === "FunctionDeclaration") {
          checkComponentParams(context, declaration.params)
          return
        }

        if (declaration.type === "VariableDeclaration") {
          for (const declarator of declaration.declarations) {
            const fn = functionFromNode(declarator.init as ESTree.Node)
            if (fn) {
              checkComponentParams(context, fn.params)
            }
          }
        }
      },
      ExportDefaultDeclaration(node) {
        if (!isClientModule) {
          return
        }
        const fn = functionFromNode(node.declaration)
        if (fn) {
          checkComponentParams(context, fn.params)
        }
      },
      // Inline `{ site: IsomerSiteProps }` on an exported component param.
      TSPropertySignature(node) {
        if (!isClientModule || !isWholeSitePropSignature(node)) {
          return
        }
        const typeLiteral = node.parent as NodeWithParent | undefined
        if (typeLiteral?.type !== "TSTypeLiteral") {
          return
        }
        const typeAnn = typeLiteral.parent
        if (typeAnn?.type !== "TSTypeAnnotation") {
          return
        }
        const pattern = typeAnn.parent
        if (pattern?.type !== "ObjectPattern") {
          return
        }
        let fn: NodeWithParent | null | undefined = pattern.parent
        while (fn && !functionFromNode(fn)) {
          fn = fn.parent
        }
        if (!fn || !functionFromNode(fn)) {
          return
        }
        let exported = false
        let cursor: NodeWithParent | null | undefined = fn
        while (cursor) {
          if (
            cursor.type === "ExportNamedDeclaration" ||
            cursor.type === "ExportDefaultDeclaration"
          ) {
            exported = true
            break
          }
          cursor = cursor.parent
        }
        if (!exported) {
          return
        }
        context.report({ node: node.key, messageId: "wholeSiteProp" })
      },
    }
  },
})
