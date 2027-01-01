export interface RateLimitMetaOptions {
  max?: number
  windowMs?: number
  perUser?: boolean
  _internalUseRateLimiterInTestEnv?: boolean
}
