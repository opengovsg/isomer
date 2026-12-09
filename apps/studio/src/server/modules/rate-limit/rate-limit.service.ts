import type { PrismaClient } from "~prisma/generated/prisma/client"
import { TRPCError } from "@trpc/server"
import { type NextApiRequest } from "next"
import {
  RateLimiterMemory,
  RateLimiterPrisma,
  RateLimiterRes,
} from "rate-limiter-flexible"
import { SMS_COOLDOWN_SECONDS } from "~/lib/auth"

import { type RateLimitMetaOptions } from "./types"
import { getRateLimitFingerprint } from "./utils"

// Default 5 queries per second fallback
const rateLimiterMemory = new RateLimiterMemory({
  points: 5,
  duration: 1,
})

export async function checkRateLimit({
  rateLimitOptions,
  req,
  prisma,
}: {
  rateLimitOptions: RateLimitMetaOptions
  req: NextApiRequest
  prisma: PrismaClient
}) {
  const max = rateLimitOptions.max ?? 5
  const windowMs = rateLimitOptions.windowMs ?? 1000

  const store = new RateLimiterPrisma({
    storeClient: prisma,
    points: max,
    duration: windowMs / 1000, // in seconds
    insuranceLimiter: rateLimiterMemory,
  })

  const fingerprint = getRateLimitFingerprint(req)

  try {
    await store.consume(fingerprint)
  } catch (error) {
    if (error instanceof RateLimiterRes) {
      throw createTooManyRequestsError(error)
    }
  }
}

const createTooManyRequestsError = (res: RateLimiterRes) => {
  const tryAgainPeriodInSeconds = Math.round(res.msBeforeNext / 1000) || 1

  return new TRPCError({
    code: "TOO_MANY_REQUESTS",
    message: `Too many requests, please try again in ${tryAgainPeriodInSeconds}s`,
  })
}

const createSmsCooldown = (prisma: PrismaClient) =>
  new RateLimiterPrisma({
    storeClient: prisma,
    keyPrefix: "sms-cooldown",
    points: 1,
    duration: SMS_COOLDOWN_SECONDS,
  })

interface SmsCooldownParams {
  prisma: PrismaClient
  // An account or destination, never the IP, so rotating IPs cannot multiply SMS spend
  key: string
}

export async function consumeSmsCooldown({ prisma, key }: SmsCooldownParams) {
  try {
    await createSmsCooldown(prisma).consume(key)
  } catch (error) {
    if (error instanceof RateLimiterRes) {
      throw createTooManyRequestsError(error)
    }
    throw error
  }
}

// An SMS that never left should not block the user's retry
export async function releaseSmsCooldown({ prisma, key }: SmsCooldownParams) {
  await createSmsCooldown(prisma).delete(key)
}
