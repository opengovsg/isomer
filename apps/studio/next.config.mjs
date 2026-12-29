/**
 * Run `build` or `dev` with `SKIP_ENV_VALIDATION` to skip env validation. This is especially useful
 * for Docker builds.
 */
const { env } = await import("./src/env.mjs")

// NOTE: Keep the `unsafe-eval` for `script-src` as the removal
// led to nextjs crashing on start

// TODO: Stricten the CSP for images
// Intercom CSP: https://www.intercom.com/help/en/articles/3894-using-intercom-with-content-security-policy
const ContentSecurityPolicy = `
  default-src 'none';
  base-uri 'self';
  font-src
    'self'
    https:
    data:
    https://js.intercomcdn.com
    https://fonts.intercomcdn.com
    ;
  form-action
    'self'
    https://intercom.help
    https://api-iam.intercom.io
    https://api-iam.eu.intercom.io
    https://api-iam.au.intercom.io
    ;
  frame-ancestors 'self';
  img-src * data: blob:;
  frame-src
    'self'
    https://intercom-sheets.com
    https://www.intercom-reporting.com
    https://www.youtube.com
    https://fast.wistia.net
    https://www.google.com
    https://www.googletagmanager.com
    https://td.doubleclick.net
    https://www.onemap.gov.sg
    https://mobile.onemap.gov.sg
    https://www.youtube-nocookie.com
    https://player.vimeo.com
    https://m.facebook.com
    https://www.facebook.com
    https://maps.gov.sg
    https://form.gov.sg
    https://open.spotify.com
    https://embed-standalone.spotify.com
    https://embed.podcasts.apple.com
    ${env.NEXT_PUBLIC_APP_ENV === "preview" ? "https://vercel.live" : ""}
    ;
  object-src 'none';
  script-src
    'self'
    'unsafe-eval'
    https://*.wogaa.sg
    https://app.intercom.io
    https://widget.intercom.io
    https://js.intercomcdn.com
    https://embed-cdn.spotifycdn.com
    https://open.spotify.com
    https://js-cdn.music.apple.com
    ${env.NEXT_PUBLIC_POSTHOG_ASSETS_HOST ?? ""}
    ${env.NEXT_PUBLIC_POSTHOG_HOST ?? ""}
    ${env.NEXT_PUBLIC_APP_ENV === "preview" ? "https://vercel.live" : ""}
    ;
  style-src
    'self'
    https:
    'unsafe-inline'
    ;
  media-src
    'self'
    https://js.intercomcdn.com
    https://downloads.intercomcdn.com
    https://downloads.intercomcdn.eu
    https://downloads.au.intercomcdn.com
    https://episodes.captivate.fm
    https://podcasts.captivate.fm
    ;
  connect-src
    'self'
    ${env.NEXT_PUBLIC_POSTHOG_HOST ?? ""}
    ${env.NEXT_PUBLIC_POSTHOG_ASSETS_HOST ?? ""}
    https://browser-intake-datadoghq.com
    https://*.browser-intake-datadoghq.com
    https://vitals.vercel-insights.com
    https://*.amazonaws.com
    ${env.R2_ACCOUNT_ID ? `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com` : ""}
    https://*.wogaa.sg
    https://placehold.co
    https://cdn.growthbook.io
    ${
      !!env.NEXT_PUBLIC_S3_ASSETS_DOMAIN_NAME
        ? `https://${env.NEXT_PUBLIC_S3_ASSETS_DOMAIN_NAME}`
        : "https://*.by.gov.sg"
    }
    https://${env.S3_GAZETTE_DOMAIN_NAME}
    https://via.intercom.io
    https://api.intercom.io
    https://api.au.intercom.io
    https://api.eu.intercom.io
    https://api-iam.intercom.io
    https://api-iam.eu.intercom.io
    https://api-iam.au.intercom.io
    https://api-ping.intercom.io
    https://*.intercom-messenger.com
    wss://*.intercom-messenger.com
    https://nexus-websocket-a.intercom.io
    wss://nexus-websocket-a.intercom.io
    https://nexus-websocket-b.intercom.io
    wss://nexus-websocket-b.intercom.io
    https://nexus-europe-websocket.intercom.io
    wss://nexus-europe-websocket.intercom.io
    https://nexus-australia-websocket.intercom.io
    wss://nexus-australia-websocket.intercom.io
    https://uploads.intercomcdn.com
    https://uploads.intercomcdn.eu
    https://uploads.au.intercomcdn.com
    https://uploads.eu.intercomcdn.com
    https://uploads.intercomusercontent.com
    https://data.gov.sg
    https://*.data.gov.sg
    https://www.youtube.com
    https://vimeo.com
    https://*.spotify.com
    https://*.wg.spotify.com
    https://*.podcasts.apple.com
    https://*.xp.apple.com
    ;
  worker-src
    'self'
    blob:
    https://intercom-sheets.com
    https://www.intercom-reporting.com
    https://www.youtube.com
    https://player.vimeo.com
    https://fast.wistia.net
    ;
  ${env.NODE_ENV === "production" ? "upgrade-insecure-requests" : ""}
