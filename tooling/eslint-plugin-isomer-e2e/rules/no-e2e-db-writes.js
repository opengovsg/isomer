import { getName } from "./ast.js"

const DB_MODULE = "~/server/modules/database"

// Raw `sql` can also write, but can't be told apart from reads without parsing SQL.
const WRITES = new Set([
  "$executeRaw",
  "$executeRawUnsafe",
  "$transaction",
  "create",
  "createMany",
  "createManyAndReturn",
  "delete",
  "deleteFrom",
  "deleteMany",
  "insertInto",
  "mergeInto",
  "transaction",
  "update",
  "updateMany",
  "updateManyAndReturn",
  "updateTable",
  "upsert",
])

/** @param {import('estree').Node} node @returns {string | null} */
const rootName = (node) => {
  if (node.type === "MemberExpression") {
    return rootName(node.object)
  }

  if (node.type === "CallExpression") {
    return rootName(node.callee)
  }

  return node.type === "Identifier" ? node.name : null
}

/**
 * Keep helpers/<entity>.db.ts read-only. Ported from opengovsg/starter-kit's
 * `acme/no-e2e-db-writes`.
 *
 * @type {import('eslint').Rule.RuleModule}
 */
export const noE2eDbWrites = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Keep helpers/<entity>.db.ts read-only. Writes belong in a factory.",
    },
    messages: {
      write:
        "`{{method}}()` writes through `db`. helpers/<entity>.db.ts is read-only; put this in helpers/<entity>.factory.ts.",
    },
    schema: [],
  },
  create(context) {
    // Local names bound to the db module, so `import { db as kdb }` is still caught.
    const dbNames = new Set(["db"])

    /** @param {import('estree').Node} callee */
    const writeMethod = (callee) => {
      if (callee.type !== "MemberExpression") {
        return null
      }

      const method = getName(callee)
      const root = rootName(callee)

      return method !== null &&
        WRITES.has(method) &&
        root !== null &&
        dbNames.has(root)
        ? method
        : null
    }

    return {
      ImportDeclaration(node) {
        if (node.source.value === DB_MODULE) {
          for (const specifier of node.specifiers) {
            dbNames.add(specifier.local.name)
          }
        }
      },
      CallExpression(node) {
        const method = writeMethod(node.callee)

        if (method !== null) {
          context.report({ node, messageId: "write", data: { method } })
        }
      },
      TaggedTemplateExpression(node) {
        const method = writeMethod(node.tag)

        if (method !== null) {
          context.report({ node, messageId: "write", data: { method } })
        }
      },
    }
  },
}
