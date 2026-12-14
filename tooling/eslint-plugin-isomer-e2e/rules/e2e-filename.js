const E2E_SEGMENT = "/tests/e2e/"

const ROOT_FILES = new Set(["auth.setup.ts", "global-setup.ts", "test.ts"])

const HELPER_SUFFIX = /\.(?:db|expect|factory|po)\.ts$/u

const SCREEN_SUFFIX = /\.(?:e2e|po)\.ts$/u

/** @param {string} filename */
const relativeToE2e = (filename) => {
  const norm = filename.replaceAll("\\", "/")
  const at = norm.lastIndexOf(E2E_SEGMENT)

  return at === -1 ? null : norm.slice(at + E2E_SEGMENT.length)
}

/** @param {string} rel */
const allowed = (rel) => {
  const [dir = "", name, ...rest] = rel.split("/")

  if (name === undefined) {
    return ROOT_FILES.has(dir)
  }

  if (dir === "helpers") {
    return (
      rest.length === 0 &&
      (name === "auth.ts" || name === "network.ts" || HELPER_SUFFIX.test(name))
    )
  }

  if (dir === "setup") {
    return (
      rest.length === 0 && name.endsWith(".ts") && !SCREEN_SUFFIX.test(name)
    )
  }

  // One shard level (`page/blocks/`) is allowed so CI can split a feature.
  if (rest.length > 1) {
    return false
  }

  return SCREEN_SUFFIX.test(rest[0] ?? name)
}

/**
 * Allow only the filenames the e2e README lays out under tests/e2e.
 * Ported from opengovsg/starter-kit's `acme/e2e-filename`, plus one shard
 * subdirectory under a feature.
 *
 * @type {import('eslint').Rule.RuleModule}
 */
export const e2eFilename = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Allow only the filenames the e2e README lays out under tests/e2e.",
    },
    messages: {
      suffix:
        "`{{name}}` does not fit the e2e README layout. Tests are `<feature>/<screen>.e2e.ts` (`testMatch`), page objects `<screen>.po.ts`, queries `helpers/<entity>.db.ts`, writes `helpers/<entity>.factory.ts`, assertions `helpers/<entity>.expect.ts`.",
    },
    schema: [],
  },
  create(context) {
    return {
      Program(node) {
        const rel = relativeToE2e(context.filename)

        if (rel === null || allowed(rel)) {
          return
        }

        context.report({ node, messageId: "suffix", data: { name: rel } })
      },
    }
  },
}
