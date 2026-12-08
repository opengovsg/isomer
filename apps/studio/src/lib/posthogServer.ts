import { PostHog } from "posthog-node"
import { env } from "~/env.mjs"

/**
 * Server-side PostHog, for activity with no browser session (MCP tool calls).
 * Events use the user's ID as distinct ID, as the browser's identify() does,
 * so both land on the same person.
 */
// ponytail: batched in memory; events queued in the last flush interval are
// lost when a task stops. Call shutdown() on SIGTERM if that matters.
export const posthogServer = env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN
  ? new PostHog(env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN, {
      host: env.NEXT_PUBLIC_POSTHOG_HOST,
    })
  : undefined
