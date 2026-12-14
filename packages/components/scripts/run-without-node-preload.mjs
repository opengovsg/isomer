import { spawnSync } from "node:child_process"

/**
 * Strip Datadog/dd-trace preloads from NODE_OPTIONS while keeping heap and
 * other Node flags (e.g. --max-old-space-size from publishing workers).
 */
const isDdTraceModule = (modulePath) => modulePath?.includes("dd-trace")

const stripDdTraceFromFlagToken = (token) => {
  const eq = token.indexOf("=")
  if (eq === -1) {
    return { skip: false, token }
  }
  const flag = token.slice(0, eq)
  const value = token.slice(eq + 1)
  const preloadFlags = new Set([
    "-r",
    "--require",
    "--import",
    "--loader",
    "--experimental-loader",
  ])
  if (!preloadFlags.has(flag)) {
    return { skip: false, token }
  }
  if (isDdTraceModule(value)) {
    return { skip: true }
  }
  return { skip: false, token }
}

const stripInstrumentationFromNodeOptions = (nodeOptions) => {
  if (!nodeOptions?.trim()) {
    return ""
  }

  const tokens = nodeOptions.match(/(?:[^\s"']+|"[^"]*"|'[^']*')+/g) ?? []
  const kept = []
  const spacedPreloadFlags = new Set([
    "-r",
    "--require",
    "--import",
    "--loader",
    "--experimental-loader",
  ])

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]

    const inline = stripDdTraceFromFlagToken(token)
    if (inline.skip) {
      continue
    }
    if (inline.token !== token) {
      kept.push(inline.token)
      continue
    }

    if (spacedPreloadFlags.has(token)) {
      const modulePath = tokens[++i]
      if (isDdTraceModule(modulePath)) {
        continue
      }
      kept.push(token, modulePath)
      continue
    }

    kept.push(token)
  }

  return kept.join(" ").trim()
}

const [command, ...args] = process.argv.slice(2)
if (!command) {
  console.error("Usage: node run-without-node-preload.mjs <command> [args...]")
  process.exit(1)
}

const result = spawnSync(command, args, {
  stdio: "inherit",
  env: {
    ...process.env,
    NODE_OPTIONS: stripInstrumentationFromNodeOptions(process.env.NODE_OPTIONS),
  },
  shell: process.platform === "win32",
})

if (result.error) {
  console.error(result.error)
  process.exit(1)
}

process.exit(result.status ?? 1)
