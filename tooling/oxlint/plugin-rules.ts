/**
 * Turns a plugin's rule names into `{ "<prefix><name>": "error" }`, minus
 * `skip`. Lets a preset enable every rule a plugin ships, so new rules from a
 * plugin upgrade turn on by default instead of being silently missed.
 */
export const pluginRuleNamesAtError = (
  prefix: string,
  names: readonly string[],
  skip: ReadonlySet<string> = new Set(),
): Record<string, "error"> =>
  Object.fromEntries(
    names.flatMap((name) => {
      const rule = name.startsWith(prefix) ? name : `${prefix}${name}`

      return skip.has(rule) ? [] : [[rule, "error"] as const]
    }),
  )
