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