`

/**
 * @link https://nextjs.org/docs/api-reference/next.config.js/introduction
 */
/** @type {import("next").NextConfig} */
const config = {
  // Standalone output is for Docker / start:standalone.
  // Skip it on Vercel: Next 16.3 skips next-server.js.nft.json when an adapter
  // is present (NEXT_ADAPTER_PATH), but standalone still reads it unguarded
  // (vercel/next.js#96646). Vercel ignores the standalone directory.
  // Also skip it for the e2e CI build (SKIP_STANDALONE_OUTPUT=true), which is
  // served via plain `next start` and never reads `.next/standalone`.
  output:
    // oxlint-disable-next-line node/no-process-env -- Vercel sets VERCEL; it is not in the app env schema
    env.SKIP_STANDALONE_OUTPUT || process.env.VERCEL ? undefined : "standalone",
  // Pin the tracing root so the standalone layout is always
  // `.next/standalone/apps/studio/server.js` (what the Dockerfile and start:standalone expect).
  // Without this, Next infers the workspace root from the outermost lockfile, which varies by
  // environment (e.g. nested git worktrees) and silently shifts the server.js path.
  outputFileTracingRoot: new URL("../..", import.meta.url).pathname,
  reactStrictMode: true,
  experimental: {
    // The shared runtime inlines a per-page bootstrap script, which Studio's
    // CSP blocks. External scripts per route still hydrate.
    turbopackSharedRuntime: false,
  },
  logging: {
    browserToTerminal: false,
  },
  // isomer-components → isomorphic-dompurify → jsdom. Declare those deps in package.json too so
  // Next resolves them the same from the app root as from the workspace package (pnpm); otherwise
  // Next may bundle jsdom and break __dirname (default-stylesheet.css ENOENT).
  serverExternalPackages: ["isomorphic-dompurify", "jsdom"],
  // Off only for the e2e CI build (SKIP_PRODUCTION_SOURCE_MAPS=true) — these
  // maps exist for Datadog RUM error tracking on real deploys, which e2e
  // gets no benefit from, and generating them is a meaningful chunk of build time.
  productionBrowserSourceMaps: !env.SKIP_PRODUCTION_SOURCE_MAPS,
  /** We already do typechecking as separate tasks in CI */
  typescript: { ignoreBuildErrors: true },
  transpilePackages: [
    "@isomer/algolia",
    "@isomer/logging",
    "@isomer/pgboss",
    "@isomer/shared",
    "@sinclair/typebox",
    "@opengovsg/validators",
  ],
  images: {
    remotePatterns: env.NEXT_PUBLIC_S3_ASSETS_DOMAIN_NAME
      ? [
          {
            protocol: /** @type {"https"} */ ("https"),
            hostname: env.NEXT_PUBLIC_S3_ASSETS_DOMAIN_NAME,
            // Empty = default port only; omitted lets /_next/image probe any port.
            port: "",
          },
        ]
      : [],
  },
  // MCP hosts discover the authorization server at this well-known path.
  async rewrites() {
    return [
      {
        source: "/.well-known/oauth-protected-resource/api/mcp",
        destination: "/api/mcp/protected-resource",
      },
    ]
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          {
            key: "Content-Security-Policy",
            value: ContentSecurityPolicy.replace(/\s{2,}/g, " ").trim(),
          },
          {
            key: "Cross-Origin-Opener-Policy",
            value: "same-origin",
          },
          {
            key: "Cross-Origin-Resource-Policy",
            value: "same-origin",
          },
          {
            key: "Origin-Agent-Cluster",
            value: "?1",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "X-Frame-Options",
            value: "SAMEORIGIN",
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=31536000",
          },
        ],
      },
    ]
  },
}

export default config
