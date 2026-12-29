import { PostHog } from "posthog-node"
import { env } from "~/env.mjs"

/**
 * Server-side PostHog, for activity with no browser session (MCP tool calls).
 * Events use the user's ID as distinct ID, as the browser's identify() does,
 * so both land on the same person.
 */
// Needs the host too: without one the SDK sends to PostHog's US cloud, which
// the browser avoids by staying off. Each event is sent at once, so none wait
// in a batch for a task that is shutting down.
export const posthogServer =
  env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN && env.NEXT_PUBLIC_POSTHOG_HOST
    ? new PostHog(env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN, {
        host: env.NEXT_PUBLIC_POSTHOG_HOST,
        flushAt: 1,
        flushInterval: 0,
      })
    : undefined
