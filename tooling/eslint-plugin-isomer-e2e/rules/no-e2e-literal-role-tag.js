const ROLE_TAG_PREFIX = "@role:"

/**
 * Forbid hand-written `@role:` tags; use `roleTag(role)`. Ported from
 * opengovsg/starter-kit's `acme/no-e2e-literal-role-tag`.
 *
 * @type {import('eslint').Rule.RuleModule}
 */
export const noE2eLiteralRoleTag = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Forbid hand-written `@role:` tags in e2e tests; use `roleTag(role)`.",
    },
    messages: {
      literalRoleTag:
        "Use `roleTag('<role>')` from `~e2e/helpers/auth` instead of a hand-written `@role:` tag; a typo makes the test silently never run.",
    },
    schema: [],
  },
  create(context) {
    return {
      Literal(node) {
        if (
          !("regex" in node) &&
          String(node.value).includes(ROLE_TAG_PREFIX)
        ) {
          context.report({ node, messageId: "literalRoleTag" })
        }
      },
      TemplateLiteral(node) {
        if (
          node.quasis.some((quasi) => quasi.value.raw.includes(ROLE_TAG_PREFIX))
        ) {
          context.report({ node, messageId: "literalRoleTag" })
        }
      },
    }
  },
}
