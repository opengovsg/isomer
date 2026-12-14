/** @typedef {import('estree').Node} Node */

/** @param {Node} node */
export const isFunction = (node) =>
  node.type === "ArrowFunctionExpression" ||
  node.type === "FunctionDeclaration" ||
  node.type === "FunctionExpression" ||
  node.type === "TSDeclareFunction" ||
  node.type === "TSEmptyBodyFunctionExpression"

/** Static name of a member's property or an object property's key. */
export const getName = (node) => {
  const key = node.type === "Property" ? node.key : node.property

  if (!node.computed && key.type === "Identifier") {
    return key.name
  }

  if (key.type === "Literal") {
    return String(key.value)
  }

  if (key.type === "TemplateLiteral" && key.expressions.length === 0) {
    return key.quasis.map((quasi) => quasi.value.cooked).join("")
  }

  return null
}
