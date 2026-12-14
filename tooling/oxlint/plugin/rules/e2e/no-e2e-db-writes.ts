import type { ESTree } from "@oxlint/plugins"
import { defineRule } from "@oxlint/plugins"

import { getName } from "../../ast.ts"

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

const rootName = (node: ESTree.Node): string | null => {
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
 */
export const noE2eDbWritesRule = defineRule({
  createOnce(context) {
    // Local names bound to the db module, so `import { db as kdb }` is still caught.
    let dbNames = new Set<string>()

    const writeMethod = (callee: ESTree.Node) => {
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
      before() {
        dbNames = new Set(["db"])
      },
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
          context.report({ data: { method }, messageId: "write", node })
        }
      },
      TaggedTemplateExpression(node) {
        const method = writeMethod(node.tag)

        if (method !== null) {
          context.report({ data: { method }, messageId: "write", node })
        }
      },
    }
  },
  meta: {
    docs: {
      description:
        "Keep helpers/<entity>.db.ts read-only. Writes belong in a factory.",
    },
    messages: {
      write:
        "`{{method}}()` writes through `db`. helpers/<entity>.db.ts is read-only; put this in helpers/<entity>.factory.ts.",
    },
    type: "problem",
  },
})
