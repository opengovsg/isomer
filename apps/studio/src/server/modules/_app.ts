/**
 * This file contains the root router of your tRPC-backend
 */

import { publicProcedure, router } from "../trpc"
import { assetRouter } from "./asset/asset.router"
import { auditRouter } from "./audit/audit.router"
import { authRouter } from "./auth/auth.router"
import { collectionRouter } from "./collection/collection.router"
import { folderRouter } from "./folder/folder.router"
import { gazetteRouter } from "./gazette/gazette.router"
import { globalRouter } from "./global/global.router"
import { imageRouter } from "./image/image.router"
import { meRouter } from "./me/me.router"
import { pageRouter } from "./page/page.router"
import { redirectRouter } from "./redirect/redirect.router"
import { resourceRouter } from "./resource/resource.router"
import { siteRouter } from "./site/site.router"
import { userRouter } from "./user/user.router"
import { versionRouter } from "./version/version.router"
import { webhookRouter } from "./webhook/webhook.router"
import { whitelistRouter } from "./whitelist/whitelist.router"

export const appRouter = router({
  healthcheck: publicProcedure.query(() => "yay!"),
  me: meRouter,
  auth: authRouter,
  asset: assetRouter,
  audit: auditRouter,
  page: pageRouter,
  folder: folderRouter,
  collection: collectionRouter,
  gazette: gazetteRouter,
  global: globalRouter,
  image: imageRouter,
  site: siteRouter,
  redirect: redirectRouter,
  resource: resourceRouter,
  user: userRouter,
  version: versionRouter,
  whitelist: whitelistRouter,
  webhook: webhookRouter,
})

export type AppRouter = typeof appRouter
